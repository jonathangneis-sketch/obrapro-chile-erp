import type { Trabajador } from "@/types/rrhh";
import { toDate, nombreCompleto } from "@/lib/shared/trabajador";

/**
 * Motor de vencimientos de RRHH.
 *
 * ── Por qué existe ──────────────────────────────────────────────────────────
 * Todos los datos necesarios para anticipar un incumplimiento laboral ya viven
 * en `Trabajador` (fin de contrato a plazo fijo, vencimiento de visa,
 * acreditaciones técnicas, exámenes médicos, ODI y EPP), pero NADA los vigila:
 * el sistema solo los muestra si alguien entra a la ficha del trabajador y
 * mira la fecha. En construcción eso se traduce en multas concretas — un
 * trabajador operando maquinaria con licencia vencida, o un contrato a plazo
 * fijo que se transforma en indefinido por no avisar a tiempo.
 *
 * Este servicio es LÓGICA PURA: recibe los trabajadores ya cargados y devuelve
 * las alertas. No toca Firestore, no envía correos y no depende del reloj del
 * servidor (la fecha de referencia es inyectable). Eso lo hace testeable sin
 * emulador y reutilizable desde tres lugares distintos sin duplicar reglas:
 * un panel en la UI, una ruta API para el badge de notificaciones, y una tarea
 * programada diaria cuando se conecte el envío de correo.
 *
 * Sigue el mismo patrón que `alertasVencimientoService.ts` (garantías
 * legales), que ya demostró funcionar y tiene tests propios.
 */

/** Severidad de la alerta, derivada de los días restantes. */
export type NivelVencimiento = "vencido" | "critico" | "urgente" | "proximo";

/** Qué se está por vencer. Determina a quién le importa y qué acción toca. */
export type TipoVencimiento =
  | "contrato_plazo_fijo"
  | "visa"
  | "acreditacion"
  | "examen_medico"
  | "odi_pendiente"
  | "epp_pendiente";

export interface AlertaVencimientoRRHH {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  tipo: TipoVencimiento;
  /** Texto corto para el listado, ej. "Licencia clase D" o "Contrato a plazo fijo". */
  detalle: string;
  /** Fecha de vencimiento en ISO (YYYY-MM-DD). Null en los tipos sin fecha (ODI/EPP). */
  fechaVencimiento: string | null;
  /** Negativo = ya venció. Null cuando el tipo no tiene fecha asociada. */
  diasRestantes: number | null;
  nivel: NivelVencimiento;
  /** Acción concreta que resuelve la alerta, para mostrar en la UI. */
  accionSugerida: string;
}

/**
 * Umbrales en días.
 *
 * `contrato_plazo_fijo` usa 30 días a propósito y no el umbral genérico: el
 * Art. 159 N°4 del Código del Trabajo obliga a manifestar la voluntad de no
 * renovar ANTES del término; si el trabajador sigue prestando servicios tras
 * el vencimiento, el contrato se transforma en indefinido. Avisar con una
 * semana no alcanza para preparar y notificar el término.
 */
export const UMBRALES_VENCIMIENTO = {
  CRITICO: 7,
  URGENTE: 15,
  PROXIMO: 30,
} as const;

function diasEntre(desde: Date, hasta: Date): number {
  const a = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const b = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function clasificar(diasRestantes: number): NivelVencimiento | null {
  if (diasRestantes < 0) return "vencido";
  if (diasRestantes <= UMBRALES_VENCIMIENTO.CRITICO) return "critico";
  if (diasRestantes <= UMBRALES_VENCIMIENTO.URGENTE) return "urgente";
  if (diasRestantes <= UMBRALES_VENCIMIENTO.PROXIMO) return "proximo";
  return null;
}

function iso(d: Date): string {
  return d.toISOString().split("T")[0];
}

/**
 * Calcula las alertas de UN trabajador.
 *
 * Solo considera trabajadores cuyo vínculo sigue vivo: en `finiquitado` o
 * `inactivo` no tiene sentido alertar por una visa o un examen, y hacerlo
 * llenaría el panel de ruido que nadie puede accionar.
 */
export function alertasDeTrabajador(
  t: Trabajador,
  hoy: Date = new Date(),
): AlertaVencimientoRRHH[] {
  if (t.estado === "finiquitado" || t.estado === "inactivo") return [];

  const alertas: AlertaVencimientoRRHH[] = [];
  const base = {
    trabajadorId: t.id,
    trabajadorNombre: nombreCompleto(t),
    rut: t.rut ?? "—",
  };

  const conFecha = (
    fecha: Date | null,
    tipo: TipoVencimiento,
    detalle: string,
    accionSugerida: string,
  ): void => {
    if (!fecha) return;
    const dias = diasEntre(hoy, fecha);
    const nivel = clasificar(dias);
    if (!nivel) return;
    alertas.push({
      ...base,
      tipo,
      detalle,
      fechaVencimiento: iso(fecha),
      diasRestantes: dias,
      nivel,
      accionSugerida,
    });
  };

  // 1. Contrato a plazo fijo por vencer (Art. 159 N°4 CT).
  if (t.tipoContrato === "plazo_fijo" || t.tipoContrato === "por_faena") {
    conFecha(
      toDate(t.fechaTermino),
      "contrato_plazo_fijo",
      t.tipoContrato === "plazo_fijo" ? "Contrato a plazo fijo" : "Contrato por faena",
      "Renovar, finiquitar o notificar el término antes del vencimiento",
    );
  }

  // 2. Visa de trabajo (extranjeros). Trabajar con visa vencida expone a
  //    sanción tanto al trabajador como al empleador.
  conFecha(
    toDate(t.vencimientoVisa),
    "visa",
    `Visa ${t.tipoVisa ?? "de trabajo"}`,
    "Solicitar renovación ante Extranjería",
  );

  // 3. Acreditaciones técnicas (SEC, SISS, licencia clase D, etc.). Sin ellas
  //    el trabajador no puede ejecutar la faena para la que está asignado.
  for (const acr of t.acreditaciones ?? []) {
    conFecha(
      toDate(acr.vencimiento),
      "acreditacion",
      `${acr.tipo}${acr.numero ? ` N°${acr.numero}` : ""}`,
      "Renovar la acreditación antes de asignar faenas que la requieran",
    );
  }

  // 4. Exámenes médicos ocupacionales (Ley 16.744). Se toma el más reciente
  //    de cada tipo: alertar por uno antiguo ya reemplazado sería un falso
  //    positivo que enseña al usuario a ignorar el panel.
  const ultimoPorTipo = new Map<string, { fecha: Date; tipo: string }>();
  for (const ex of t.seguridad?.examenMedico ?? []) {
    const f = toDate(ex.fecha);
    if (!f) continue;
    const previo = ultimoPorTipo.get(ex.tipo);
    if (!previo || f > previo.fecha) ultimoPorTipo.set(ex.tipo, { fecha: f, tipo: ex.tipo });
  }
  for (const { fecha, tipo } of ultimoPorTipo.values()) {
    // Vigencia estándar de 12 meses. Es un default operativo, no una regla
    // legal única: hay exámenes (altura física, sílice) con periodicidad
    // propia. Cuando se modele la periodicidad por tipo, cambiar acá.
    const vence = new Date(fecha);
    vence.setFullYear(vence.getFullYear() + 1);
    conFecha(vence, "examen_medico", `Examen ocupacional: ${tipo}`, "Agendar nuevo examen con la mutual");
  }

  // 5 y 6. ODI y EPP no vencen: o están o no están. Se reportan como
  //    "vencido" porque un trabajador activo sin ODI firmada o sin EPP
  //    entregado ya es un incumplimiento presente, no uno futuro.
  const tieneODI = t.seguridad?.tieneODI ?? t.tieneODI ?? false;
  if (!tieneODI) {
    alertas.push({
      ...base,
      tipo: "odi_pendiente",
      detalle: "Obligación de Informar (ODI) sin registrar",
      fechaVencimiento: null,
      diasRestantes: null,
      nivel: "vencido",
      accionSugerida: "Realizar y firmar la ODI (Art. 21 DS N°40)",
    });
  }
  if (!(t.seguridad?.eppEntregado ?? false)) {
    alertas.push({
      ...base,
      tipo: "epp_pendiente",
      detalle: "Entrega de EPP sin registrar",
      fechaVencimiento: null,
      diasRestantes: null,
      nivel: "vencido",
      accionSugerida: "Registrar la entrega de elementos de protección personal",
    });
  }

  return alertas;
}

const ORDEN_NIVEL: Record<NivelVencimiento, number> = {
  vencido: 0,
  critico: 1,
  urgente: 2,
  proximo: 3,
};

/**
 * Calcula las alertas de toda la nómina, ordenadas por urgencia real:
 * primero lo ya vencido, y dentro de cada nivel lo que vence antes.
 */
export function calcularVencimientosNomina(
  trabajadores: Trabajador[],
  hoy: Date = new Date(),
): AlertaVencimientoRRHH[] {
  return trabajadores
    .flatMap((t) => alertasDeTrabajador(t, hoy))
    .sort((a, b) => {
      const porNivel = ORDEN_NIVEL[a.nivel] - ORDEN_NIVEL[b.nivel];
      if (porNivel !== 0) return porNivel;
      return (a.diasRestantes ?? 0) - (b.diasRestantes ?? 0);
    });
}

/** Conteo por nivel, para los KPI del panel y el badge de notificaciones. */
export function resumirVencimientos(alertas: AlertaVencimientoRRHH[]): {
  total: number;
  vencidos: number;
  criticos: number;
  urgentes: number;
  proximos: number;
  trabajadoresAfectados: number;
} {
  return {
    total: alertas.length,
    vencidos: alertas.filter((a) => a.nivel === "vencido").length,
    criticos: alertas.filter((a) => a.nivel === "critico").length,
    urgentes: alertas.filter((a) => a.nivel === "urgente").length,
    proximos: alertas.filter((a) => a.nivel === "proximo").length,
    trabajadoresAfectados: new Set(alertas.map((a) => a.trabajadorId)).size,
  };
}

export interface CumpleanosRRHH {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fechaNacimiento: string;
  dia: number;
  esHoy: boolean;
}

export function calcularCumpleanosNomina(
  trabajadores: Trabajador[],
  hoy: Date = new Date(),
): CumpleanosRRHH[] {
  const mesActual = hoy.getMonth();
  const diaActual = hoy.getDate();

  return trabajadores
    .filter((t) => t.estado !== "finiquitado" && t.estado !== "inactivo")
    .filter((t) => t.fechaNacimiento)
    .map((t) => {
      const fechaNac = toDate(t.fechaNacimiento);
      return { t, fechaNac };
    })
    .filter(({ fechaNac }) => fechaNac && fechaNac.getMonth() === mesActual)
    .map(({ t, fechaNac }) => ({
      trabajadorId: t.id,
      trabajadorNombre: nombreCompleto(t),
      rut: t.rut ?? "—",
      fechaNacimiento: iso(fechaNac!),
      dia: fechaNac!.getDate(),
      esHoy: fechaNac!.getDate() === diaActual,
    }))
    .sort((a, b) => a.dia - b.dia);
}

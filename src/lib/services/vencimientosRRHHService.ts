import { formatFechaConOpciones } from "@/lib/formato";
import type { Trabajador } from "@/types/rrhh";
import { toDate, nombreCompleto } from "@/lib/shared/trabajador";
import { saldoFeriado } from "@/lib/domain/hr/feriadoLegal";

/**
 * Motor de vencimientos de RRHH.
 *
 * Logica pura: recibe trabajadores ya cargados y devuelve alertas.
 * No toca Firestore, no envia correos, no depende del reloj del servidor.
 * Reutilizable desde: panel UI, API badge, cron diario.
 *
 * ACTUALIZADO 2026-09-03: Se agregaron tres tipos de alerta legales:
 *  - escrituracion_contrato: Art. 9 CT (15 o 5 dias habiles para escriturar,
 *    segun el tipo de contrato)
 *  - cotizaciones_mes: Art. 22 Ley 17.322 (vencen dia 13 del mes siguiente)
 *  - feriado_acumulado: Art. 70 CT (mas de 2 periodos sin usar)
 * Y se agrego el parametro `contratosPrevios` para detectar segunda renovacion.
 *
 * ACTUALIZADO 2026-09-08 (reconciliacion RRHH): las dos alertas legales que
 * dependian de senales poco confiables se reemplazaron por calculo real:
 *  - escrituracion_contrato ya NO usa `contratoFirmado` (un checkbox marcado
 *    una vez en el alta, nunca vuelto a verificar) sino la presencia real del
 *    PDF adjunto (`documentos.contratoUrl` / `urlContratoAdjunto`) — el mismo
 *    campo que ya usa `contratos/page.tsx` para lo mismo. Tampoco se apaga a
 *    los 45 dias: un contrato sin escriturar sigue siendo una infraccion
 *    aunque sea antigua, y ocultarla despues de 45 dias la volvia invisible
 *    justo cuando mas urgia resolverla.
 *  - feriado_acumulado ya NO usa el campo `ultimaVacacion` (nadie lo escribe
 *    en todo el proyecto, asi que el calculo siempre caia a "sin vacaciones
 *    desde el ingreso" y disparaba falsos positivos a los 3 anos de
 *    antiguedad sin importar cuantas vacaciones se hubieran tomado). Ahora
 *    usa el devengo real de `feriadoLegal.saldoFeriado` (Art. 67) contra los
 *    dias efectivamente aprobados en la coleccion `vacaciones`, via el nuevo
 *    parametro `diasFeriadoUsados`.
 */

/** Severidad de la alerta, derivada de los dias restantes. */
export type NivelVencimiento = "vencido" | "critico" | "urgente" | "proximo";

/** Que se esta por vencer. Determina a quien le importa y que accion toca. */
export type TipoVencimiento =
  | "contrato_plazo_fijo"
  | "visa"
  | "acreditacion"
  | "examen_medico"
  | "odi_pendiente"
  | "epp_pendiente"
  /** Art. 9 CT: el empleador tiene 15 (o 5) dias habiles para escriturar el contrato. */
  | "escrituracion_contrato"
  /** Art. 22 Ley 17.322: cotizaciones previsionales vencen el dia 13 del mes siguiente. */
  | "cotizaciones_mes"
  /** Art. 70 CT: feriado acumulado por mas de dos periodos seguidos es infraccion. */
  | "feriado_acumulado";

export interface AlertaVencimientoRRHH {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  tipo: TipoVencimiento;
  detalle: string;
  fechaVencimiento: string | null;
  diasRestantes: number | null;
  nivel: NivelVencimiento;
  accionSugerida: string;
}

/**
 * Umbrales en dias.
 * contrato_plazo_fijo usa 30 dias: el Art. 159 N4 CT obliga a manifestar
 * la voluntad de no renovar ANTES del termino.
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

/** Ficha con lo que aporta su contrato (ver `conDatosDelContrato`). */
type TrabajadorConContrato = Trabajador & { contratoEscriturado?: boolean };

/**
 * Calcula las alertas de UN trabajador.
 *
 * @param contratosPrevios Numero de contratos historicos del trabajador
 *   (incluye el actual). Permite detectar segunda renovacion de plazo fijo.
 *   Si no se pasa, se omite esa alerta especifica.
 * @param diasFeriadoUsados Suma de dias de solicitudes de vacaciones con
 *   `estado === "Aprobado"` para este trabajador. Si no se pasa, se asume 0 —
 *   la alerta de feriado acumulado igual funciona (solo con el devengo desde
 *   el ingreso), pero puede sobre-alertar a quien sí ha tomado vacaciones sin
 *   que ese dato haya llegado hasta aquí. Los tres consumidores en produccion
 *   (cron, API de badge y panel) lo calculan desde la coleccion `vacaciones`.
 */
export function alertasDeTrabajador(
  t: TrabajadorConContrato,
  hoy: Date = new Date(),
  contratosPrevios: number = 0,
  diasFeriadoUsados: number = 0,
): AlertaVencimientoRRHH[] {
  if (t.estado === "finiquitado" || t.estado === "inactivo") return [];

  const alertas: AlertaVencimientoRRHH[] = [];
  const base = {
    trabajadorId: t.id,
    trabajadorNombre: nombreCompleto(t),
    rut: t.rut ?? "---",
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

  // 1. Contrato a plazo fijo por vencer (Art. 159 N4 CT).
  if (t.tipoContrato === "plazo_fijo" || t.tipoContrato === "por_faena") {
    conFecha(
      toDate(t.fechaTermino),
      "contrato_plazo_fijo",
      t.tipoContrato === "plazo_fijo"
        ? "Contrato a plazo fijo"
        : "Contrato por faena",
      "Renovar, finiquitar o notificar el termino antes del vencimiento",
    );

    // 1b. Segunda renovacion: se transforma en indefinido de pleno derecho.
    if (t.tipoContrato === "plazo_fijo" && contratosPrevios >= 2) {
      alertas.push({
        ...base,
        tipo: "contrato_plazo_fijo",
        detalle: "Segunda renovacion: contrato se transforma en indefinido",
        fechaVencimiento: null,
        diasRestantes: null,
        nivel: "critico",
        accionSugerida:
          "Convertir a contrato indefinido (Art. 159 N4 CT). Una tercera renovacion hace indefinido el contrato de pleno derecho.",
      });
    }
  }

  // 1c. Escrituracion del contrato (Art. 9 CT).
  // Senal real: el PDF adjunto o un contrato firmado en el portal, no el checkbox `contratoFirmado` del alta
  // (una atestacion administrativa de un solo uso, nunca vuelto a verificar).
  // No se apaga con el tiempo: mientras no exista el documento, la
  // infraccion sigue vigente y `conFecha` ya la deja "vencida" (dias
  // negativos) indefinidamente, igual que cualquier otro vencimiento.
  if (!t.documentos?.contratoUrl && !t.urlContratoAdjunto && !t.contratoEscriturado) {
    const fechaIngreso = toDate(t.fechaIngreso);
    if (fechaIngreso) {
      // Art. 9 CT: el plazo general es 15 dias habiles. Se reduce a 5 dias
      // para contratos por obra/faena determinada, o para cualquier contrato
      // (incluido uno a plazo fijo) de duracion menor a 30 dias. Un plazo
      // fijo de varios meses NO cae en la excepcion solo por ser plazo fijo.
      const fechaTermino = toDate(t.fechaTermino);
      const duracionCorta =
        t.tipoContrato === "plazo_fijo" && fechaTermino
          ? diasEntre(fechaIngreso, fechaTermino) < 30
          : false;
      const diasLegales =
        t.tipoContrato === "por_faena" || duracionCorta ? 5 : 15;

      const plazo = new Date(fechaIngreso);
      plazo.setDate(plazo.getDate() + diasLegales);
      conFecha(
        plazo,
        "escrituracion_contrato",
        "Contrato de trabajo sin escriturar",
        `Firmar y adjuntar el contrato de trabajo (Art. 9 CT: ${diasLegales} dias desde el ingreso).`,
      );
    }
  }

  // 2. Visa de trabajo (extranjeros).
  conFecha(
    toDate(t.vencimientoVisa),
    "visa",
    `Visa ${t.tipoVisa ?? "de trabajo"}`,
    "Solicitar renovacion ante Extranjeria",
  );

  // 3. Acreditaciones tecnicas (SEC, SISS, licencia clase D, etc.).
  for (const acr of t.acreditaciones ?? []) {
    conFecha(
      toDate(acr.vencimiento),
      "acreditacion",
      `${acr.tipo}${acr.numero ? ` N${acr.numero}` : ""}`,
      "Renovar la acreditacion antes de asignar faenas que la requieran",
    );
  }

  // 4. Examenes medicos ocupacionales (Ley 16.744).
  const ultimoPorTipo = new Map<string, { fecha: Date; tipo: string }>();
  for (const ex of t.seguridad?.examenMedico ?? []) {
    const f = toDate(ex.fecha);
    if (!f) continue;
    const previo = ultimoPorTipo.get(ex.tipo);
    if (!previo || f > previo.fecha)
      ultimoPorTipo.set(ex.tipo, { fecha: f, tipo: ex.tipo });
  }
  for (const { fecha, tipo } of ultimoPorTipo.values()) {
    const vence = new Date(fecha);
    vence.setFullYear(vence.getFullYear() + 1);
    conFecha(
      vence,
      "examen_medico",
      `Examen ocupacional: ${tipo}`,
      "Agendar nuevo examen con la mutual",
    );
  }

  // 5. ODI pendiente (DS N°44, que reemplazó al DS N°40).
  const tieneODI =
    t.seguridad?.tieneODI ??
    (t as unknown as Record<string, unknown>).tieneODI ??
    false;
  if (!tieneODI) {
    alertas.push({
      ...base,
      tipo: "odi_pendiente",
      detalle: "Obligacion de Informar (ODI) sin registrar",
      fechaVencimiento: null,
      diasRestantes: null,
      nivel: "vencido",
      accionSugerida: "Realizar y firmar la ODI (DS N°44)",
    });
  }

  // 6. EPP pendiente (DS 594).
  if (!(t.seguridad?.eppEntregado ?? false)) {
    alertas.push({
      ...base,
      tipo: "epp_pendiente",
      detalle: "Entrega de EPP sin registrar",
      fechaVencimiento: null,
      diasRestantes: null,
      nivel: "vencido",
      accionSugerida:
        "Registrar la entrega de elementos de proteccion personal",
    });
  }

  // 7. Cotizaciones mes anterior (Art. 22 Ley 17.322: día 10, o 13 si se declara
  // y paga por medio electrónico; https://www.suseso.gob.cl/613/w3-propertyvalue-136134.html,
  // consulta 2026-12-30). Antes citaba el «Art. 19», que es el del D.L. 3.500.
  // Vencen el dia 13. Alerta entre dia 10 y 12 (antes del vencimiento).
  // El dia 13 ya es el dia de pago; pasado el 13 la mora es del empleador
  // y la resolucion es pagar lo antes posible (no una alerta diaria).
  const diaHoy = hoy.getDate();
  if (diaHoy >= 10 && diaHoy < 13) {
    const mesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const nombreMes = formatFechaConOpciones(mesAnterior, {
      month: "long",
      year: "numeric",
    });
    const venceCotiz = new Date(hoy.getFullYear(), hoy.getMonth(), 13);
    alertas.push({
      ...base,
      tipo: "cotizaciones_mes",
      detalle: `Cotizaciones Previred de ${nombreMes} por pagar`,
      fechaVencimiento: iso(venceCotiz),
      diasRestantes: 13 - diaHoy,
      nivel: diaHoy >= 12 ? "critico" : "urgente",
      accionSugerida:
        "Pagar cotizaciones en Previred antes del dia 13 (Art. 22 Ley 17.322). Mora devenga interes penal.",
    });
  }

  // 8. Feriado acumulado sobre el tope legal (Art. 70 CT).
  // Devengo real (Art. 67, 1,25 dias/mes desde el ingreso) menos lo
  // efectivamente aprobado en `vacaciones` (`diasFeriadoUsados`) — no un
  // conteo de anos sin vacaciones, que no distingue a quien SI las toma.
  {
    const fechaIngreso = toDate(t.fechaIngreso);
    if (fechaIngreso) {
      const saldo = saldoFeriado({
        fechaIngreso,
        fechaCorte: hoy,
        diasUsados: diasFeriadoUsados,
        aniosTrabajoPrevios: t.aniosTrabajoPrevios,
      });
      if (saldo.excedeTopeLegal) {
        alertas.push({
          ...base,
          tipo: "feriado_acumulado",
          detalle: `Feriado acumulado: ${saldo.disponibles} dias disponibles`,
          fechaVencimiento: null,
          diasRestantes: null,
          nivel: "urgente",
          accionSugerida:
            saldo.advertencia ?? "Agendar el feriado acumulado (Art. 70 CT).",
        });
      }
    }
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
 * Calcula las alertas de toda la nomina.
 * La alerta de cotizaciones_mes se deduplica: solo se emite UNA vez por
 * organizacion (no una por cada trabajador activo).
 *
 * @param diasFeriadoUsadosPorTrabajador Mapa trabajadorId -> dias de
 *   vacaciones aprobados, para que `feriado_acumulado` no dependa solo del
 *   devengo desde el ingreso. Opcional: si no se pasa, equivale a 0 para
 *   todos (ver la nota de `alertasDeTrabajador`).
 * @param contratosPreviosPorTrabajador Mapa trabajadorId -> cantidad de
 *   contratos historicos (altas + renovaciones) en `contratos_trabajo`, para
 *   que la alerta de "segunda renovacion se vuelve indefinida" (Art. 159 N4
 *   CT) pueda dispararse de verdad. Opcional: si no se pasa, equivale a 0
 *   para todos y esa alerta especifica queda desactivada — asi era el
 *   comportamiento antes de conectar este dato (2026-09-30), no se cambia
 *   el default para no romper el test que llama sin este parametro.
 */
export function calcularVencimientosNomina(
  trabajadores: TrabajadorConContrato[],
  hoy: Date = new Date(),
  diasFeriadoUsadosPorTrabajador?: Map<string, number>,
  contratosPreviosPorTrabajador?: Map<string, number>,
): AlertaVencimientoRRHH[] {
  let cotizacionesYaEmitida = false;
  const todas = trabajadores.flatMap((t) => {
    const alertas = alertasDeTrabajador(
      t,
      hoy,
      contratosPreviosPorTrabajador?.get(t.id) ?? 0,
      diasFeriadoUsadosPorTrabajador?.get(t.id) ?? 0,
    );
    // Deduplicar cotizaciones: solo la primera instancia
    const filtradas = alertas.filter((a) => {
      if (a.tipo === "cotizaciones_mes") {
        if (cotizacionesYaEmitida) return false;
        cotizacionesYaEmitida = true;
      }
      return true;
    });
    return filtradas;
  });
  return todas.sort((a, b) => {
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
      rut: t.rut ?? "---",
      fechaNacimiento: iso(fechaNac!),
      dia: fechaNac!.getDate(),
      esHoy: fechaNac!.getDate() === diaActual,
    }))
    .sort((a, b) => a.dia - b.dia);
}

/**
 * Ficha de obra — lógica pura (sin React ni Firestore) para poder probarla.
 *
 * Junta en un solo lugar lo que el jefe de obra y la gerencia necesitan ver de
 * UNA obra: avance contra plazo, costo real contra presupuesto, dotación del
 * día y lo que requiere acción. Los datos ya existían repartidos en módulos
 * separados (Cost Ledger, asistencia, OC, partes diarios, calidad); aquí solo
 * se resumen y se decide qué es alerta.
 */

/* ───────────────────── Costo contra presupuesto ───────────────────── */

/** Lo mínimo que se necesita de una entrada del Cost Ledger. */
export interface EntradaCostoObra {
  tipo: string; // COMPROMETIDO | INCURRIDO | PAGADO | FORECAST_AJUSTE
  categoria: string; // MATERIALES | MANO_OBRA | SUBCONTRATO | EQUIPOS | INDIRECTO
  montoNeto: number;
}

export const ETIQUETA_CATEGORIA_COSTO: Record<string, string> = {
  MANO_OBRA: "Mano de obra",
  MATERIALES: "Materiales",
  SUBCONTRATO: "Subcontratos",
  EQUIPOS: "Equipos",
  OTRO: "Otros gastos",
  INDIRECTO: "Indirectos",
};

const ORDEN_CATEGORIAS = ["MANO_OBRA", "MATERIALES", "SUBCONTRATO", "EQUIPOS", "INDIRECTO"];

export interface CostoCategoria {
  categoria: string;
  etiqueta: string;
  incurrido: number;
  comprometido: number;
  /** incurrido + comprometido: lo que ya se gastó o ya está comprometido. */
  usado: number;
}

/** Contra qué se compara el costo: la meta de costo de la obra o el costo directo de sus partidas. */
export type BaseCosto = "meta" | "costo_directo";

export const ETIQUETA_BASE_COSTO: Record<BaseCosto, string> = {
  meta: "de la meta de costo",
  costo_directo: "del costo directo presupuestado",
};

export interface ResumenCostoObra {
  /** Costo presupuestado (nunca el precio de venta); 0 si la obra no lo tiene. */
  presupuesto: number;
  incurrido: number;
  comprometido: number;
  pagado: number;
  /** incurrido + comprometido (mismo criterio que `getObraCostSummary`). */
  usado: number;
  /** % del costo presupuestado ya usado, sin los indirectos; null si no hay contra qué comparar. */
  usadoPct: number | null;
  /** Solo categorías con movimiento, en orden fijo. */
  porCategoria: CostoCategoria[];
  /**
   * Razón por la que no hay presupuesto en pesos para comparar (obra pactada en
   * UF sin UF confiable). Si viene, la pantalla muestra "—" y este texto.
   */
  notaPresupuesto?: string | null;
  /** De dónde salió `presupuesto`; null si no hay. */
  base?: BaseCosto | null;
}

/** UF que entrega `obtenerIndicadoresChile()` (solo lo que se necesita). */
export interface UFDelDia {
  uf: number;
  /** true si el valor no es de hoy o es de referencia. */
  desactualizado?: boolean;
}

export const NOTA_UF_NO_CONFIABLE =
  "Presupuesto pactado en UF: no hay una UF al día para convertirlo a pesos, así que no se calcula el porcentaje usado.";

/**
 * Presupuesto en pesos para comparar contra el costo (que siempre está en pesos).
 * Obra en UF: se convierte con la UF del día; si la UF falló o viene
 * desactualizada NO se inventa un porcentaje: presupuesto 0 + nota con la razón.
 */
export function presupuestoParaCosto(
  moneda: "CLP" | "UF",
  presupuesto: number,
  uf: UFDelDia | null,
): { presupuestoCLP: number; nota: string | null } {
  if (moneda !== "UF") return { presupuestoCLP: presupuesto, nota: null };
  if (!(presupuesto > 0)) return { presupuestoCLP: 0, nota: null };
  if (!uf || !Number.isFinite(uf.uf) || uf.uf <= 0 || uf.desactualizado) {
    return { presupuestoCLP: 0, nota: NOTA_UF_NO_CONFIABLE };
  }
  return { presupuestoCLP: Math.round(presupuesto * uf.uf), nota: null };
}

/**
 * Precio de CONTRATO de la obra en pesos, base de «Contrato vigente» (contrato
 * + adicionales aprobados). Los adicionales se pactan sobre el precio de venta,
 * no sobre el costo directo de las partidas. null si no hay precio o si la obra
 * está en UF sin una UF confiable: la pantalla muestra «—» en vez de inventar.
 */
export function precioContratoEnCLP(
  moneda: "CLP" | "UF",
  precioVenta: number,
  uf: UFDelDia | null,
): number | null {
  const { presupuestoCLP } = presupuestoParaCosto(moneda, precioVenta, uf);
  return Number.isFinite(presupuestoCLP) && presupuestoCLP > 0 ? presupuestoCLP : null;
}

/**
 * Presupuesto de COSTO de la obra. Comparar el gasto con el precio de venta
 * escondía el sobrecosto: la venta trae gastos generales y utilidad (y a veces
 * IVA). Manda la meta de costo («costo directo máximo»); sin meta, el costo
 * directo de las partidas. La meta va en la moneda de la obra; las partidas, en pesos.
 */
export function presupuestoDeCosto(d: {
  moneda: "CLP" | "UF";
  meta: number;
  costoDirecto: number;
  uf: UFDelDia | null;
}): { presupuestoCLP: number; nota: string | null; base: BaseCosto | null } {
  const meta = presupuestoParaCosto(d.moneda, d.meta, d.uf);
  if (meta.presupuestoCLP > 0) return { ...meta, base: "meta" };
  if (d.costoDirecto > 0) return { presupuestoCLP: d.costoDirecto, nota: null, base: "costo_directo" };
  return { ...meta, base: null };
}

export function resumirCostoObra(
  entradas: readonly EntradaCostoObra[],
  presupuesto: number,
): ResumenCostoObra {
  let incurrido = 0;
  let comprometido = 0;
  let pagado = 0;
  const cat = new Map<string, { incurrido: number; comprometido: number }>();

  for (const e of entradas) {
    const monto = Number.isFinite(e.montoNeto) ? e.montoNeto : 0;
    const fila = cat.get(e.categoria) ?? { incurrido: 0, comprometido: 0 };
    if (e.tipo === "INCURRIDO") {
      incurrido += monto;
      fila.incurrido += monto;
    } else if (e.tipo === "COMPROMETIDO") {
      comprometido += monto;
      fila.comprometido += monto;
    } else if (e.tipo === "PAGADO") {
      pagado += monto;
    }
    cat.set(e.categoria, fila);
  }

  const usado = incurrido + comprometido;
  // La base es costo directo: los gastos generales no se comparan contra ella.
  const indirecto = cat.get("INDIRECTO");
  const usadoDirecto = usado - (indirecto ? indirecto.incurrido + indirecto.comprometido : 0);
  const presupuestoValido = Number.isFinite(presupuesto) && presupuesto > 0 ? presupuesto : 0;

  const porCategoria = [...cat.entries()]
    .map(([categoria, v]) => ({
      categoria,
      etiqueta: ETIQUETA_CATEGORIA_COSTO[categoria] ?? categoria,
      incurrido: v.incurrido,
      comprometido: v.comprometido,
      usado: v.incurrido + v.comprometido,
    }))
    .filter((c) => c.usado !== 0)
    .sort((a, b) => {
      const ia = ORDEN_CATEGORIAS.indexOf(a.categoria);
      const ib = ORDEN_CATEGORIAS.indexOf(b.categoria);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  return {
    presupuesto: presupuestoValido,
    incurrido,
    comprometido,
    pagado,
    usado,
    usadoPct: presupuestoValido > 0 ? Math.round((usadoDirecto / presupuestoValido) * 1000) / 10 : null,
    porCategoria,
  };
}

/* ───────────────────────── Personal de hoy ───────────────────────── */

/**
 * Quién está hoy en la obra, del equipo asignado: presente si marcó (QR o reloj)
 * o si el parte diario lo anota presente. Ausente o con licencia en el parte
 * también es un registro: no «falta marcar». El marcaje manda sobre el parte.
 * null = no se pudo leer ninguna de las dos fuentes.
 */
export function personalDeHoy(
  dotacionIds: readonly string[],
  marcajes: readonly string[] | null,
  parte: readonly { trabajadorId: string; estado: string }[] | null,
): { presentes: number; sinRegistro: number } | null {
  if (marcajes === null && parte === null) return null;
  const marcaron = new Set(marcajes ?? []);
  const enParte = new Map((parte ?? []).map((a) => [a.trabajadorId, a.estado]));
  let presentes = 0;
  let sinRegistro = 0;
  for (const id of new Set(dotacionIds)) {
    const estado = enParte.get(id);
    if (marcaron.has(id) || estado === "presente") presentes += 1;
    else if (estado !== "ausente" && estado !== "licencia") sinRegistro += 1;
  }
  return { presentes, sinRegistro };
}

/* ───────────────────────── Requieren acción ───────────────────────── */

export interface DatosAlertasObra {
  /** La obra está en ejecución (no en estudio, pausada ni cerrada). */
  enEjecucion: boolean;
  diasRestantes: number | null;
  avancePct: number | null;
  plazoPct: number | null;
  costoPct: number | null;
  rdiAbiertas: number;
  ncrAbiertas: number;
  /** Trabajadores activos asignados a la obra. */
  dotacion: number;
  /** Presentes hoy; null si no se pudo leer la asistencia. */
  /** Del equipo asignado, cuántos no tienen marcaje ni figuran en el parte de hoy. null = no se pudo leer. */
  sinRegistroHoy: number | null;
  esDiaHabil: boolean;
  ocPorAprobar: number;
  /** Días desde el último parte diario; null si nunca hubo uno. */
  diasSinParte: number | null;
  /** Vencimientos de RRHH vencidos/críticos de trabajadores de esta obra. */
  vencimientosCriticos: number;
  /** Órdenes de compra aprobadas/enviadas que superaron la fecha comprometida de entrega. */
  ocAtrasadas?: number;
  /** Boletas de garantía o pólizas contractuales vencidas o por vencer (<= 30 días). */
  garantiasPorVencer?: number;
  /** Especialidades de ingeniería (eléctrico, gas, sanitario, térmico) sin calcular. */
  pendientesIngenieria?: number;
}

export type NivelAlertaObra = "critico" | "atencion";

export interface AlertaObra {
  id: string;
  nivel: NivelAlertaObra;
  titulo: string;
  detalle: string;
  /** Ruta absoluta o relativa a la obra (empieza sin "/"). */
  destino: string;
}

const UMBRAL_ATRASO = 10; // puntos de % entre plazo consumido y avance
const UMBRAL_ATRASO_CRITICO = 20;
const UMBRAL_COSTO_ADELANTADO = 10;

export function alertasDeObra(d: DatosAlertasObra): AlertaObra[] {
  const a: AlertaObra[] = [];  if (d.garantiasPorVencer && d.garantiasPorVencer > 0) {
    a.push({
      id: "garantias",
      nivel: "critico",
      titulo: `${d.garantiasPorVencer} garantía${d.garantiasPorVencer === 1 ? "" : "s"} por vencer o vencida${d.garantiasPorVencer === 1 ? "" : "s"}`,
      detalle: "Boletas de garantía o pólizas contractuales con vencimiento próximo",
      destino: "finanzas",
    });
  }


  if (d.vencimientosCriticos > 0) {
    a.push({
      id: "rrhh",
      nivel: "critico",
      titulo: `${d.vencimientosCriticos} documento${d.vencimientosCriticos === 1 ? "" : "s"} laboral${d.vencimientosCriticos === 1 ? "" : "es"} vencido${d.vencimientosCriticos === 1 ? "" : "s"}`,
      detalle: "Contratos, exámenes o acreditaciones del personal de esta obra",
      destino: "/dashboard/rrhh/vencimientos",
    });
  }

  if (d.enEjecucion && d.diasRestantes !== null && d.diasRestantes < 0) {
    const n = Math.abs(d.diasRestantes);
    a.push({
      id: "plazo",
      nivel: "critico",
      titulo: `Plazo vencido hace ${n} día${n === 1 ? "" : "s"}`,
      detalle: "La fecha de término ya pasó y la obra sigue en ejecución",
      destino: "programacion",
    });
  }

  if (d.costoPct !== null && d.costoPct > 100) {
    a.push({
      id: "sobrecosto",
      nivel: "critico",
      titulo: `Sobre presupuesto: ${formatoPct(d.costoPct)} usado`,
      detalle: "Lo gastado y comprometido ya supera el presupuesto de la obra",
      destino: "finanzas",
    });
  } else if (
    d.costoPct !== null &&
    d.avancePct !== null &&
    d.costoPct - d.avancePct >= UMBRAL_COSTO_ADELANTADO
  ) {
    a.push({
      id: "costo-adelantado",
      nivel: "atencion",
      titulo: `Costo adelantado al avance`,
      detalle: `${formatoPct(d.costoPct)} del costo presupuestado usado con ${formatoPct(d.avancePct)} de avance`,
      destino: "finanzas",
    });
  }

  if (d.enEjecucion && d.avancePct !== null && d.plazoPct !== null) {
    const atraso = d.plazoPct - d.avancePct;
    if (atraso >= UMBRAL_ATRASO) {
      a.push({
        id: "atraso",
        nivel: atraso >= UMBRAL_ATRASO_CRITICO ? "critico" : "atencion",
        titulo: `Avance atrasado ${Math.round(atraso)} puntos`,
        detalle: `${formatoPct(d.avancePct)} de avance con ${formatoPct(d.plazoPct)} del plazo consumido`,
        destino: "programacion",
      });
    }
  }

  if (d.ncrAbiertas > 0) {
    a.push({
      id: "ncr",
      nivel: "atencion",
      titulo: `${d.ncrAbiertas} no conformidad${d.ncrAbiertas === 1 ? "" : "es"} abierta${d.ncrAbiertas === 1 ? "" : "s"}`,
      detalle: "Calidad",
      destino: "calidad",
    });
  }

  if (d.rdiAbiertas > 0) {
    a.push({
      id: "rdi",
      nivel: "atencion",
      titulo: `${d.rdiAbiertas} RDI sin responder`,
      detalle: "Consultas al proyectista o mandante",
      destino: "calidad",
    });
  }  if (d.ocAtrasadas && d.ocAtrasadas > 0) {
    a.push({
      id: "oc-atrasadas",
      nivel: "atencion",
      titulo: `${d.ocAtrasadas} orden${d.ocAtrasadas === 1 ? "" : "es"} de compra con entrega atrasada`,
      detalle: "Materiales pendientes que superaron la fecha comprometida",
      destino: "compras",
    });
  }

  if (d.pendientesIngenieria && d.pendientesIngenieria > 0) {
    a.push({
      id: "ingenieria",
      nivel: "atencion",
      titulo: `${d.pendientesIngenieria} especialidad${d.pendientesIngenieria === 1 ? "" : "es"} de ingeniería pendiente${d.pendientesIngenieria === 1 ? "" : "s"}`,
      detalle: "Cálculos técnicos o memorias normativas sin completar",
      destino: "ingenieria",
    });
  }


  if (d.ocPorAprobar > 0) {
    a.push({
      id: "oc",
      nivel: "atencion",
      titulo: `${d.ocPorAprobar} orden${d.ocPorAprobar === 1 ? "" : "es"} de compra por aprobar`,
      detalle: "Materiales detenidos hasta su aprobación",
      destino: "abastecimiento/aprobaciones",
    });
  }

  if (d.enEjecucion && d.esDiaHabil && d.dotacion > 0 && d.sinRegistroHoy !== null) {
    const faltan = d.sinRegistroHoy;
    if (faltan > 0) {
      a.push({
        id: "asistencia",
        nivel: "atencion",
        titulo: `${faltan} trabajador${faltan === 1 ? "" : "es"} sin asistencia registrada hoy`,
        detalle: `${d.dotacion - faltan} de ${d.dotacion} con marcaje o anotados en el parte diario`,
        destino: "ejecucion/rrhh/asistencia",
      });
    }
  }

  if (d.enEjecucion && d.esDiaHabil && (d.diasSinParte === null || d.diasSinParte >= 2)) {
    a.push({
      id: "parte",
      nivel: "atencion",
      titulo:
        d.diasSinParte === null
          ? "Sin partes diarios registrados"
          : `Sin parte diario hace ${d.diasSinParte} días`,
      detalle: "El libro de obra respalda avances, clima y personal ante el mandante",
      destino: "ejecucion/parte-diario",
    });
  }

  // Lo crítico primero; dentro de cada nivel se respeta el orden de arriba.
  return [...a.filter((x) => x.nivel === "critico"), ...a.filter((x) => x.nivel === "atencion")];
}

/* ───────────────────────────── Utilidades ───────────────────────────── */

export function formatoPct(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1).replace(".", ",")} %`;
}

/** Lunes a viernes, en la fecha de Chile dada como "YYYY-MM-DD". */
export function esDiaHabilChile(fechaISO: string): boolean {
  const [y, m, d] = fechaISO.split("-").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return dia >= 1 && dia <= 5;
}

/** Días completos entre dos fechas "YYYY-MM-DD" (b − a). */
export function diasEntre(a: string, b: string): number {
  const f = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((f(b) - f(a)) / 86_400_000);
}

/** Resuelve el destino de una alerta a una URL completa. */
export function rutaAlerta(alerta: AlertaObra, proyectoId: string): string {
  return alerta.destino.startsWith("/")
    ? alerta.destino
    : `/dashboard/proyectos/${proyectoId}/${alerta.destino}`;
}

/**
 * Estados en que una orden de compra todavía espera mercadería. Son los
 * nombres reales de `EstadoOC` (antes la ficha buscaba "EMITIDA" y
 * "RECEPCION_PARCIAL", que no existen, y una OC parcial atrasada no alertaba).
 */
export const ESTADOS_OC_ESPERANDO_ENTREGA: ReadonlySet<string> = new Set([
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
]);

/** ¿La OC sigue sin llegar completa y ya pasó su fecha de entrega? */
export function ocAtrasada(
  oc: { estado: string; fechaEntregaEsperada?: Date | null },
  ahoraMs: number,
): boolean {
  return (
    ESTADOS_OC_ESPERANDO_ENTREGA.has(oc.estado) &&
    !!oc.fechaEntregaEsperada &&
    oc.fechaEntregaEsperada.getTime() < ahoraMs
  );
}

/** Una no conformidad cuenta como abierta mientras no esté «Cerrada». */
export function ncAbierta(estado: string | undefined): boolean {
  return (
    estado === "Abierta" || estado === "En revisión" ||
    // Formas antiguas de la colección raíz.
    estado === "abierta" || estado === "ABIERTA" || estado === "pendiente" || estado === "Pendiente"
  );
}

export interface PlazoObra {
  /** "Día 34 de 180" o "Parte en 5 día(s)". */
  texto: string;
  /** % del plazo consumido; null sin fecha de término. */
  pct: number | null;
  /** Días a la fecha de término (negativo = vencido); null sin fecha. */
  diasRestantes: number | null;
}

/**
 * Avance del plazo de la obra. El plazo cuenta el día de inicio y el de
 * término (inicio 1-mar y término 3-mar son 3 días): el día de inicio es
 * «Día 1» y el de término es «Día N de N». Antes el total se contaba sin el
 * último día y la obra llegaba a «N de N» un día antes de terminar.
 */
export function plazoDeObra(
  fechaInicio: string | undefined,
  fechaTermino: string | undefined,
  hoy: string,
): PlazoObra | null {
  if (!fechaInicio) return null;
  const transcurridos = diasEntre(fechaInicio, hoy);
  const diasRestantes = fechaTermino ? diasEntre(hoy, fechaTermino) : null;
  if (transcurridos < 0) {
    return { texto: `Parte en ${Math.abs(transcurridos)} día(s)`, pct: 0, diasRestantes };
  }
  if (!fechaTermino) return { texto: `Día ${transcurridos + 1}`, pct: null, diasRestantes };
  const totales = diasEntre(fechaInicio, fechaTermino) + 1;
  if (totales <= 0) return { texto: `Día ${transcurridos + 1}`, pct: null, diasRestantes };
  return {
    texto: `Día ${Math.min(transcurridos + 1, totales)} de ${totales}`,
    pct: Math.min(100, Math.round(((transcurridos + 1) / totales) * 100)),
    diasRestantes,
  };
}

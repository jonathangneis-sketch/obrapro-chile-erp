/**
 * Planilla de cubicación — cálculo y conversión fila ↔ línea.
 *
 * La planilla (tipo Excel) es la fuente de la cubicación: el total, el
 * guardado y lo que leen Abastecimiento y el Presupuesto salen de sus filas.
 * Antes, lo que se escribía en la planilla no se sumaba ni se guardaba.
 *
 * Reglas (todas verificables con los propios datos, sin normativa):
 *  - Con dimensiones: cantidad × largo × ancho × alto, usando solo las
 *    dimensiones presentes. 3 dimensiones → m3, 2 → m2, 1 → m. La unidad se
 *    deduce de ellas; no se puede escribir una unidad que no calce.
 *  - Sin dimensiones: el neto es la cantidad, en la unidad elegida (un, kg, gl…).
 *  - Fila de la calculadora NCh 353 o ya guardada: conserva su neto y su unidad
 *    (`netoFijo`) hasta que el usuario cambia cantidad o dimensiones.
 *  - Una fila sin datos reales no cuenta (la cantidad 1 por defecto no es dato).
 *  - Valores negativos, cero o no numéricos en una dimensión dejan la fila con
 *    error: no se suma en silencio.
 */
import type { EstadoCubicacion, LineaCubicacion } from "@/types/cubicacion";

export type UnidadPlanilla = "m" | "m2" | "m3" | "kg" | "un" | "gl";

export const UNIDADES_PLANILLA: readonly UnidadPlanilla[] = ["m3", "m2", "m", "kg", "un", "gl"];

/** Fila de la planilla tal como la edita el usuario (valores crudos). */
export interface FilaPlanilla {
  id?: string;
  plano: string;
  revision: string;
  nivel: string;
  ejes: string;
  tag: string;
  /** Id de plantilla de cubicación (hormigon_pilares, albanileria…). */
  partida: string;
  cantidad: number | string | null;
  largo: number | string | null;
  ancho: number | string | null;
  alto: number | string | null;
  /** Unidad elegida a mano; solo cuenta cuando no hay dimensiones. */
  unidad: string;
  // Datos que no se editan en la planilla:
  netoFijo?: number | null;
  unidadFija?: UnidadPlanilla;
  /** Cantidad de compra de una fila de la calculadora (con merma). */
  brutoFijo?: number | null;
  mermaPct?: number;
  estado?: EstadoCubicacion;
  /** Valores de entrada de la calculadora, para no perderlos al guardar. */
  camposCalculadora?: Record<string, number | string | boolean>;
  /**
   * Datos de la línea guardada de la que viene la fila. Se conservan para que
   * reabrir y guardar sin cambios no reescriba quién la creó, cuándo, ni con
   * qué regla se calculó.
   */
  origen?: OrigenLinea;
}

export type OrigenLinea = Pick<
  LineaCubicacion,
  "reglaCubicacionId" | "versionRegla" | "metodoIngreso" | "creadoEn" | "calculistaId" | "version"
>;

/** Id único y estable de una línea; se asigna una vez, cuando la fila recibe datos. */
export function nuevoIdFila(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return `pl-${c.randomUUID()}`;
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** ¿Los valores de esta fila están fijados (calculadora o línea no reproducible)? */
export function filaTieneValorFijo(f: FilaPlanilla): boolean {
  return f.netoFijo != null && f.unidadFija != null;
}

export interface ResultadoFila {
  neto: number;
  unidad: UnidadPlanilla;
  /** Texto del cálculo, ej. «2 × 3,5 × 0,4 = 2,8 m2». */
  formula: string;
  error?: string;
}

export function filaVacia(partida = ""): FilaPlanilla {
  return {
    plano: "",
    revision: "",
    nivel: "",
    ejes: "",
    tag: "",
    partida,
    cantidad: null,
    largo: null,
    ancho: null,
    alto: null,
    unidad: "",
  };
}

/**
 * Convierte lo que se escribe en una celda a número.
 * Coma → decimal (los puntos son miles): «1.250,5» = 1250,5.
 * Solo puntos → el punto es decimal: «1.5» = 1,5 (son metros, no miles).
 * Devuelve null si está vacío y NaN si no es un número.
 */
export function parsearNumero(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : Number.NaN;
  const s = String(v).trim();
  if (s === "") return null;
  const limpio = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^-?\d+(\.\d+)?$/.test(limpio)) return Number.NaN;
  return Number(limpio);
}

function redondear(n: number): number {
  return Number(n.toFixed(2));
}

function fmt(n: number): string {
  return String(redondear(n)).replace(".", ",");
}

/** Texto de una celda: Handsontable entrega null en las filas nuevas. */
function t(v: unknown): string {
  return String(v ?? "").trim();
}

function esUnidad(u: string): u is UnidadPlanilla {
  return (UNIDADES_PLANILLA as readonly string[]).includes(u);
}

/** ¿La fila tiene algo escrito aparte de los valores por defecto? */
export function filaTieneDatos(f: FilaPlanilla): boolean {
  if (f.netoFijo != null) return true;
  if (t(f.plano) || t(f.tag)) return true;
  return [f.largo, f.ancho, f.alto].some((v) => parsearNumero(v) !== null) || parsearNumero(f.cantidad) !== null;
}

export function calcularFila(f: FilaPlanilla): ResultadoFila | null {
  if (!filaTieneDatos(f)) return null;

  const cantidadCruda = parsearNumero(f.cantidad);
  const cantidad = cantidadCruda === null ? 1 : cantidadCruda;
  const dims = [f.largo, f.ancho, f.alto].map(parsearNumero);
  const dimsEscritas = dims.filter((d) => d !== null) as number[];
  const unidadElegida: UnidadPlanilla = esUnidad(t(f.unidad)) ? (t(f.unidad) as UnidadPlanilla) : "un";

  const conError = (error: string): ResultadoFila => ({ neto: 0, unidad: unidadElegida, formula: "", error });

  if (Number.isNaN(cantidad) || cantidad <= 0) return conError("La cantidad debe ser mayor que 0.");
  if (dimsEscritas.some((d) => Number.isNaN(d) || d <= 0)) {
    return conError("Largo, ancho y alto deben ser números mayores que 0.");
  }

  if (dimsEscritas.length > 0) {
    const unidad: UnidadPlanilla = dimsEscritas.length === 3 ? "m3" : dimsEscritas.length === 2 ? "m2" : "m";
    // Una fila que venía de la calculadora y no se tocó conserva su neto.
    if (f.netoFijo != null && f.unidadFija) {
      return { neto: redondear(f.netoFijo), unidad: f.unidadFija, formula: `${fmt(f.netoFijo)} ${f.unidadFija} (calculadora NCh 353)` };
    }
    const neto = redondear(dimsEscritas.reduce((p, d) => p * d, cantidad));
    const partes = [cantidad !== 1 ? fmt(cantidad) : null, ...dimsEscritas.map(fmt)].filter(Boolean);
    return { neto, unidad, formula: `${partes.join(" × ")} = ${fmt(neto)} ${unidad}` };
  }

  if (f.netoFijo != null && f.unidadFija) {
    return { neto: redondear(f.netoFijo), unidad: f.unidadFija, formula: `${fmt(f.netoFijo)} ${f.unidadFija} (calculadora NCh 353)` };
  }
  if (cantidadCruda === null) {
    return conError("Escribe una cantidad o las dimensiones (largo, ancho, alto).");
  }
  return { neto: redondear(cantidad), unidad: unidadElegida, formula: `${fmt(cantidad)} ${unidadElegida}` };
}

export interface ContextoLinea {
  organizationId: string;
  proyectoId: string;
  calculistaId: string;
  /** Partida para las filas que no eligieron una. */
  partidaPorDefecto: string;
  ahora: string;
}

/** Convierte una fila válida en la línea que se guarda y leen otros módulos. */
export function lineaDesdeFila(f: FilaPlanilla, ctx: ContextoLinea): LineaCubicacion | null {
  const r = calcularFila(f);
  if (!r || r.error) return null;

  const dims = { largo: parsearNumero(f.largo), ancho: parsearNumero(f.ancho), alto: parsearNumero(f.alto) };
  const geometria: Record<string, number | string | boolean> = { ...(f.camposCalculadora ?? {}) };
  for (const [k, v] of Object.entries(dims)) {
    if (v !== null && !Number.isNaN(v)) geometria[k] = v;
  }

  const merma = f.netoFijo != null ? (f.mermaPct ?? 0) : 0;
  const compra = f.netoFijo != null && f.brutoFijo != null ? f.brutoFijo : redondear(r.neto * (1 + merma / 100));
  const partida = t(f.partida) || ctx.partidaPorDefecto;
  const plano = t(f.plano);
  const nivel = t(f.nivel);
  const cantidadElementos = parsearNumero(f.cantidad);

  // Calculadora NCh 353 sin tocar: conserva su regla. Cualquier otra fila es
  // una medición de planilla. Si la fila venía guardada, se respeta quién la
  // creó y cuándo; la versión sube solo cuando cambia la regla con que se calculó.
  const esParametrica = f.netoFijo != null && f.unidadFija != null;
  const o = f.origen;
  const reglaCubicacionId = esParametrica ? "NCh353-PARAMETRICA" : "PLANILLA-DIRECTA";
  const versionRegla = esParametrica ? "NCh353:2018" : "planilla-v1";
  const metodoIngreso = esParametrica ? "PARAMETRICO" : "MEDICION_PLANO";
  const sinCambios = !!o && o.reglaCubicacionId === reglaCubicacionId && o.metodoIngreso === metodoIngreso;

  return {
    id: f.id ?? nuevoIdFila(),
    organizationId: ctx.organizationId,
    proyectoId: ctx.proyectoId,
    capituloId: "ESTRUCTURAS",
    especialidadId: partida,
    partidaId: partida,
    reglaCubicacionId,
    versionRegla,
    metodoIngreso,
    cantidadElementos: cantidadElementos !== null && !Number.isNaN(cantidadElementos) ? cantidadElementos : 1,
    referencia: {
      documentoId: plano || "SIN-PLANO",
      revisionId: t(f.revision) || "0",
      // Firestore rechaza `undefined`: la clave solo existe si hay nivel.
      ...(nivel ? { nivelId: nivel } : {}),
      tagElemento: t(f.tag) || "ELEMENTO",
      codigoDocumentoSnapshot: plano,
      revisionSnapshot: t(f.revision),
      ubicacionSnapshot: t(f.nivel) || "Planilla",
      ejesSnapshot: t(f.ejes),
    },
    camposGeometria: geometria,
    descuentos: [],
    intersecciones: [],
    formulaSnapshot: r.formula,
    variablesFormulaSnapshot: {},
    resultadoNeto: {
      unidadNormativa: r.unidad,
      cantidadNeta: r.neto,
      precision: 2,
      mermaCompraPct: merma,
      cantidadCompra: compra,
    },
    estado: f.estado ?? "BORRADOR",
    calculistaId: o?.calculistaId ?? ctx.calculistaId,
    creadoEn: o?.creadoEn ?? ctx.ahora,
    actualizadoEn: ctx.ahora,
    version: o ? (sinCambios ? o.version : o.version + 1) : 1,
  };
}

/**
 * Línea guardada → fila de la planilla (para reabrir una cubicación).
 *
 * Una línea hecha en la planilla se reabre editable: se recalcula con sus
 * propias medidas y debe dar el mismo neto. Una línea de la calculadora NCh 353
 * (o cuyo neto no se puede reproducir con cantidad × largo × ancho × alto) se
 * reabre con su neto fijo, porque su fórmula usa otros datos (espesor, etc.);
 * esas filas no se editan en sus medidas: se borran y se vuelven a calcular.
 */
export function filaDesdeLinea(l: LineaCubicacion): FilaPlanilla {
  const g = l.camposGeometria ?? {};
  const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const unidad = l.resultadoNeto.unidadNormativa;
  const fila: FilaPlanilla = {
    id: l.id,
    plano: l.referencia.codigoDocumentoSnapshot ?? "",
    revision: l.referencia.revisionSnapshot ?? "",
    nivel: l.referencia.nivelId ?? "",
    ejes: l.referencia.ejesSnapshot ?? "",
    tag: l.referencia.tagElemento === "ELEMENTO" ? "" : (l.referencia.tagElemento ?? ""),
    partida: l.partidaId ?? "",
    cantidad: l.cantidadElementos ?? 1,
    largo: num(g.largo),
    ancho: num(g.ancho),
    alto: num(g.alto) ?? num(g.profundidad),
    unidad,
    estado: l.estado,
    camposCalculadora: Object.fromEntries(
      Object.entries(g).filter(([k]) => !["largo", "ancho", "alto"].includes(k)),
    ),
    origen: {
      reglaCubicacionId: l.reglaCubicacionId,
      versionRegla: l.versionRegla,
      metodoIngreso: l.metodoIngreso,
      creadoEn: l.creadoEn,
      calculistaId: l.calculistaId,
      version: l.version,
    },
  };

  const guardado = l.resultadoNeto.cantidadNeta;
  const recalculo = calcularFila(fila);
  const reproduce =
    !!recalculo && !recalculo.error && recalculo.unidad === unidad && Math.abs(recalculo.neto - guardado) < 0.005;

  if (l.metodoIngreso === "PARAMETRICO" || !reproduce) {
    fila.netoFijo = guardado;
    fila.unidadFija = unidad as UnidadPlanilla;
    fila.brutoFijo = l.resultadoNeto.cantidadCompra ?? null;
    fila.mermaPct = l.resultadoNeto.mermaCompraPct ?? 0;
  }
  return fila;
}

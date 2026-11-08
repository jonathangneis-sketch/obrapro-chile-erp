/**
 * Conciliación cubicación ↔ presupuesto.
 *
 * Compara, partida por partida, la cantidad presupuestada contra lo que
 * respalda la cubicación, y valoriza la diferencia al precio unitario de la
 * partida. Es lo que un estudio de propuestas o una oficina técnica revisa a
 * mano antes de emitir un presupuesto o un estado de pago.
 *
 * Reglas (todas verificables con los propios datos, sin normativa):
 *  - El vínculo es explícito: `LineaCubicacion.partidaId` es igual al `id`
 *    de la partida, a su `claveCubicacion` o —en partidas creadas por la
 *    sincronización antigua— a su descripción literal. Nada se asocia por
 *    parecido de texto; una línea sin partida queda «huérfana».
 *  - Por defecto solo las líneas APROBADAS respaldan cantidad; el resto se
 *    informa aparte («en proceso»). `estadosQueRespaldan` lo amplía cuando el
 *    flujo de aprobación aún no se usa. Las obsoletas o eliminadas no cuentan.
 *  - Se compara la cantidad NETA. La merma va en el APU (consumo y % merma):
 *    llevar al presupuesto la cantidad de compra la cobraría dos veces.
 *  - Una línea en otra unidad que su partida no se suma: se reporta.
 *  - Dos líneas activas de la misma partida con la misma referencia
 *    planimétrica (documento, revisión, ubicación y elemento) son un posible
 *    doble conteo: se informan, no se descartan solas.
 *  - La tolerancia por defecto (2 %) es un criterio de gestión de ObraPro,
 *    configurable; no proviene de una norma.
 */
import type { LineaCubicacion } from "@/types/cubicacion";
import type { PartidaPresupuesto } from "./tipos";

export type EstadoLineaConciliacion =
  | "BORRADOR"
  | "EN_REVISION"
  | "OBSERVADO"
  | "APROBADO"
  | "OBSOLETO"
  | "REQUIERE_RECUBICACION";

/** Subconjunto de `LineaCubicacion` que necesita la conciliación. */
export interface LineaConciliable {
  id: string;
  partidaId: string;
  estado: EstadoLineaConciliacion;
  unidad: string;
  cantidadNeta: number;
  /** Clave de la referencia planimétrica (documento·revisión·ubicación·elemento). */
  referencia?: string;
  eliminada?: boolean;
}

export type EstadoConciliacion = "CUADRA" | "SOBRE_CUBICADO" | "BAJO_CUBICADO" | "SIN_CUBICAR" | "SIN_CANTIDAD";

export interface FilaConciliacion {
  partidaId: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidadPresupuesto: number;
  cantidadAprobada: number;
  cantidadEnProceso: number;
  /** cantidadAprobada − cantidadPresupuesto. */
  diferencia: number;
  /** diferencia ÷ cantidadPresupuesto; null si el presupuesto es 0. */
  diferenciaPct: number | null;
  /** diferencia × precio unitario (CLP). Positivo = falta presupuesto. */
  impacto: number;
  estado: EstadoConciliacion;
  lineasAprobadas: number;
}

export type TipoHallazgoConciliacion = "LINEA_HUERFANA" | "UNIDAD_INCOMPATIBLE" | "DOBLE_CONTEO" | "CANTIDAD_INVALIDA";

export interface HallazgoConciliacion {
  tipo: TipoHallazgoConciliacion;
  lineaIds: string[];
  partidaId?: string;
  mensaje: string;
}

export interface ResultadoConciliacion {
  filas: FilaConciliacion[];
  hallazgos: HallazgoConciliacion[];
  resumen: {
    partidas: number;
    cuadran: number;
    sobreCubicadas: number;
    bajoCubicadas: number;
    sinCubicar: number;
    /** Suma de impactos positivos: presupuesto que falta según cubicación. */
    faltante: number;
    /** Suma de impactos negativos (en valor absoluto): presupuesto sobrante. */
    sobrante: number;
    /** % del monto presupuestado cuyas partidas tienen respaldo aprobado. */
    coberturaMonto: number;
  };
}

export interface OpcionesConciliacion {
  /** Tolerancia relativa para considerar que cuadra. Por defecto 0,02 (2 %). */
  tolerancia?: number;
  /** Estados de línea que respaldan cantidad. Por defecto solo APROBADO. */
  estadosQueRespaldan?: EstadoLineaConciliacion[];
}

export const TOLERANCIA_CONCILIACION_POR_DEFECTO = 0.02;

const ALIAS_UNIDAD: Record<string, string> = {
  m: "m", ml: "m", "m.l.": "m", "m.l": "m", mts: "m", metro: "m", metros: "m",
  m2: "m2", "m²": "m2", mt2: "m2",
  m3: "m3", "m³": "m3", mt3: "m3",
  kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg",
  un: "un", u: "un", und: "un", unid: "un", unidad: "un", unidades: "un", c_u: "un", "c/u": "un",
  gl: "gl", glb: "gl", global: "gl",
};

/** Normaliza la forma de escribir una unidad («M²», «m2», «mt2» → «m2»). */
export function normalizarUnidad(u: string): string {
  const k = (u ?? "").trim().toLowerCase().replace(/\s+/g, "");
  return ALIAS_UNIDAD[k] ?? k;
}

const ESTADOS_ACTIVOS: ReadonlySet<EstadoLineaConciliacion> = new Set([
  "BORRADOR",
  "EN_REVISION",
  "OBSERVADO",
  "APROBADO",
  "REQUIERE_RECUBICACION",
]);

/**
 * Índice de partidas por las claves que puede traer una línea de cubicación:
 * id, claveCubicacion y (compatibilidad) descripción literal. Gana la primera
 * coincidencia en ese orden.
 */
export function indicePartidasPorClave(partidas: PartidaPresupuesto[]): (clave: string) => PartidaPresupuesto | undefined {
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const porClave = new Map<string, PartidaPresupuesto>();
  const porDescripcion = new Map<string, PartidaPresupuesto>();
  for (const p of partidas) {
    if (p.claveCubicacion && !porClave.has(p.claveCubicacion)) porClave.set(p.claveCubicacion, p);
    if (p.descripcion && !porDescripcion.has(p.descripcion)) porDescripcion.set(p.descripcion, p);
  }
  return (clave) => (clave ? porId.get(clave) ?? porClave.get(clave) ?? porDescripcion.get(clave) : undefined);
}

export function conciliarCubicacionPresupuesto(
  partidas: PartidaPresupuesto[],
  lineas: LineaConciliable[],
  opciones: OpcionesConciliacion = {},
): ResultadoConciliacion {
  const tol = opciones.tolerancia ?? TOLERANCIA_CONCILIACION_POR_DEFECTO;
  const respaldan = new Set(opciones.estadosQueRespaldan ?? ["APROBADO"]);
  const buscar = indicePartidasPorClave(partidas);
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const hallazgos: HallazgoConciliacion[] = [];
  const aprobada = new Map<string, number>();
  const enProceso = new Map<string, number>();
  const nAprobadas = new Map<string, number>();
  const porReferencia = new Map<string, string[]>();

  for (const l of lineas) {
    if (l.eliminada || l.estado === "OBSOLETO") continue;
    const p = buscar(l.partidaId);
    if (!p) {
      hallazgos.push({
        tipo: "LINEA_HUERFANA",
        lineaIds: [l.id],
        mensaje: `La línea ${l.id} apunta a una partida que no está en el presupuesto (${l.partidaId || "sin partida"}).`,
      });
      continue;
    }
    if (!Number.isFinite(l.cantidadNeta) || l.cantidadNeta < 0) {
      hallazgos.push({
        tipo: "CANTIDAD_INVALIDA",
        lineaIds: [l.id],
        partidaId: p.id,
        mensaje: `La línea ${l.id} de ${p.codigo} tiene una cantidad no válida (${l.cantidadNeta}).`,
      });
      continue;
    }
    if (normalizarUnidad(l.unidad) !== normalizarUnidad(p.unidad)) {
      hallazgos.push({
        tipo: "UNIDAD_INCOMPATIBLE",
        lineaIds: [l.id],
        partidaId: p.id,
        mensaje: `La línea ${l.id} está en «${l.unidad}» y la partida ${p.codigo} en «${p.unidad}»: no se suma.`,
      });
      continue;
    }
    if (l.referencia) {
      const k = `${p.id}::${l.referencia}`;
      porReferencia.set(k, [...(porReferencia.get(k) ?? []), l.id]);
    }
    if (respaldan.has(l.estado)) {
      aprobada.set(p.id, (aprobada.get(p.id) ?? 0) + l.cantidadNeta);
      nAprobadas.set(p.id, (nAprobadas.get(p.id) ?? 0) + 1);
    } else if (ESTADOS_ACTIVOS.has(l.estado)) {
      enProceso.set(p.id, (enProceso.get(p.id) ?? 0) + l.cantidadNeta);
    }
  }

  for (const [k, ids] of porReferencia) {
    if (ids.length < 2) continue;
    const partidaId = k.split("::")[0];
    const p = porId.get(partidaId);
    hallazgos.push({
      tipo: "DOBLE_CONTEO",
      lineaIds: ids,
      partidaId,
      mensaje: `${ids.length} líneas de ${p?.codigo ?? partidaId} cubican el mismo elemento del mismo plano: revisar posible doble conteo.`,
    });
  }

  const filas: FilaConciliacion[] = partidas.map((p) => {
    const cantP = Number.isFinite(p.cantidad) ? p.cantidad : 0;
    const cantA = aprobada.get(p.id) ?? 0;
    const lineasAprobadas = nAprobadas.get(p.id) ?? 0;
    const diferencia = cantA - cantP;
    const diferenciaPct = cantP > 0 ? diferencia / cantP : null;
    const pu = Number.isFinite(p.precioUnitario) ? p.precioUnitario : 0;
    let estado: EstadoConciliacion;
    if (cantP <= 0) estado = "SIN_CANTIDAD";
    else if (lineasAprobadas === 0) estado = "SIN_CUBICAR";
    else if (Math.abs(diferencia) <= tol * cantP) estado = "CUADRA";
    else estado = diferencia > 0 ? "SOBRE_CUBICADO" : "BAJO_CUBICADO";
    return {
      partidaId: p.id,
      codigo: p.codigo,
      descripcion: p.descripcion,
      unidad: p.unidad,
      cantidadPresupuesto: cantP,
      cantidadAprobada: cantA,
      cantidadEnProceso: enProceso.get(p.id) ?? 0,
      diferencia,
      diferenciaPct,
      // Sin cubicación aprobada no hay respaldo para valorizar la diferencia.
      impacto: lineasAprobadas === 0 ? 0 : Math.round(diferencia * pu),
      estado,
      lineasAprobadas,
    };
  });

  const montoTotal = partidas.reduce((s, p) => s + (Number.isFinite(p.subtotal) ? p.subtotal : 0), 0);
  const montoCubierto = partidas
    .filter((p) => (nAprobadas.get(p.id) ?? 0) > 0)
    .reduce((s, p) => s + (Number.isFinite(p.subtotal) ? p.subtotal : 0), 0);

  return {
    filas,
    hallazgos,
    resumen: {
      partidas: filas.length,
      cuadran: filas.filter((f) => f.estado === "CUADRA").length,
      sobreCubicadas: filas.filter((f) => f.estado === "SOBRE_CUBICADO").length,
      bajoCubicadas: filas.filter((f) => f.estado === "BAJO_CUBICADO").length,
      sinCubicar: filas.filter((f) => f.estado === "SIN_CUBICAR").length,
      faltante: filas.reduce((s, f) => s + Math.max(0, f.impacto), 0),
      sobrante: filas.reduce((s, f) => s + Math.max(0, -f.impacto), 0),
      coberturaMonto: montoTotal > 0 ? montoCubierto / montoTotal : 0,
    },
  };
}

// ── Cubicación → partidas de presupuesto ─────────────────────────────────────

export interface GrupoCubicacion {
  /** Clave de la línea (`partidaId`). */
  clave: string;
  unidad: string;
  /** Suma de cantidades NETAS de las líneas activas del grupo. */
  cantidadNeta: number;
  lineaIds: string[];
}

export interface ResultadoAgrupacion {
  grupos: GrupoCubicacion[];
  /** Claves cuyas líneas vienen en unidades distintas: no se suman. */
  unidadesMixtas: string[];
}

/**
 * Agrupa las líneas de una cubicación por clave para llevarlas al
 * presupuesto: suma TODAS las líneas de cada clave (no solo la primera) y
 * usa la cantidad neta (la merma la aplica el APU).
 */
export function agruparCubicacionParaPresupuesto(lineas: LineaConciliable[]): ResultadoAgrupacion {
  const grupos = new Map<string, GrupoCubicacion>();
  const mixtas = new Set<string>();
  for (const l of lineas) {
    if (l.eliminada || l.estado === "OBSOLETO") continue;
    if (!l.partidaId || !Number.isFinite(l.cantidadNeta) || l.cantidadNeta < 0) continue;
    const u = normalizarUnidad(l.unidad);
    const g = grupos.get(l.partidaId);
    if (!g) {
      grupos.set(l.partidaId, { clave: l.partidaId, unidad: u, cantidadNeta: l.cantidadNeta, lineaIds: [l.id] });
    } else if (g.unidad !== u) {
      mixtas.add(l.partidaId);
    } else {
      g.cantidadNeta += l.cantidadNeta;
      g.lineaIds.push(l.id);
    }
  }
  for (const k of mixtas) grupos.delete(k);
  return {
    grupos: [...grupos.values()].map((g) => ({ ...g, cantidadNeta: Math.round(g.cantidadNeta * 1000) / 1000 })),
    unidadesMixtas: [...mixtas],
  };
}

/**
 * Valores de relleno que la calculadora paramétrica escribe cuando la línea
 * no viene de un plano. Con ellos no se puede afirmar que dos líneas cubican
 * el mismo elemento, así que no generan clave de referencia.
 */
const REFERENCIAS_DE_RELLENO = new Set(["", "DOC-CALC", "ELEMENTO"]);

/** Adapta una línea guardada por el módulo de cubicación. */
export function aLineaConciliable(l: LineaCubicacion): LineaConciliable {
  const r = l.referencia;
  const conPlano = r && !REFERENCIAS_DE_RELLENO.has(r.documentoId ?? "") && !REFERENCIAS_DE_RELLENO.has(r.tagElemento ?? "");
  return {
    id: l.id,
    partidaId: l.partidaId,
    estado: l.estado,
    unidad: l.resultadoNeto?.unidadNormativa ?? "",
    cantidadNeta: Number(l.resultadoNeto?.cantidadNeta),
    referencia: conPlano
      ? [r.documentoId, r.revisionId, r.ubicacionId ?? r.ubicacionSnapshot ?? "", r.elementoId ?? r.tagElemento].join("·")
      : undefined,
    eliminada: Boolean(l.eliminadoEn),
  };
}

/**
 * Vista normalizada de un documento de `proyectos`.
 *
 * La colección recibió documentos con TRES formas distintas y cada pantalla
 * leía una sola:
 *   - Modelo de dominio (`Proyecto`, pantalla "Nuevo proyecto"): `estado` en
 *     MAYÚSCULAS (EN_ESTUDIO | ACTIVO | …), `presupuestoVenta`, `mandante`,
 *     `ubicacion{}`, `fechaEntregaTerreno`, `plazoDias`, `moneda`.
 *   - Forma legada (POST /api/projects, importadores): `estado` en minúscula
 *     ("activo", "licitacion", "completado"), `presupuestoTotal`, `cliente`,
 *     `comuna`/`region` planos, `fechaInicio`/`fechaTermino`.
 *   - `Project` (types/index.ts): `fase` ("estudio" | "licitacion" | "ejecucion")
 *     y `presupuesto`.
 *
 * Resultado: el Centro de Operaciones contaba 0 proyectos en ejecución, la lista
 * de Estudios filtraba `estado === "estudio"` (nunca coincidía con `EN_ESTUDIO`)
 * y el Resumen mostraba presupuesto $0 para todo proyecto creado desde la UI.
 * Esta función es el único lugar donde se interpreta esa variedad.
 */

import { esProyectoEjemplo } from "./obraEjemploId";
import { aFechaLocal } from "@/lib/utils/fechaChile";

export type FaseProyecto =
  | "estudio"
  | "ejecucion"
  | "pausado"
  | "recepcion"
  | "finalizado"
  | "historico"
  | "desconocida";

const FASE_POR_ESTADO: Record<string, FaseProyecto> = {
  en_estudio: "estudio",
  estudio: "estudio",
  licitacion: "estudio",
  borrador: "estudio",
  adjudicado: "ejecucion",
  activo: "ejecucion",
  ejecucion: "ejecucion",
  en_ejecucion: "ejecucion",
  inicio: "ejecucion",
  pausado: "pausado",
  en_pausa: "pausado",
  detenido: "pausado",
  recepcion: "recepcion",
  en_recepcion: "recepcion",
  cierre: "recepcion",
  en_cierre: "recepcion",
  finalizado: "finalizado",
  completado: "finalizado",
  terminado: "finalizado",
  cerrado: "finalizado",
  historico: "historico",
  archivado: "historico",
};

export const ETIQUETA_FASE: Record<FaseProyecto, string> = {
  estudio: "En estudio",
  ejecucion: "En ejecución",
  pausado: "Detenido",
  recepcion: "En recepción",
  finalizado: "Finalizado",
  historico: "Histórico",
  desconocida: "Sin estado",
};

function claveEstado(v: unknown): string {
  if (typeof v !== "string") return "";
  return v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

/** Fase del ciclo de vida de un documento de proyecto, sea cual sea su forma. */
export function faseDeProyecto(raw: { estado?: unknown; fase?: unknown }): FaseProyecto {
  return (
    FASE_POR_ESTADO[claveEstado(raw.estado)] ??
    FASE_POR_ESTADO[claveEstado(raw.fase)] ??
    "desconocida"
  );
}

/** Fases que cuentan como cartera contratada (obra adjudicada y aún viva). */
export function esCarteraContratada(fase: FaseProyecto): boolean {
  return fase === "ejecucion" || fase === "pausado" || fase === "recepcion";
}

export interface VistaProyecto {
  id: string;
  nombre: string;
  codigo: string;
  fase: FaseProyecto;
  etiquetaFase: string;
  cliente: string;
  direccion: string;
  comuna: string;
  region: string;
  moneda: "CLP" | "UF";
  /** Presupuesto en la moneda nativa del proyecto (`moneda`). */
  presupuesto: number;
  /** Avance guardado en el documento (0–100), o null si nadie lo ha escrito. */
  avanceDoc: number | null;
  /** YYYY-MM-DD o "" */
  fechaInicio: string;
  /** YYYY-MM-DD o "" — `fechaTermino`, `fechaEntregaEstimada` o inicio + plazoDias. */
  fechaTermino: string;
  lat: number | null;
  lng: number | null;
  /**
   * Obra de ejemplo de la organización (datos ficticios, 30-dic-2026): se
   * muestra en la lista con su rótulo, pero no entra en cartera, avance ni
   * reportes. Ver `esProyectoEjemplo`.
   */
  esEjemplo: boolean;
}

type Raw = Record<string, unknown> & { id?: string };

function texto(...cands: unknown[]): string {
  for (const c of cands) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return "";
}

function numero(...cands: unknown[]): number | null {
  for (const c of cands) {
    if (typeof c === "number" && Number.isFinite(c)) return c;
    if (typeof c === "string" && c.trim() !== "" && Number.isFinite(Number(c))) return Number(c);
  }
  return null;
}

function aISODia(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}

function sumarDias(iso: string, dias: number): string {
  const base = aFechaLocal(iso);
  if (!base) return "";
  base.setDate(base.getDate() + dias);
  return aISODia(base);
}

function fechaDia(v: unknown): string {
  if (typeof v === "string") {
    const f = aFechaLocal(v);
    return f ? aISODia(f) : "";
  }
  const f = aFechaLocal(v as never);
  return f ? aISODia(f) : "";
}

export function vistaProyecto(raw: Raw): VistaProyecto {
  const ubic = (raw.ubicacion ?? {}) as Record<string, unknown>;
  const coords = (ubic.coordenadas ?? {}) as Record<string, unknown>;
  const fase = faseDeProyecto({ estado: raw.estado, fase: raw.fase });

  const fechaInicio = fechaDia(raw.fechaInicio ?? raw.fechaEntregaTerreno);
  const plazoDias = numero(raw.plazoDias) ?? 0;
  let fechaTermino = fechaDia(raw.fechaTermino ?? raw.fechaEntregaEstimada);
  if (!fechaTermino && fechaInicio && plazoDias > 0) {
    fechaTermino = sumarDias(fechaInicio, plazoDias);
  }

  const avance = numero(raw.avance);

  return {
    id: String(raw.id ?? ""),
    nombre: texto(raw.nombre) || "Proyecto sin nombre",
    codigo: texto(raw.codigo),
    fase,
    etiquetaFase: ETIQUETA_FASE[fase],
    cliente: texto(raw.mandante, raw.cliente),
    direccion: texto(ubic.direccion, raw.direccion),
    comuna: texto(ubic.comuna, raw.comuna),
    region: texto(ubic.region, raw.region),
    moneda: raw.moneda === "UF" ? "UF" : "CLP",
    presupuesto: numero(raw.presupuestoVenta, raw.presupuestoTotal, raw.presupuesto) ?? 0,
    avanceDoc: avance === null ? null : Math.min(100, Math.max(0, avance)),
    fechaInicio,
    fechaTermino,
    lat: numero(coords.lat, raw.lat),
    lng: numero(coords.lng, raw.lng),
    esEjemplo: esProyectoEjemplo(raw),
  };
}

/** Presupuesto en pesos: convierte con el valor UF del día si el proyecto está en UF. */
export function presupuestoEnCLP(v: Pick<VistaProyecto, "moneda" | "presupuesto">, valorUF: number): number {
  if (v.moneda !== "UF") return v.presupuesto;
  return Math.round(v.presupuesto * (valorUF > 0 ? valorUF : 0));
}

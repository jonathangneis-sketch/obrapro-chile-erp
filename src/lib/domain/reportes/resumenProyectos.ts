/**
 * Proyectos para el Centro de reportes.
 *
 * Los proyectos creados desde la pantalla «Nuevo proyecto» o desde una
 * licitación guardan `presupuestoVenta`, `mandante`, `estado` en MAYÚSCULAS y
 * `moneda`; el tablero leía solo los campos antiguos (`presupuestoTotal`,
 * `cliente`, `estado` en minúscula). Resultado: obras nuevas con presupuesto
 * $0, cliente «Sin registro» y una obra en UF sumada como si fueran pesos.
 * `vistaProyecto` es el único lugar que interpreta esas formas.
 */
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import {
  esCarteraContratada,
  presupuestoEnCLP,
  vistaProyecto,
  type FaseProyecto,
} from "@/lib/domain/proyectos/vistaProyecto";

export interface ProyectoReporte {
  id: string;
  nombre: string;
  tipo: string;
  cliente: string;
  fase: FaseProyecto;
  etiquetaFase: string;
  moneda: "CLP" | "UF";
  /** Presupuesto en la moneda del proyecto. */
  presupuesto: number;
  /** 0–100; `null` si la obra no tiene avance registrado (se muestra «—», no 0 %). */
  avance: number | null;
  fechaTermino: string;
}

function numeroONull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

export function proyectosParaReporte(docs: Array<Record<string, unknown>>): ProyectoReporte[] {
  // La obra de ejemplo (datos ficticios) no se mezcla con los reportes reales.
  return docs.filter((raw) => !esProyectoEjemplo(raw)).map((raw) => {
    const v = vistaProyecto(raw);
    const avance = v.avanceDoc ?? numeroONull(raw.avanceFisico);
    return {
      id: v.id,
      nombre: v.nombre,
      tipo: typeof raw.tipo === "string" ? raw.tipo.trim() : "",
      cliente: v.cliente,
      fase: v.fase,
      etiquetaFase: v.etiquetaFase,
      moneda: v.moneda,
      presupuesto: v.presupuesto,
      avance: avance === null ? null : Math.min(100, Math.max(0, Math.round(avance))),
      fechaTermino: v.fechaTermino,
    };
  });
}

export interface ResumenCartera {
  /** Obras en ejecución. */
  activos: number;
  /** Presupuesto comprometido de la cartera contratada, en pesos. */
  presupuestoCLP: number;
  /** Obras en UF que no se pudieron convertir porque falta el valor de la UF. */
  obrasEnUFSinConvertir: number;
}

/**
 * Cartera contratada (en ejecución, detenida o en recepción). Una obra en UF se
 * convierte con el valor del día; si no hay valor no se suma como pesos: se
 * cuenta aparte para avisarlo.
 */
export function resumenCartera(proyectos: ProyectoReporte[], valorUF: number): ResumenCartera {
  let presupuestoCLP = 0;
  let sinConvertir = 0;
  for (const p of proyectos) {
    if (!esCarteraContratada(p.fase)) continue;
    if (p.moneda === "UF" && !(valorUF > 0)) {
      sinConvertir += 1;
      continue;
    }
    presupuestoCLP += presupuestoEnCLP(p, valorUF);
  }
  return {
    activos: proyectos.filter((p) => p.fase === "ejecucion").length,
    presupuestoCLP,
    obrasEnUFSinConvertir: sinConvertir,
  };
}

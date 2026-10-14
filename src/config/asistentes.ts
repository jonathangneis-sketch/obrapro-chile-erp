/**
 * ObraPro — CATÁLOGO DE ASISTENTES DE OBRA: fuente única.
 *
 * Lo leen el índice `/dashboard/proyectos/[id]/asistentes` y las pruebas.
 * Cada asistente vive en `/dashboard/proyectos/[id]/asistentes/<slug>`.
 *
 * Las descripciones son honestas: dicen qué hace el asistente con los datos que
 * ya existen en la obra, sin prometer lo que no está construido (por ejemplo,
 * audio de reuniones o lectura de PDF escaneados). Los números salen siempre
 * de cálculo en código; la IA solo redacta y clasifica, y toda cita de un
 * documento se verifica contra su texto.
 */

import {
  LibraryBig,
  NotebookPen,
  ScrollText,
  Telescope,
  FileChartLine,
  type LucideIcon,
} from "lucide-react";

export type SlugAsistente =
  | "lookahead"
  | "reuniones"
  | "reporte-semanal"
  | "revisor-contratos"
  | "expediente";

export interface AsistenteObra {
  slug: SlugAsistente;
  /** Número de orden mostrado en la tarjeta ("01"). */
  numero: string;
  nombre: string;
  /** Una línea, honesta: qué hace y con qué. */
  descripcion: string;
  icono: LucideIcon;
  /** Qué datos usa (rótulos cortos para la tarjeta). */
  datos: readonly string[];
}

export const ASISTENTES: readonly AsistenteObra[] = [
  {
    slug: "lookahead",
    numero: "01",
    nombre: "Lookahead de 4 semanas",
    descripcion:
      "Cruza cronograma, compras, RFI, cuadrillas y permisos y te dice qué actividad no puede arrancar y por qué.",
    icono: Telescope,
    datos: ["Cronograma", "Compras y OC", "RFI", "Cuadrillas", "Permisos"],
  },
  {
    slug: "reuniones",
    numero: "02",
    nombre: "Secretario de reuniones",
    descripcion: "Acta, compromisos y PPC desde la transcripción.",
    icono: NotebookPen,
    datos: ["Transcripción (texto)", "Plan semanal", "Compromisos previos"],
  },
  {
    slug: "reporte-semanal",
    numero: "03",
    nombre: "Reporte del domingo",
    descripcion: "Informe semanal con curva S, SPI y partidas atrasadas.",
    icono: FileChartLine,
    datos: ["Curva S y SPI", "Parte diario", "Plan semanal", "Incidencias"],
  },
  {
    slug: "revisor-contratos",
    numero: "04",
    nombre: "Revisor de contratos",
    descripcion: "Riesgos de bases y contratos con cláusula y página verificadas.",
    icono: ScrollText,
    datos: ["Bases y contratos (PDF o texto)", "Adendas"],
  },
  {
    slug: "expediente",
    numero: "05",
    nombre: "Cerebro del expediente",
    descripcion: "Pregunta al expediente y recibe respuestas con fuente y página.",
    icono: LibraryBig,
    datos: ["Especificaciones", "Planos", "RFI", "Normas (PDF con texto)"],
  },
] as const;

export const SLUGS_ASISTENTES: readonly SlugAsistente[] = ASISTENTES.map(
  (a) => a.slug,
);

/** Aviso fijo del índice (breve; el detalle va en cada asistente). */
export const AVISO_BORRADORES =
  "Los resultados de IA son borradores: verifica cada cita antes de usarlos o firmarlos.";

/** Destino del índice de asistentes de una obra. */
export function rutaIndiceAsistentes(proyectoId: string): string {
  return `/dashboard/proyectos/${proyectoId}/asistentes`;
}

/** Destino de un asistente de una obra. */
export function rutaAsistente(proyectoId: string, slug: SlugAsistente): string {
  return `${rutaIndiceAsistentes(proyectoId)}/${slug}`;
}

export function buscarAsistente(slug: string): AsistenteObra | undefined {
  return ASISTENTES.find((a) => a.slug === slug);
}

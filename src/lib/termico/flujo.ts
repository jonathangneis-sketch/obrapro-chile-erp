import { estadoFlujoInicial, normalizarEstadoFlujo, type DefinicionPaso, type EstadoFlujo, type Pendiente } from "@/lib/ingenieria/flujo/flujo";
import { pendientesDatosProyecto, type CampoDato } from "@/lib/ingenieria/datosProyecto";

export const PASOS_TERMICO: readonly DefinicionPaso[] = [
  { id: "tipo", titulo: "Tipo", descripcion: "Vivienda / edificación." },
  { id: "datos", titulo: "Datos", descripcion: "Zona térmica por comuna." },
  { id: "envolvente", titulo: "Envolvente", descripcion: "Elementos constructivos." },
  { id: "calculo", titulo: "Cálculo", descripcion: "U, transmitancia, condensación." },
  { id: "revision", titulo: "Revisión", descripcion: "Verificación." },
  { id: "documentos", titulo: "Documentos", descripcion: "Memoria térmica." },
];

export const DATOS_REQUERIDOS_TERMICO: readonly CampoDato[] = ["propietario", "direccion", "comuna", "superficieM2", "profesional"];

export interface EstadoFlujoTermico { flujo: EstadoFlujo; zona: string; }
export function estadoTermicoInicial(): EstadoFlujoTermico { return { flujo: estadoFlujoInicial(PASOS_TERMICO), zona: "" }; }
export function normalizarEstadoTermico(estado: unknown): EstadoFlujoTermico {
  const base = estadoTermicoInicial();
  if (!estado || typeof estado !== "object") return base;
  const e = estado as Partial<EstadoFlujoTermico>;
  return { flujo: normalizarEstadoFlujo(e.flujo, PASOS_TERMICO), zona: typeof e.zona === "string" ? e.zona : "" };
}
export function pendientesTermico(estado: EstadoFlujoTermico, datos: any): Pendiente[] {
  const p: Pendiente[] = [];
  if (!estado.zona && !(datos as any)?.comuna) p.push({ clave: "zona-term", pasoId: "datos", texto: "Verificar zona térmica por comuna" } as Pendiente);
  p.push(...pendientesDatosProyecto(datos as any, DATOS_REQUERIDOS_TERMICO));
  return p;
}

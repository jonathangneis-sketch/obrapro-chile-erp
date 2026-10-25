import { estadoFlujoInicial, normalizarEstadoFlujo, type DefinicionPaso, type EstadoFlujo, type Pendiente } from "@/lib/ingenieria/flujo/flujo";
import { pendientesDatosProyecto, type CampoDato } from "@/lib/ingenieria/datosProyecto";

export const PASOS_ESTRUCTURAL: readonly DefinicionPaso[] = [
  { id: "tipo", titulo: "Tipo", descripcion: "Edificación / ampliación." },
  { id: "terreno", titulo: "Terreno", descripcion: "Suelos, tensión admisible, zona sísmica." },
  { id: "datos", titulo: "Datos", descripcion: "Comuna, profesionales." },
  { id: "predimensionamiento", titulo: "Predimensionamiento", descripcion: "Losa, viga, pilar, zapata." },
  { id: "revision", titulo: "Revisión", descripcion: "NCh 433." },
  { id: "documentos", titulo: "Documentos", descripcion: "Memoria estructural." },
];

export const DATOS_REQUERIDOS_ESTRUCTURAL: readonly CampoDato[] = ["propietario", "direccion", "comuna", "superficieM2", "profesional"];

export interface EstadoFlujoEstructural { flujo: EstadoFlujo; zonaSismicaConfirmada: boolean; }
export function estadoEstructuralInicial(): EstadoFlujoEstructural { return { flujo: estadoFlujoInicial(PASOS_ESTRUCTURAL), zonaSismicaConfirmada: false }; }
export function normalizarEstadoEstructural(estado: unknown): EstadoFlujoEstructural {
  const base = estadoEstructuralInicial();
  if (!estado || typeof estado !== "object") return base;
  const e = estado as Partial<EstadoFlujoEstructural>;
  return { flujo: normalizarEstadoFlujo(e.flujo, PASOS_ESTRUCTURAL), zonaSismicaConfirmada: !!e.zonaSismicaConfirmada };
}
export function pendientesEstructural(estado: EstadoFlujoEstructural, datos: any): Pendiente[] {
  const p: Pendiente[] = [];
  if (!estado.zonaSismicaConfirmada) p.push({ clave: "zona-sismica", pasoId: "terreno", texto: "Confirmar zona sísmica por comuna" } as Pendiente);
  p.push(...pendientesDatosProyecto(datos as any, DATOS_REQUERIDOS_ESTRUCTURAL));
  return p;
}

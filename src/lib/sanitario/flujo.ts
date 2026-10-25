import { estadoFlujoInicial, normalizarEstadoFlujo, type DefinicionPaso, type EstadoFlujo, type Pendiente } from "@/lib/ingenieria/flujo/flujo";
import { pendientesDatosProyecto, type CampoDato } from "@/lib/ingenieria/datosProyecto";

export const PASOS_SANITARIO: readonly DefinicionPaso[] = [
  { id: "tipo", titulo: "Tipo", descripcion: "Vivienda o edificio; red pública o particular." },
  { id: "datos", titulo: "Datos", descripcion: "Propietario, predio, factibilidad." },
  { id: "artefactos", titulo: "Artefactos", descripcion: "Por recinto según RIDAa." },
  { id: "redes", titulo: "Redes", descripcion: "AP y alcantarillado." },
  { id: "calculo", titulo: "Cálculo", descripcion: "QMP, diámetros, presión." },
  { id: "revision", titulo: "Revisión", descripcion: "Verificación RIDAA." },
  { id: "documentos", titulo: "Documentos", descripcion: "Memoria." },
];

export const DATOS_REQUERIDOS_SANITARIO: readonly CampoDato[] = ["propietario", "direccion", "comuna", "superficieM2", "profesional"];

export interface EstadoFlujoSanitario { flujo: EstadoFlujo; tipo: "" | "vivienda" | "edificio"; fuente: "" | "publica" | "particular"; }
export function estadoSanitarioInicial(): EstadoFlujoSanitario { return { flujo: estadoFlujoInicial(PASOS_SANITARIO), tipo: "", fuente: "" }; }
export function normalizarEstadoSanitario(estado: unknown): EstadoFlujoSanitario {
  const base = estadoSanitarioInicial();
  if (!estado || typeof estado !== "object") return base;
  const e = estado as Partial<EstadoFlujoSanitario>;
  return { flujo: normalizarEstadoFlujo(e.flujo, PASOS_SANITARIO), tipo: e.tipo === "vivienda" || e.tipo === "edificio" ? e.tipo : "", fuente: e.fuente === "publica" || e.fuente === "particular" ? e.fuente : "" };
}
export function pendientesSanitario(estado: EstadoFlujoSanitario, datos: any): Pendiente[] {
  const p: Pendiente[] = [];
  if (!estado.tipo) p.push({ clave: "tipo-san", pasoId: "tipo", texto: "Selecciona tipo" } as Pendiente);
  if (!estado.fuente) p.push({ clave: "fuente-san", pasoId: "tipo", texto: "Selecciona fuente" } as Pendiente);
  p.push(...pendientesDatosProyecto(datos as any, DATOS_REQUERIDOS_SANITARIO));
  return p;
}

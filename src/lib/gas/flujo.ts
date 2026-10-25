import {
  estadoFlujoInicial,
  normalizarEstadoFlujo,
  type DefinicionPaso,
  type EstadoFlujo,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";
import { pendientesDatosProyecto, type CampoDato } from "@/lib/ingenieria/datosProyecto";

export const PASOS_GAS: readonly DefinicionPaso[] = [
  { id: "tipo", titulo: "Tipo", descripcion: "GN de red, GLP con cilindros o GLP con estanque." },
  { id: "datos", titulo: "Datos", descripcion: "Propietario, predio, profesional." },
  { id: "artefactos", titulo: "Artefactos", descripcion: "Potencia de placa y tipo A/B/C." },
  { id: "trazado", titulo: "Trazado", descripcion: "Tramos, isométrico." },
  { id: "calculo", titulo: "Cálculo", descripcion: "Dimensionamiento con DS 66." },
  { id: "revision", titulo: "Revisión", descripcion: "Verificación DS 66." },
  { id: "documentos", titulo: "Documentos", descripcion: "Memoria y planos." },
];

export const DATOS_REQUERIDOS_GAS: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "superficieM2",
  "profesional",
];

export type TipoGas = "gn-red" | "glp-cilindros" | "glp-estanque" | "";
export type UsoGas = "vivienda" | "local" | "";

export interface EstadoFlujoGas {
  flujo: EstadoFlujo;
  tipoGas: TipoGas;
  uso: UsoGas;
}

export function estadoGasInicial(): EstadoFlujoGas {
  return {
    flujo: estadoFlujoInicial(PASOS_GAS),
    tipoGas: "",
    uso: "",
  };
}

export function normalizarEstadoGas(estado: unknown): EstadoFlujoGas {
  const base = estadoGasInicial();
  if (!estado || typeof estado !== "object") return base;
  const e = estado as Partial<EstadoFlujoGas>;
  return {
    flujo: normalizarEstadoFlujo(e.flujo, PASOS_GAS),
    tipoGas: e.tipoGas === "gn-red" || e.tipoGas === "glp-cilindros" || e.tipoGas === "glp-estanque" ? e.tipoGas : "",
    uso: e.uso === "vivienda" || e.uso === "local" ? e.uso : "",
  };
}

export function pendientesGas(estado: EstadoFlujoGas, datos: any): Pendiente[] {
  const p: Pendiente[] = [];
  if (!estado.tipoGas) p.push({ clave: "tipo-gas", pasoId: "tipo", texto: "Selecciona tipo de gas (GN/GLP)" } as Pendiente);
  if (!estado.uso) p.push({ clave: "uso-gas", pasoId: "tipo", texto: "Selecciona uso (vivienda/local)" } as Pendiente);
  p.push(...pendientesDatosProyecto(datos as any, DATOS_REQUERIDOS_GAS));
  return p;
}

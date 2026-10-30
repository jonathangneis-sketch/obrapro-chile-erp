/**
 * Flujo guiado de Ingeniería de Gas: pasos, plantillas y pendientes.
 *
 * DS N°66/2007 SEC — Gas Natural, Gas Licuado y Gas de Ciudad.
 * Lógica pura. Los cálculos Renouard y dimensionamiento de cilindros viven
 * en MemoriaGas y DimensionamientoGLP; este archivo solo describe los pasos
 * y evalúa pendientes.
 *
 * ⚠️ DS N°66 Tabla VIII (pérdida de presión admisible por etapa) no está
 * transcrita y cotejeada en el motor actual. Todo resultado de revisión de
 * pérdida de presión queda "Verificar", nunca "Cumple".
 */

import {
  estadoFlujoInicial,
  normalizarEstadoFlujo,
  type DefinicionPaso,
  type EstadoFlujo,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";
import {
  pendientesDatosProyecto,
  type CampoDato,
  type DatosProyectoIng,
} from "@/lib/ingenieria/datosProyecto";

// ── Definición de pasos ───────────────────────────────────────────────────────

export const PASOS_GAS: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Combustible, etapa de presión y clase de instalación.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Propietario, predio, profesional y licencia SEC.",
  },
  {
    id: "red",
    titulo: "Red",
    descripcion: "Artefactos, tramos, materiales y accesorios.",
  },
  {
    id: "calculo",
    titulo: "Cálculo",
    descripcion: "Renouard, velocidad, caída de presión, regulador y GLP.",
  },
  {
    id: "revision",
    titulo: "Revisión DS66",
    descripcion: "Verificación contra DS N°66/2007 SEC.",
  },
  {
    id: "documentos",
    titulo: "Documentos",
    descripcion: "Memoria técnica, isométrico y BOM.",
  },
];

// ── Datos requeridos en el paso «Datos» ───────────────────────────────────────

export const DATOS_REQUERIDOS_GAS: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "profesional",
];

// ── Tipos de gas y etapas de presión ─────────────────────────────────────────

export type TipoGas = "GN" | "GLP" | "GC";
export type EtapaPresion = "BajaPresion" | "MediaPresion" | "AltaPresion";
export type TipoInstalacionGLP =
  | "cilindros_5kg"
  | "cilindros_11kg"
  | "cilindros_45kg"
  | "estanque_fijo";

export const ETIQUETA_GAS: Record<TipoGas, string> = {
  GN: "Gas Natural",
  GLP: "Gas Licuado de Petróleo (GLP)",
  GC: "Gas de Ciudad",
};

export const ETIQUETA_ETAPA: Record<EtapaPresion, string> = {
  BajaPresion: "Baja presión (≤ 50 mbar)",
  MediaPresion: "Media presión (50 mbar – 4 bar)",
  AltaPresion: "Alta presión (> 4 bar)",
};

// ── Plantillas de tipo ────────────────────────────────────────────────────────

export interface PlantillaGas {
  id: string;
  nombre: string;
  descripcion: string;
  tipoGas: TipoGas;
  etapa: EtapaPresion;
  tipoGLP?: TipoInstalacionGLP;
}

export const PLANTILLAS_GAS: readonly PlantillaGas[] = [
  {
    id: "gn-vivienda",
    nombre: "Gas natural — vivienda unifamiliar",
    descripcion: "Instalación interior baja presión: cocina, calefón y calefacción.",
    tipoGas: "GN",
    etapa: "BajaPresion",
  },
  {
    id: "gn-comercio",
    nombre: "Gas natural — local comercial",
    descripcion: "Instalación interior baja o media presión: cocina industrial.",
    tipoGas: "GN",
    etapa: "BajaPresion",
  },
  {
    id: "glp-cilindros-vivienda",
    nombre: "GLP en cilindros — vivienda",
    descripcion: "Batería de cilindros 11 kg para cocina y calefón.",
    tipoGas: "GLP",
    etapa: "BajaPresion",
    tipoGLP: "cilindros_11kg",
  },
  {
    id: "glp-estanque-industrial",
    nombre: "GLP en estanque fijo",
    descripcion: "Estanque estacionario para instalación industrial o comercial mayor.",
    tipoGas: "GLP",
    etapa: "MediaPresion",
    tipoGLP: "estanque_fijo",
  },
];

export function plantillaGasPorId(id: string | null | undefined): PlantillaGas | null {
  return PLANTILLAS_GAS.find((p) => p.id === id) ?? null;
}

// ── Estado del flujo de Gas ───────────────────────────────────────────────────

export interface EstadoFlujoGas {
  flujo: EstadoFlujo;
  tipoGas: TipoGas | "";
  etapaPresion: EtapaPresion | "";
  tipoGLP: TipoInstalacionGLP | "";
  /** N° de artefactos declarados en la red. */
  artefactosCount: number;
  /** N° de tramos declarados. */
  tramosCount: number;
  /** Tramos con valores propuestos (estimativos) sin confirmar. */
  propuestosCount?: number;
}

export function estadoGasInicial(): EstadoFlujoGas {
  return {
    flujo: estadoFlujoInicial(PASOS_GAS),
    tipoGas: "",
    etapaPresion: "",
    tipoGLP: "",
    artefactosCount: 0,
    tramosCount: 0,
  };
}

export function normalizarEstadoGas(raw: unknown): EstadoFlujoGas {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const tipoGas = r.tipoGas;
  const etapa = r.etapaPresion;
  const glp = r.tipoGLP;
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_GAS),
    tipoGas:
      tipoGas === "GN" || tipoGas === "GLP" || tipoGas === "GC" ? tipoGas : "",
    etapaPresion:
      etapa === "BajaPresion" || etapa === "MediaPresion" || etapa === "AltaPresion"
        ? etapa
        : "",
    tipoGLP:
      glp === "cilindros_5kg" ||
      glp === "cilindros_11kg" ||
      glp === "cilindros_45kg" ||
      glp === "estanque_fijo"
        ? glp
        : "",
    artefactosCount:
      typeof r.artefactosCount === "number" && r.artefactosCount >= 0
        ? Math.round(r.artefactosCount)
        : 0,
    tramosCount:
      typeof r.tramosCount === "number" && r.tramosCount >= 0
        ? Math.round(r.tramosCount)
        : 0,
    ...(typeof r.propuestosCount === "number" && r.propuestosCount > 0
      ? { propuestosCount: Math.round(r.propuestosCount) }
      : {}),
  };
}

// ── Pendientes del flujo de Gas ───────────────────────────────────────────────

export function pendientesGas(entrada: {
  estado: EstadoFlujoGas;
  datos: DatosProyectoIng;
}): Pendiente[] {
  const { estado, datos } = entrada;
  const pendientes: Pendiente[] = [];

  // Paso «Tipo»
  if (!estado.tipoGas) {
    pendientes.push({ texto: "Elige el tipo de gas (GN / GLP / GC)", pasoId: "tipo", tipo: "falta" });
  }
  if (!estado.etapaPresion) {
    pendientes.push({ texto: "Elige la etapa de presión", pasoId: "tipo", tipo: "falta" });
  }
  if (estado.tipoGas === "GLP" && !estado.tipoGLP) {
    pendientes.push({ texto: "Elige el tipo de instalación GLP (cilindros / estanque)", pasoId: "tipo", tipo: "falta" });
  }

  // Paso «Datos»
  pendientes.push(...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_GAS, "datos"));

  // Paso «Red»
  if (estado.artefactosCount === 0) {
    pendientes.push({ texto: "Agrega al menos un artefacto a la red", pasoId: "red", tipo: "falta" });
  }
  if (estado.tramosCount === 0) {
    pendientes.push({ texto: "Agrega al menos un tramo a la red", pasoId: "red", tipo: "falta" });
  }
  if ((estado.propuestosCount ?? 0) > 0) {
    pendientes.push({
      texto: `${estado.propuestosCount} tramo(s) con valores propuestos (estimativos): confirma o corrige largo y diámetro`,
      pasoId: "red",
      tipo: "falta",
    });
  }

  return pendientes;
}

/**
 * Flujo guiado de Mecánica de Suelos: pasos, plantillas y pendientes.
 *
 * Lógica pura. La tensión admisible NO se calcula ni se propone: se transcribe
 * del informe geotécnico firmado (`resolverTensionAdmisibleInforme`). Por eso
 * este flujo no tiene «arranque automático» de cifras: solo ordena qué falta.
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

export const PASOS_SUELOS: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Para qué se necesita el estudio de suelos.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Propietario, predio y profesional responsable.",
  },
  {
    id: "informe",
    titulo: "Informe geotécnico",
    descripcion: "Tensión admisible trazable, SPT y asentamiento.",
  },
  {
    id: "ensayo",
    titulo: "Ensayo",
    descripcion: "Esponjamiento y compactación (NCh 1532).",
    opcional: true,
  },
  {
    id: "revision",
    titulo: "Revisión",
    descripcion: "Qué sigue por verificar antes de usar los valores.",
  },
];

export const DATOS_REQUERIDOS_SUELOS: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "profesional",
];

export interface PlantillaSuelos {
  id: string;
  nombre: string;
  descripcion: string;
  /** Exige el informe geotécnico con tensión admisible trazable. */
  requiereInforme: boolean;
  /** Exige el factor de esponjamiento confirmado. */
  requiereEnsayo: boolean;
}

export const PLANTILLAS_SUELOS: readonly PlantillaSuelos[] = [
  {
    id: "fundaciones",
    nombre: "Fundaciones superficiales",
    descripcion:
      "Zapatas y cimientos: necesita la tensión admisible del informe geotécnico firmado.",
    requiereInforme: true,
    requiereEnsayo: false,
  },
  {
    id: "movimiento-tierras",
    nombre: "Movimiento de tierras",
    descripcion:
      "Excavación y transporte: necesita el factor de esponjamiento para los APU.",
    requiereInforme: false,
    requiereEnsayo: true,
  },
  {
    id: "completo",
    nombre: "Fundaciones y movimiento de tierras",
    descripcion: "Obra que necesita ambos: informe geotécnico y esponjamiento.",
    requiereInforme: true,
    requiereEnsayo: true,
  },
];

export function plantillaSuelosPorId(
  id: string | null | undefined,
): PlantillaSuelos | null {
  return PLANTILLAS_SUELOS.find((p) => p.id === id) ?? null;
}

export interface EstadoFlujoSuelos {
  flujo: EstadoFlujo;
  /** El informe tiene σ admisible con referencia, fecha y profesional. */
  informeCompleto: boolean;
  /** El profesional copió/aplicó el factor de esponjamiento del ensayo. */
  ensayoConfirmado: boolean;
  /** El profesional reconoció los límites del apartado de revisión. */
  revisado: boolean;
}

export function estadoSuelosInicial(): EstadoFlujoSuelos {
  return {
    flujo: estadoFlujoInicial(PASOS_SUELOS),
    informeCompleto: false,
    ensayoConfirmado: false,
    revisado: false,
  };
}

export function normalizarEstadoSuelos(raw: unknown): EstadoFlujoSuelos {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_SUELOS),
    informeCompleto: r.informeCompleto === true,
    ensayoConfirmado: r.ensayoConfirmado === true,
    revisado: r.revisado === true,
  };
}

export function pendientesSuelos(entrada: {
  estado: EstadoFlujoSuelos;
  datos: DatosProyectoIng;
}): Pendiente[] {
  const { estado, datos } = entrada;
  const plantilla = plantillaSuelosPorId(estado.flujo.plantilla);
  const p: Pendiente[] = [];

  if (!plantilla) {
    p.push({
      texto: "Elige para qué se necesita el estudio de suelos",
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  p.push(...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_SUELOS, "datos"));

  if (plantilla?.requiereInforme && !estado.informeCompleto) {
    p.push({
      texto:
        "Transcribe la tensión admisible del informe geotécnico con referencia, fecha y profesional",
      pasoId: "informe",
      tipo: "falta",
    });
  }
  if (plantilla?.requiereEnsayo && !estado.ensayoConfirmado) {
    p.push({
      texto: "Confirma el factor de esponjamiento del ensayo",
      pasoId: "ensayo",
      tipo: "falta",
    });
  }
  if (plantilla && !estado.revisado) {
    p.push({
      texto: "Revisa los límites de los valores de suelos",
      pasoId: "revision",
      tipo: "falta",
    });
  }
  return p;
}

/** Límites que la revisión siempre deja a cargo del profesional (nunca «cumple»). */
export const VERIFICACIONES_SUELOS: readonly string[] = [
  "La tensión admisible proviene del informe geotécnico firmado; no se infiere desde el N-SPT.",
  "SPT corregido y asentamiento (Schmertmann) son referencias de cálculo con datos declarados, no determinan cumplimiento.",
  "El factor de esponjamiento y la humedad/densidad de compactación deben venir de ensayos de laboratorio del proyecto.",
  "El estudio de mecánica de suelos y el proyecto de fundaciones los revisa y firma el profesional competente.",
];

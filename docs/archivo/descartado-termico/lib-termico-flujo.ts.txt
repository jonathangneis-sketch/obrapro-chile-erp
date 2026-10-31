/**
 * Flujo guiado de Ingeniería Térmica: pasos, plantillas y pendientes.
 *
 * NCh 853 / OGUC Art. 4.1.10 / DS N°15/2024.
 * Secuencia técnica:
 * Tipo → Datos → Envolvente → Cálculo → Revisión → Documentos.
 *
 * Honestidad normativa: El cotejo de transmitancia contra DS N°15/2024 queda
 * rotulado "Verificar", no "Cumple", porque las tablas oficiales están pendientes
 * de transcripción definitiva en el motor.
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
import type { ZonaTermicaLetra } from "@/lib/domain/thermal/types";

// ── Definición de pasos ───────────────────────────────────────────────────────

export const PASOS_TERMICO: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Uso del edificio, exigencia PDA y zonificación térmica.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Comuna, zona térmica, superficie y antecedentes.",
  },
  {
    id: "envolvente",
    titulo: "Envolvente",
    descripcion: "Muros, techumbres, pisos ventilados y ventanas.",
  },
  {
    id: "calculo",
    titulo: "Cálculo",
    descripcion: "Transmitancia térmica U (W/m²K), CEV y condensación.",
  },
  {
    id: "revision",
    titulo: "Revisión",
    descripcion: "Verificación de exigencias OGUC Art. 4.1.10 / PDA.",
  },
  {
    id: "documentos",
    titulo: "Documentos",
    descripcion: "Memoria técnica de aislamiento térmico oficial.",
  },
];

export const DATOS_REQUERIDOS_TERMICO: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "profesional",
  "superficieM2",
];

// ── Plantillas de tipo térmico ────────────────────────────────────────────────

export interface PlantillaTermico {
  id: string;
  nombre: string;
  descripcion: string;
  zonaTermica: ZonaTermicaLetra;
  isPDA: boolean;
  uso: string;
}

export const PLANTILLAS_TERMICO: readonly PlantillaTermico[] = [
  {
    id: "vivienda-zona-central",
    nombre: "Vivienda — Zona Central (Zona 3)",
    descripcion: "Santiago / Valparaíso / O'Higgins. OGUC Art. 4.1.10 estándar.",
    zonaTermica: "3",
    isPDA: false,
    uso: "Habitacional",
  },
  {
    id: "vivienda-pda-sur",
    nombre: "Vivienda con PDA — Zona Sur (Zona 5)",
    descripcion: "Temuco / Valdivia / Osorno. Plan de Descontaminación Atmosférica.",
    zonaTermica: "5",
    isPDA: true,
    uso: "Habitacional",
  },
  {
    id: "edificio-costa-norte",
    nombre: "Edificio Habitacional — Costa Norte (Zona 1)",
    descripcion: "Arica / Iquique / Antofagasta. Clima marítimo desértico.",
    zonaTermica: "1",
    isPDA: false,
    uso: "Habitacional",
  },
  {
    id: "vivienda-extremo-sur",
    nombre: "Vivienda — Extremo Sur / Magallanes (Zona 7)",
    descripcion: "Punta Arenas / Coyhaique. Máxima aislación térmica requerida.",
    zonaTermica: "7",
    isPDA: false,
    uso: "Habitacional",
  },
];

export function plantillaTermicoPorId(
  id: string | null | undefined,
): PlantillaTermico | null {
  return PLANTILLAS_TERMICO.find((p) => p.id === id) ?? null;
}

// ── Estado del flujo ──────────────────────────────────────────────────────────

export interface EstadoFlujoTermico {
  flujo: EstadoFlujo;
  uso: string;
  zonaTermica: ZonaTermicaLetra | "";
  isPDA: boolean;
  elementosCount: number;
}

export function estadoTermicoInicial(): EstadoFlujoTermico {
  return {
    flujo: estadoFlujoInicial(PASOS_TERMICO),
    uso: "",
    zonaTermica: "",
    isPDA: false,
    elementosCount: 0,
  };
}

export function normalizarEstadoTermico(raw: unknown): EstadoFlujoTermico {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const z = String(r.zonaTermica || "");
  const zonasValidas = new Set(["1", "2", "3", "4", "5", "6", "7", "A", "B", "C", "D", "E", "F", "G", "H", "I"]);
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_TERMICO),
    uso: typeof r.uso === "string" ? r.uso.trim() : "",
    zonaTermica: zonasValidas.has(z) ? (z as ZonaTermicaLetra) : "",
    isPDA: r.isPDA === true,
    elementosCount:
      typeof r.elementosCount === "number" && r.elementosCount >= 0
        ? Math.round(r.elementosCount)
        : 0,
  };
}

// ── Pendientes ────────────────────────────────────────────────────────────────

export function pendientesTermico(entrada: {
  estado: EstadoFlujoTermico;
  datos: DatosProyectoIng;
}): Pendiente[] {
  const { estado, datos } = entrada;
  const pendientes: Pendiente[] = [];

  // Paso «Tipo»
  if (!estado.zonaTermica) {
    pendientes.push({
      texto: "Elige la zona térmica (1 a 7 según NCh 1079 / OGUC)",
      pasoId: "tipo",
      tipo: "falta",
    });
  }
  if (!estado.uso) {
    pendientes.push({
      texto: "Indica el destino o uso de la edificación",
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  // Paso «Datos»
  pendientes.push(
    ...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_TERMICO, "datos"),
  );

  // Paso «Envolvente»
  if (estado.elementosCount === 0) {
    pendientes.push({
      texto: "Declara al menos un elemento de la envolvente (muros, techumbres o ventanas)",
      pasoId: "envolvente",
      tipo: "falta",
    });
  }

  return pendientes;
}

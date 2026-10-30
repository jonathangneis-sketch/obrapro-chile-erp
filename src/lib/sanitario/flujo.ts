/**
 * Flujo guiado de Ingeniería Sanitaria: pasos, plantillas y pendientes.
 *
 * RIDAA DS MOP N°50 / NCh 2485 / NCh 2702.
 * Secuencia técnica:
 * Tipo → Datos → Agua → Alcantarillado → Cálculo → Revisión RIDAA → Documentos.
 *
 * Regla de oro: No mezclar QI (gasto instalado agua potable L/min) con UEH
 * (unidades de equivalencia hidráulica alcantarillado). Son criterios normativos distintos.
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
import type { ClaseRIDAA } from "@/lib/sanitario/ridaa";

// ── Definición de pasos ───────────────────────────────────────────────────────

export const PASOS_SANITARIO: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Clase RIDAA, abastecimiento matriz/mecánico y uso.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Ubicación, propietario, profesional y dotación.",
  },
  {
    id: "agua",
    titulo: "Agua Potable",
    descripcion: "Artefactos AP, gasto instalado QI, QMP y medidor.",
  },
  {
    id: "alcantarillado",
    titulo: "Alcantarillado",
    descripcion: "Tramos, cámaras de inspección, pendientes y UEH.",
  },
  {
    id: "calculo",
    titulo: "Cálculo",
    descripcion: "Presiones residuales AP, cotas y pendientes AS.",
  },
  {
    id: "revision",
    titulo: "Revisión RIDAA",
    descripcion: "Verificación de artículos del RIDAA DS MOP N°50.",
  },
  {
    id: "documentos",
    titulo: "Documentos",
    descripcion: "Memoria técnica sanitaria y planilla de cálculo.",
  },
];

export const DATOS_REQUERIDOS_SANITARIO: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "profesional",
];

// ── Plantillas de tipo sanitario ──────────────────────────────────────────────

export interface PlantillaSanitario {
  id: string;
  nombre: string;
  descripcion: string;
  claseRIDAA: ClaseRIDAA;
  abastecimiento: "MATRIZ" | "MECANICO";
  hospitalario: boolean;
  dotacionDefecto: number;
  personasDefecto: number;
}

export const PLANTILLAS_SANITARIO: readonly PlantillaSanitario[] = [
  {
    id: "vivienda-unifamiliar",
    nombre: "Vivienda unifamiliar (Clase 1)",
    descripcion: "Abastecimiento directo desde matriz, 1 a 2 pisos, 150 L/hab/día.",
    claseRIDAA: 1,
    abastecimiento: "MATRIZ",
    hospitalario: false,
    dotacionDefecto: 150,
    personasDefecto: 4,
  },
  {
    id: "edificio-habitacional",
    nombre: "Edificio habitacional (Clase 2)",
    descripcion: "Más de 2 pisos, sistema mecánico con estanque y bombas hidroneumáticas.",
    claseRIDAA: 2,
    abastecimiento: "MECANICO",
    hospitalario: false,
    dotacionDefecto: 200,
    personasDefecto: 40,
  },
  {
    id: "local-comercial",
    nombre: "Local comercial / Oficinas (Clase 3)",
    descripcion: "Uso no habitacional, dotación por jornada laboral.",
    claseRIDAA: 3,
    abastecimiento: "MATRIZ",
    hospitalario: false,
    dotacionDefecto: 50,
    personasDefecto: 10,
  },
  {
    id: "recinto-salud",
    nombre: "Recinto hospitalario / Salud",
    descripcion: "Dotación especial hospitalaria, doble alimentación y estanque de reserva.",
    claseRIDAA: 2,
    abastecimiento: "MECANICO",
    hospitalario: true,
    dotacionDefecto: 450,
    personasDefecto: 25,
  },
];

export function plantillaSanitarioPorId(
  id: string | null | undefined,
): PlantillaSanitario | null {
  return PLANTILLAS_SANITARIO.find((p) => p.id === id) ?? null;
}

// ── Estado del flujo ──────────────────────────────────────────────────────────

export interface EstadoFlujoSanitario {
  flujo: EstadoFlujo;
  claseRIDAA: ClaseRIDAA | null;
  abastecimiento: "MATRIZ" | "MECANICO" | "";
  hospitalario: boolean;
  personas: number;
  dotacion: number;
  artefactosAguaCount: number;
  tramosAlcantarilladoCount: number;
  /** Tramos de agua con valores propuestos (estimativos) sin confirmar. */
  propuestosCount?: number;
}

export function estadoSanitarioInicial(): EstadoFlujoSanitario {
  return {
    flujo: estadoFlujoInicial(PASOS_SANITARIO),
    claseRIDAA: null,
    abastecimiento: "",
    hospitalario: false,
    personas: 0,
    dotacion: 0,
    artefactosAguaCount: 0,
    tramosAlcantarilladoCount: 0,
  };
}

export function normalizarEstadoSanitario(raw: unknown): EstadoFlujoSanitario {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const clase = r.claseRIDAA;
  const abast = r.abastecimiento;
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_SANITARIO),
    claseRIDAA:
      clase === 1 || clase === 2 || clase === 3
        ? clase
        : null,
    abastecimiento:
      abast === "MATRIZ" || abast === "MECANICO" ? abast : "",
    hospitalario: r.hospitalario === true,
    personas:
      typeof r.personas === "number" && r.personas >= 0
        ? Math.round(r.personas)
        : 0,
    dotacion:
      typeof r.dotacion === "number" && r.dotacion >= 0
        ? Math.round(r.dotacion)
        : 0,
    artefactosAguaCount:
      typeof r.artefactosAguaCount === "number" && r.artefactosAguaCount >= 0
        ? Math.round(r.artefactosAguaCount)
        : 0,
    tramosAlcantarilladoCount:
      typeof r.tramosAlcantarilladoCount === "number" &&
      r.tramosAlcantarilladoCount >= 0
        ? Math.round(r.tramosAlcantarilladoCount)
        : 0,
    ...(typeof r.propuestosCount === "number" && r.propuestosCount > 0
      ? { propuestosCount: Math.round(r.propuestosCount) }
      : {}),
  };
}

// ── Pendientes ────────────────────────────────────────────────────────────────

export function pendientesSanitario(entrada: {
  estado: EstadoFlujoSanitario;
  datos: DatosProyectoIng;
}): Pendiente[] {
  const { estado, datos } = entrada;
  const pendientes: Pendiente[] = [];

  // Paso «Tipo»
  if (!estado.claseRIDAA) {
    pendientes.push({
      texto: "Elige la clase de edificación RIDAA (1 a 4)",
      pasoId: "tipo",
      tipo: "falta",
    });
  }
  if (!estado.abastecimiento) {
    pendientes.push({
      texto: "Elige el tipo de abastecimiento (Matriz / Mecánico)",
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  // Paso «Datos»
  pendientes.push(
    ...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_SANITARIO, "datos"),
  );
  if (estado.personas <= 0) {
    pendientes.push({
      texto: "Indica la población de diseño (N° personas)",
      pasoId: "datos",
      tipo: "falta",
    });
  }
  if (estado.dotacion <= 0) {
    pendientes.push({
      texto: "Indica la dotación diaria de consumo (L/hab/día)",
      pasoId: "datos",
      tipo: "falta",
    });
  }

  // Paso «Agua Potable»
  if (estado.artefactosAguaCount === 0) {
    pendientes.push({
      texto: "Agrega al menos un artefacto a la red de agua potable",
      pasoId: "agua",
      tipo: "falta",
    });
  }

  if ((estado.propuestosCount ?? 0) > 0) {
    pendientes.push({
      texto: `${estado.propuestosCount} tramo(s) de agua con valores propuestos (estimativos): confirma o corrige el largo`,
      pasoId: "agua",
      tipo: "falta",
    });
  }

  // Paso «Alcantarillado»
  if (estado.tramosAlcantarilladoCount === 0) {
    pendientes.push({
      texto: "Agrega al menos un tramo a la red de alcantarillado",
      pasoId: "alcantarillado",
      tipo: "falta",
    });
  }

  return pendientes;
}

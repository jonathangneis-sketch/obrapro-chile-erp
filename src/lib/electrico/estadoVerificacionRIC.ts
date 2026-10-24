/**
 * Estado de la pestaña de verificación RIC — Parte A y D.
 *
 * Vive en `lib` (y no en el componente) porque lo usan DOS consumidores:
 * la pantalla, que lo guarda y lo muestra, y el generador de la memoria
 * eléctrica, que lo lee para volcar los hallazgos en el PDF que se firma.
 *
 * Un estado guardado puede venir con la FORMA ANTERIOR (el `ProyectoRIC` suelto,
 * sin envoltorio) o con campos que la normativa actual ya no pide: en ambos
 * casos se normaliza en vez de romper la pantalla.
 */
import type { ProyectoRIC } from "@/lib/electrico/pliegos/verificador";

/**
 * Estado de partida de la pestaña: un proyecto de referencia que el
 * proyectista va adjusting. Vive acá (y no en el componente) porque lo usan
 * la pantalla y el generador de la memoria.
 */
export const INICIAL: ProyectoRIC = {
  tipo: "VIVIENDA",
  nuevo: true,
  superficieM2: 80,
  potenciaInstaladaKw: 6,
  empalmeMT: false,
  esquemaTierra: "TN-S",
  empalmeAmp: 32,
  alimentadorSeccionMm2: 6,
  caidaAlimentadorPct: 1,
  caidaDerivacionPct: 2,
  circuitos: [
    {
      id: "C1",
      tipo: "ILUMINACION",
      inA: 10,
      seccionMm2: 1.5,
      diferencial30mA: true,
    },
    {
      id: "C2",
      tipo: "ENCHUFES",
      inA: 16,
      seccionMm2: 2.5,
      diferencial30mA: true,
    },
    {
      id: "C3",
      tipo: "COCINA_LAVADERO",
      inA: 16,
      seccionMm2: 2.5,
      diferencial30mA: true,
    },
  ],
  tablero: {
    omnipolarGeneral: true,
    lucesPilotoPorFase: false,
    instrumentosVyI: false,
    reservaPct: 25,
    gradoIP: 20,
    ubicacion: "INTERIOR",
  },
  memoria: {},
};

export interface VerificacionRICEstado {
  /** Declaraciones del proyectista y datos del proyecto. */
  proyecto: ProyectoRIC;
  /** Filtro de la tabla: mostrar solo las exigencias que no se cumplen. */
  soloIncumplen: boolean;
  /**
   * `true` cuando el estado ya se sembró con los datos reales del proyecto (o
   * el usuario lo editó). Un estado sin esta marca y sin editar aún muestra el
   * proyecto de referencia.
   */
  sembrado?: boolean;
}

/** Estado de partida de la pestaña. */
export function construirEstadoInicial(): VerificacionRICEstado {
  return { proyecto: INICIAL, soloIncumplen: false };
}

/**
 * Normaliza un estado guardado: completa lo que falte con el valor inicial y
 * reconoce la forma anterior.
 */
export function normalizarEstado(bruto: unknown): VerificacionRICEstado {
  const base = construirEstadoInicial();
  if (!bruto || typeof bruto !== "object") return base;
  const dato = bruto as Partial<VerificacionRICEstado> & {
    proyecto?: Partial<ProyectoRIC>;
  };
  // Forma nueva: { proyecto, soloIncumplen }.
  // Forma anterior: el ProyectoRIC se guardaba suelto, sin envoltorio. Se
  // reconoce por NO traer la clave `proyecto` y traer alguna del proyecto.
  const esFormaAnterior =
    dato.proyecto === undefined &&
    (dato as Partial<ProyectoRIC>).tipo !== undefined;
  const proyecto = esFormaAnterior
    ? (bruto as Partial<ProyectoRIC>)
    : (dato.proyecto ?? {});
  return {
    proyecto: { ...base.proyecto, ...proyecto },
    soloIncumplen:
      typeof dato.soloIncumplen === "boolean" ? dato.soloIncumplen : false,
    sembrado: dato.sembrado === true,
  };
}

/** ¿El proyecto sigue siendo el de referencia, sin que nadie lo haya tocado? */
export function esProyectoDeReferencia(proyecto: ProyectoRIC): boolean {
  return igualProfundo(proyecto, INICIAL);
}

/** Igualdad estructural que ignora el orden de las claves (Firestore las reordena). */
function igualProfundo(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  )
    return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object).filter(
    (k) => (a as Record<string, unknown>)[k] !== undefined,
  );
  const kb = Object.keys(b as object).filter(
    (k) => (b as Record<string, unknown>)[k] !== undefined,
  );
  if (ka.length !== kb.length) return false;
  return ka.every((k) =>
    igualProfundo(
      (a as Record<string, unknown>)[k],
      (b as Record<string, unknown>)[k],
    ),
  );
}

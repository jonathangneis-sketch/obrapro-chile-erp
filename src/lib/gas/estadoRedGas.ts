/**
 * Lectura del estado guardado de la red de gas (`herramientas/gas-proyecto`).
 *
 * Una sola fuente para MemoriaGas (que edita la red) y para el paso
 * «Cálculo» del flujo (que sólo la muestra): normaliza el formato actual
 * `{ tramos[] }` y el legado `{ segments[] }`, y calcula la red con el
 * mismo motor (`auditGasNetwork`). Sin I/O.
 */

import type { GasFittings, GasType } from "@/lib/engines/gas";
import type {
  GasNetworkResult,
  GasTramoDomainInput,
  MetodoFittings,
} from "@/lib/domain/gas/types";
import { auditGasNetwork, getTempDiseno } from "@/lib/domain/gas/validators";

export interface RedGasGuardada {
  tramos: GasTramoDomainInput[];
  gasType: GasType;
  comuna: string;
  metodoFittings: MetodoFittings;
}

const FITTINGS_VACIOS: GasFittings = {
  codos90: 0,
  codos45: 0,
  teesFlujoDirecto: 0,
  teesFlujoDerivado: 0,
  llavesPaso: 0,
};

const esGas = (v: unknown): v is GasType =>
  v === "GLP" || v === "GN" || v === "GC";
const esMetodo = (v: unknown): v is MetodoFittings =>
  v === "TABLA_IX" || v === "FACTOR_20PCT" || v === "LONGITUD_REAL";

/** Red guardada normalizada, o `null` si no hay tramos guardados. */
export function leerRedGasGuardada(raw: unknown): RedGasGuardada | null {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const gasType = esGas(r.gasType) ? r.gasType : "GLP";

  if (Array.isArray(r.tramos) && r.tramos.length > 0) {
    return {
      tramos: (r.tramos as unknown[]).filter(
        (t): t is GasTramoDomainInput => typeof t === "object" && t !== null,
      ),
      gasType,
      comuna: typeof r.comuna === "string" && r.comuna ? r.comuna : "Santiago",
      metodoFittings: esMetodo(r.metodoFittings)
        ? r.metodoFittings
        : "TABLA_IX",
    };
  }

  // Formato legado: { segments: GasSection[] }
  if (Array.isArray(r.segments) && r.segments.length > 0) {
    const segs = r.segments as Record<string, unknown>[];
    return {
      tramos: segs.map((s, i) => ({
        id: String(s.id || `t${i + 1}`),
        nombre: String(s.name || s.nombre || `Tramo ${i + 1}`),
        longitudFisicaM: Number(
          s.lengthPhysicalMeters ?? s.longitudFisicaM ?? 5,
        ),
        diametroInteriorMm: Number(
          s.diameterMm ?? s.diametroInteriorMm ?? 13.84,
        ),
        caudalM3h: Number(s.flowRateM3h ?? s.caudalM3h ?? 0.39),
        longitudEquivalenteRealM:
          typeof s.longitudEquivalenteRealM === "number"
            ? s.longitudEquivalenteRealM
            : undefined,
        material: "Cobre Tipo L" as const,
        artefacto: String(s.artefacto || ""),
        fittings: (s.fittings as GasFittings) || { ...FITTINGS_VACIOS },
      })),
      gasType,
      comuna: "Santiago",
      metodoFittings: "TABLA_IX",
    };
  }
  return null;
}

/** Calcula la red guardada con el motor Renouard por recorrido; `null` sin tramos. */
export function calcularRedGasGuardada(raw: unknown): GasNetworkResult | null {
  const red = leerRedGasGuardada(raw);
  if (!red) return null;
  return auditGasNetwork(
    red.tramos,
    red.gasType,
    getTempDiseno(red.comuna),
    red.metodoFittings,
    [],
  );
}

export interface DatosRevisionGas {
  tramos: GasTramoDomainInput[];
  /** Gas de la red guardada; `null` si no hay red (la pantalla usa el del flujo). */
  gasType: GasType | null;
  potenciaTotalKw: number;
  /** Velocidad máxima entre tramos, m/s (0 sin red). */
  maxVelocidadMs: number;
  hayRed: boolean;
}

/**
 * Datos de la Revisión DS 66 desde la red guardada. `derivar` entrega los
 * artefactos con su potencia (misma función que usa MemoriaGas al editar).
 */
export function datosRevisionGas(
  raw: unknown,
  derivar: (
    tramos: GasTramoDomainInput[],
    gasType: GasType,
  ) => { potenciaKw: number }[],
): DatosRevisionGas {
  const red = leerRedGasGuardada(raw);
  if (!red) {
    return { tramos: [], gasType: null, potenciaTotalKw: 0, maxVelocidadMs: 0, hayRed: false };
  }
  const calculo = calcularRedGasGuardada(raw);
  return {
    tramos: red.tramos,
    gasType: red.gasType,
    potenciaTotalKw: derivar(red.tramos, red.gasType).reduce(
      (s, a) => s + a.potenciaKw,
      0,
    ),
    maxVelocidadMs: calculo
      ? Math.max(0, ...calculo.tramoResults.map((r) => r.velocidadMs))
      : 0,
    hayRed: true,
  };
}

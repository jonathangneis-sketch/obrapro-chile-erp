/**
 * RIC N°04 / N°03 / N°06 — selección de conductores y canalizaciones.
 */

import {
  CAPACIDAD_70C,
  CAPACIDAD_90C,
  type FamiliaAislacion,
  type MetodoInstalacionRIC,
} from "./tablaCapacidad";
import { factorAgrupamiento, factorTemperatura } from "./factores";

export type UsoConductor =
  | "ILUMINACION"
  | "ENCHUFES"
  | "MIXTO"
  | "FUERZA"
  | "SUBALIMENTADOR"
  | "ALIMENTADOR";

/** RIC N°04, 5.4 — sección mínima por uso (mm²). */
export const SECCION_MINIMA_MM2: Record<UsoConductor, number> = {
  ILUMINACION: 1.5,
  ENCHUFES: 2.5,
  MIXTO: 2.5,
  FUERZA: 2.5,
  SUBALIMENTADOR: 2.5,
  ALIMENTADOR: 4.0,
};

/** Secciones métricas de la Tabla 4.4, de menor a mayor. */
export const SECCIONES_NORMALIZADAS_MM2: number[] = CAPACIDAD_90C.map(
  (f) => f.seccionMm2,
);

/** Capacidad tabulada It (A) o null si el método no está tabulado. */
export function capacidadTabulada(
  seccionMm2: number,
  familia: FamiliaAislacion,
  metodo: MetodoInstalacionRIC,
): number | null {
  if (familia === "70C") {
    const f = CAPACIDAD_70C.find((x) => x.seccionMm2 === seccionMm2);
    if (!f) return null;
    if (metodo === "A1" || metodo === "B1" || metodo === "E") return f[metodo];
    return null; // 70 °C solo tabula A1, B1 y E
  }
  const f = CAPACIDAD_90C.find((x) => x.seccionMm2 === seccionMm2);
  return f ? f[metodo] : null;
}

export interface CondicionesInstalacion {
  familia: FamiliaAislacion;
  metodo: MetodoInstalacionRIC;
  temperaturaC: number;
  /** Conductores con carga en el mismo ducto/cable (sin neutro trifásico ni tierra). */
  conductoresActivos: number;
}

/** Ic = It × fn × ft (RIC N°04, 6.2.6). */
export function capacidadCorregida(
  seccionMm2: number,
  c: CondicionesInstalacion,
): number | null {
  const it = capacidadTabulada(seccionMm2, c.familia, c.metodo);
  if (it === null) return null;
  return (
    it *
    factorAgrupamiento(c.conductoresActivos) *
    factorTemperatura(c.familia, c.metodo, c.temperaturaC)
  );
}

export interface SeleccionSeccion {
  seccionMm2: number;
  capacidadCorregidaA: number;
  limitadaPor: "ampacidad" | "minimo_normativo" | "caida_tension";
  caidaTensionPct: number | null;
  cumple: boolean;
  advertencias: string[];
}

export interface EntradaSeleccion extends CondicionesInstalacion {
  /** Corriente de diseño Ib (A). */
  corrienteA: number;
  uso: UsoConductor;
  /** Para caída de tensión: longitud simple (m), tensión nominal y fases. */
  longitudM?: number;
  tensionV?: number;
  fases?: 1 | 3;
  /** Límite de caída de tensión (%). Por defecto 3 % (RIC N°03, 5.1.3). */
  limiteCaidaPct?: number;
  /** Resistividad del cobre (Ω·mm²/m). Por defecto 0,0225 (70 °C de servicio). */
  rhoOhmMm2PorM?: number;
}

/**
 * Menor sección normalizada que cumple simultáneamente:
 *  - sección mínima del uso (RIC N°04, 5.4),
 *  - capacidad corregida ≥ corriente de diseño (Tabla 4.4 × fn × ft),
 *  - caída de tensión ≤ límite, si se entregan longitud/tensión.
 */
export function seleccionarSeccion(e: EntradaSeleccion): SeleccionSeccion {
  const advertencias: string[] = [];
  const minimo = SECCION_MINIMA_MM2[e.uso];
  const limite = e.limiteCaidaPct ?? 3;
  const rho = e.rhoOhmMm2PorM ?? 0.0225;
  let limitadaPor: SeleccionSeccion["limitadaPor"] = "minimo_normativo";
  let elegida: number | null = null;
  let iz = 0;
  let dv: number | null = null;

  if (e.temperaturaC > 60) {
    advertencias.push(
      "Temperatura ambiente sobre 60 °C: fuera de la Tabla 4.7; se requiere estudio específico.",
    );
  }

  for (const s of SECCIONES_NORMALIZADAS_MM2) {
    if (s < minimo) continue;
    const ic = capacidadCorregida(s, e);
    if (ic === null) continue;
    let dvS: number | null = null;
    if (e.longitudM && e.tensionV) {
      const k = (e.fases ?? 1) === 3 ? Math.sqrt(3) : 2;
      dvS = ((k * rho * e.longitudM * e.corrienteA) / s / e.tensionV) * 100;
    }
    const okAmp = ic >= e.corrienteA;
    const okDv = dvS === null || dvS <= limite;
    if (okAmp && okDv) {
      elegida = s;
      iz = ic;
      dv = dvS;
      // ¿qué fijó la sección?
      const sPrev = SECCIONES_NORMALIZADAS_MM2[SECCIONES_NORMALIZADAS_MM2.indexOf(s) - 1];
      if (sPrev !== undefined && sPrev >= minimo) {
        const icPrev = capacidadCorregida(sPrev, e);
        limitadaPor =
          icPrev !== null && icPrev < e.corrienteA ? "ampacidad" : "caida_tension";
      } else {
        limitadaPor = "minimo_normativo";
      }
      break;
    }
  }

  if (elegida === null) {
    const mayor = SECCIONES_NORMALIZADAS_MM2[SECCIONES_NORMALIZADAS_MM2.length - 1];
    advertencias.push(
      `Ninguna sección única hasta ${mayor} mm² cumple: usar conductores en paralelo (RIC N°04, 5.28.6 y Anexo 3.1 de RIC N°03).`,
    );
    return {
      seccionMm2: mayor,
      capacidadCorregidaA: capacidadCorregida(mayor, e) ?? 0,
      limitadaPor: "ampacidad",
      caidaTensionPct: null,
      cumple: false,
      advertencias,
    };
  }
  return {
    seccionMm2: elegida,
    capacidadCorregidaA: iz,
    limitadaPor,
    caidaTensionPct: dv,
    cumple: true,
    advertencias,
  };
}

/**
 * Conductor de puesta a tierra de protección (RIC N°06, Anexo 6.7; solo Cu):
 *   S ≤ 25 → S · 25 < S ≤ 50 → 25 · S > 50 → S/2.
 * Mínimo absoluto 4 mm² cuando une el electrodo con el tablero (RIC N°06, 7.11 b).
 */
export function seccionPEProteccion(seccionFaseMm2: number): number {
  if (seccionFaseMm2 <= 25) return seccionFaseMm2;
  if (seccionFaseMm2 <= 50) return 25;
  return seccionFaseMm2 / 2;
}

export type CargaNeutro = "LINEAL" | "NO_LINEAL_FILTRO_CONCENTRADO" | "NO_LINEAL_FILTRO_DISTRIBUIDO" | "NO_LINEAL_SIN_FILTRO";

/**
 * Sección mínima del neutro de un alimentador/subalimentador (RIC N°03, 6.4 y
 * RIC N°04, 5.3). Monofásico: igual a la fase. Trifásico con cargas lineales:
 * igual a la fase. Con cargas no lineales (LED, descarga, variadores): ≥ 150 %
 * de la fase si hay filtros concentrados o no hay filtros; ≥ 100 % con filtros
 * en cada carga (siempre sujeto a soportar la corriente armónica del neutro).
 */
export function seccionNeutroMinMm2(
  seccionFaseMm2: number,
  fases: 1 | 3,
  carga: CargaNeutro,
): number {
  if (fases === 1) return seccionFaseMm2;
  if (carga === "LINEAL" || carga === "NO_LINEAL_FILTRO_DISTRIBUIDO") return seccionFaseMm2;
  return Math.ceil(seccionFaseMm2 * 1.5 * 10) / 10;
}

// ── Tuberías (RIC N°04, 7.16.1.12 – 7.16.1.14) ──────────────────────────────

export type TipoCable = "H07" | "FUERZA";

interface FilaTuberia {
  seccionMm2: number;
  odMm: number;
  /** Ø nominal del ducto (mm) para 1, 2, 3, 4 y 5 conductores. */
  ducto: [number, number, number, number, number];
}

/** Tabla 4.17 — H07V-U/R/K y H07Z1-U/R/K (uso interior domiciliario). */
const TABLA_4_17: FilaTuberia[] = [
  { seccionMm2: 1.5, odMm: 3, ducto: [16, 16, 16, 20, 20] },
  { seccionMm2: 2.5, odMm: 3.7, ducto: [16, 16, 20, 20, 20] },
  { seccionMm2: 4, odMm: 4.2, ducto: [16, 16, 20, 20, 25] },
  { seccionMm2: 6, odMm: 4.7, ducto: [16, 16, 20, 25, 25] },
  { seccionMm2: 10, odMm: 6.2, ducto: [16, 20, 25, 32, 32] },
  { seccionMm2: 16, odMm: 7.3, ducto: [20, 25, 32, 40, 40] },
  { seccionMm2: 25, odMm: 9, ducto: [20, 32, 40, 40, 50] },
  { seccionMm2: 35, odMm: 10.1, ducto: [25, 32, 40, 50, 50] },
  { seccionMm2: 50, odMm: 11.9, ducto: [32, 40, 50, 63, 63] },
  { seccionMm2: 70, odMm: 13.9, ducto: [32, 50, 63, 63, 75] },
  { seccionMm2: 95, odMm: 15.9, ducto: [40, 50, 63, 75, 100] },
  { seccionMm2: 120, odMm: 17.6, ducto: [40, 63, 75, 100, 100] },
  { seccionMm2: 150, odMm: 19.6, ducto: [50, 63, 75, 100, 100] },
  { seccionMm2: 185, odMm: 22, ducto: [50, 75, 100, 100, 125] },
  { seccionMm2: 240, odMm: 24.7, ducto: [63, 100, 100, 125, 125] },
];

/** Tabla 4.19 — RV, RV-K, RZ1, RZ1-K, PV1-F y ZZ-F (fuerza interior/exterior). */
const TABLA_4_19: FilaTuberia[] = [
  { seccionMm2: 1.5, odMm: 5.7, ducto: [16, 16, 16, 20, 25] },
  { seccionMm2: 2.5, odMm: 6.2, ducto: [16, 20, 20, 32, 32] },
  { seccionMm2: 4, odMm: 6.6, ducto: [16, 25, 25, 32, 40] },
  { seccionMm2: 6, odMm: 7.2, ducto: [16, 25, 32, 32, 40] },
  { seccionMm2: 10, odMm: 8.2, ducto: [20, 32, 32, 40, 50] },
  { seccionMm2: 16, odMm: 9.3, ducto: [25, 32, 40, 50, 50] },
  { seccionMm2: 25, odMm: 10.9, ducto: [25, 40, 50, 50, 63] },
  { seccionMm2: 35, odMm: 12, ducto: [32, 40, 50, 63, 63] },
  { seccionMm2: 50, odMm: 13.6, ducto: [32, 50, 63, 63, 75] },
  { seccionMm2: 70, odMm: 15.7, ducto: [40, 50, 63, 75, 75] },
  { seccionMm2: 95, odMm: 17.4, ducto: [40, 63, 75, 100, 100] },
  { seccionMm2: 120, odMm: 19.3, ducto: [50, 63, 75, 100, 100] },
  { seccionMm2: 150, odMm: 21.4, ducto: [50, 75, 100, 100, 125] },
  { seccionMm2: 185, odMm: 23.8, ducto: [63, 75, 100, 125, 125] },
  { seccionMm2: 240, odMm: 26.4, ducto: [63, 100, 125, 125, 150] },
];

export function diametroExteriorCableMm(seccionMm2: number, tipo: TipoCable): number | null {
  const t = tipo === "H07" ? TABLA_4_17 : TABLA_4_19;
  return t.find((f) => f.seccionMm2 === seccionMm2)?.odMm ?? null;
}

/**
 * Ø nominal (mm) de la tubería para n conductores de una misma sección,
 * según las Tablas 4.17 / 4.19 (incluye el conductor de tierra en n, 7.16.1.14).
 * Válido para tramos ≤ 20 m, rectos o con ≤ 2 curvas ≤ 180° (7.16.1.13).
 * Para n > 5 devuelve null: calcular por área con `ocupacionMaximaTuberiaPct`.
 */
export function ductoNominalMm(
  seccionMm2: number,
  nConductores: number,
  tipo: TipoCable,
): number | null {
  if (nConductores < 1 || nConductores > 5) return null;
  const t = tipo === "H07" ? TABLA_4_17 : TABLA_4_19;
  const f = t.find((x) => x.seccionMm2 === seccionMm2);
  return f ? f.ducto[nConductores - 1] : null;
}

/** Tabla 4.21 — % máximo de la sección de la tubería ocupada por conductores. */
export function ocupacionMaximaTuberiaPct(nConductores: number): number {
  return nConductores <= 1 ? 50 : 33;
}

/** RIC N°03, 5.1.7.4 y RIC N°04 (bandejas/escalerillas/canastillos): 40 %. */
export const OCUPACION_MAX_BANDEJA_PCT = 40;

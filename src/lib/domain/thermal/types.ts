/**
 * DDD Types — Módulo Térmico
 * Normativa: NCh 853, Resolución Exenta MINVU N°1636/2019, PDA
 */

// ── Re-exports del motor legado ──────────────────────────────────────────────
export type {
  ZonaClimatica,
  MaterialLayer,
  ThermalComplex,
  ThermalAuditResult,
} from "@/lib/engines/thermal";

// ── Zona térmica Res. 1636 (9 zonas) ─────────────────────────────────────────
export type ZonaTermicaLetra =
  "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

// ── Tipos de elemento constructivo ───────────────────────────────────────────
export type TipoElemento = "MURO" | "TECHO" | "PISO" | "VENTANA";

// ── Tipo de solución constructiva ─────────────────────────────────────────────
export type TipoSolucion = "HOMOGENEA" | "HETEROGENEA";

// ── Orientación de fachada ────────────────────────────────────────────────────
export type OrientacionFachada =
  "NORTE" | "SUR" | "ORIENTE_PONIENTE" | "GLOBAL";

// ── Dirección de flujo de calor (determina RSi) ───────────────────────────────
export type DireccionFlujoCalor = "HORIZONTAL" | "ASCENDENTE" | "DESCENDENTE";

// ── Capa de elemento homogéneo ────────────────────────────────────────────────

export interface CapaHomogenea {
  id: string;
  nombre: string;
  espesormM: number; // Espesor en metros
  lambdaWmK: number; // Conductividad térmica W/(m·K)
}

// ── Sección de elemento heterogéneo (capas en paralelo) ──────────────────────

/**
 * Una sección es un material que ocupa un porcentaje de la superficie
 * del elemento (paralelo al flujo de calor).
 * Ejemplo: 15% madera + 85% lana de vidrio en una tabiquería.
 * La suma de fracciones debe ser 1.0.
 */
export interface SeccionHeterogenea {
  id: string;
  nombre: string;
  fraccion: number; // 0.0–1.0 (fracción de la superficie total)
  espesormM: number; // Espesor de la capa (mismo para todas las secciones)
  lambdaWmK: number; // Conductividad térmica W/(m·K)
}

// ── Elemento constructivo ─────────────────────────────────────────────────────

export interface ElementoTermico {
  id: string;
  nombre: string;
  tipo: TipoElemento;
  solucion: TipoSolucion;
  superficieM2: number;
  orientacion?: OrientacionFachada; // solo para MURO y VENTANA
  // Solución homogénea: array de capas en serie
  capas?: CapaHomogenea[];
  // Solución heterogénea: array de secciones en paralelo
  secciones?: SeccionHeterogenea[];
  // Ventana: U directa de catálogo (W/m²K) — no se calcula por capas
  uVentanaDirectaWm2K?: number;
}

// ── Resultado de auditoría por elemento ──────────────────────────────────────

export interface ElementoTermicoResult {
  elemento: ElementoTermico;
  /** Resistencia térmica total calculada (m²K/W) */
  rtM2KW: number;
  /** Transmitancia calculada U = 1/RT (W/m²K) */
  uCalculadoWm2K: number;
  /** Transmitancia máxima exigida por la norma (W/m²K) */
  uExigidoWm2K: number;
  /**
   * Eficiencia = U_exigido / U_calculado × 100.
   * ≥ 100% → CUMPLE (U calculada ≤ U exigida).
   * < 100% → NO CUMPLE.
   */
  eficienciaPct: number;
  /** Comparación con los números de referencia locales; no acredita OGUC vigente. */
  cumple: boolean;
  estadoNormativo: "verificar";
  warnings: string[];
}

// ── Resultado de auditoría de superficie vidriada ─────────────────────────────

export interface VidriazaFachadaResult {
  orientacion: OrientacionFachada;
  superficieMuroM2: number;
  superficieVentanasM2: number;
  porcentajeReal: number;
  porcentajeMaximoPct: number;
  uVentanaPromedio: number; // U promedio ponderado de las ventanas (W/m²K)
  uVentanaMaximaZona: number; // U máxima admisible según zona
  cumplePorcentaje: boolean;
  cumpleU: boolean;
  cumple: boolean; // true solo si ambos checks pasan
  estadoNormativo: "verificar";
  warnings: string[];
}

// ── Resultado de red térmica completa ─────────────────────────────────────────

export interface ThermalNetworkResult {
  zonaTermica: ZonaTermicaLetra;
  comuna: string;
  isPDA: boolean;
  elementosResultados: ElementoTermicoResult[];
  vidriazoPorFachada: VidriazaFachadaResult[];
  isValid: boolean;
  estadoNormativo: "verificar";
  warnings: string[];
}

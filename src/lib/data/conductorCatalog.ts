/**
 * CATÁLOGO DE CONDUCTORES — Fuente Única de Verdad
 *
 * Basado en:
 *   - IEC 60228        → Resistencias DC a 20°C (Clase 2, cableado)
 *   - IEC 60364-5-52   → Ampacidades por método de instalación
 *   - RIC N°4 SEC Chile → Factores de corrección, secciones mínimas
 *   - IEC 60364-5-54   → Conductor de protección (PE)
 *
 * Aislaciones: PVC 70°C / H07Z1-K (LSZH 70°C)
 * Material: Cobre (Cu)
 * Métodos: A1, A2, B1, B2 (IEC 60364-5-52 Tabla B.52.1)
 */

// ── Tipos ─────────────────────────────────────────────────────────────────

export type MetodoInstalacion = "A1" | "A2" | "B1" | "B2";

export interface ConductorEntry {
  /** Calibre display (e.g. "2.5mm²") */
  cal: string;
  /** Sección numérica (mm²) */
  secNum: number;
  /** Resistencia DC a 20°C (Ω/km) — IEC 60228 Clase 2 */
  r: number;
  /** Diámetro exterior aprox. cable unipolar (mm) */
  dExt: number;
  /** Ampacidad base — método B2, 2 cond. cargados, Cu 70°C, 30°C amb. */
  amp: number;
  /** Ampacidad base — método B2, 3 cond. cargados, Cu 70°C, 30°C amb. */
  amp3: number;
}

// ── Catálogo de conductores Cu 70°C ───────────────────────────────────────
// Ampacidades: IEC 60364-5-52 Tabla B.52.4, método B2, base 30°C
// Resistencia: IEC 60228, DC a 20°C, Clase 2 (cableado)
// Secciones: 1.5 – 95 mm²

export const CONDUCTORES: readonly ConductorEntry[] = [
  { cal: "1.5mm²",  secNum: 1.5,  r: 12.10, dExt: 5.5,  amp: 17,  amp3: 15  },
  { cal: "2.5mm²",  secNum: 2.5,  r: 7.41,  dExt: 6.3,  amp: 23,  amp3: 20  },
  { cal: "4mm²",    secNum: 4.0,  r: 4.61,  dExt: 7.2,  amp: 30,  amp3: 27  },
  { cal: "6mm²",    secNum: 6.0,  r: 3.08,  dExt: 8.3,  amp: 38,  amp3: 34  },
  { cal: "10mm²",   secNum: 10.0, r: 1.83,  dExt: 10.5, amp: 52,  amp3: 46  },
  { cal: "16mm²",   secNum: 16.0, r: 1.15,  dExt: 13.0, amp: 69,  amp3: 62  },
  { cal: "25mm²",   secNum: 25.0, r: 0.727, dExt: 15.8, amp: 90,  amp3: 80  },
  { cal: "35mm²",   secNum: 35.0, r: 0.524, dExt: 18.2, amp: 111, amp3: 99  },
  { cal: "50mm²",   secNum: 50.0, r: 0.387, dExt: 21.0, amp: 133, amp3: 118 },
  { cal: "70mm²",   secNum: 70.0, r: 0.268, dExt: 24.5, amp: 171, amp3: 149 },
  { cal: "95mm²",   secNum: 95.0, r: 0.193, dExt: 28.0, amp: 207, amp3: 180 },
];

// ── Factores de ajuste por método de instalación ──────────────────────────
// Ratios promedio respecto a B2 — IEC 60364-5-52 Tabla B.52.4

export const METHOD_FACTOR: Record<MetodoInstalacion, number> = {
  A1: 0.88,
  A2: 0.83,
  B1: 1.12,
  B2: 1.00,
};

/**
 * Obtiene la ampacidad base de un conductor según método y N° cond. cargados.
 * NO incluye factores kt/ka — aplicar aparte.
 */
export function getAmpacidad(
  cond: ConductorEntry,
  metodo: MetodoInstalacion = "B2",
  conductoresCargados: 2 | 3 = 2,
): number {
  const base = conductoresCargados === 3 ? cond.amp3 : cond.amp;
  return Math.round(base * METHOD_FACTOR[metodo]);
}

// ── Factores de temperatura — Aislación 70°C ─────────────────────────────
// Fórmula: kt = √((70 − θamb) / (70 − 30))
// Fuente: IEC 60364-5-52 Tabla B.52.14

export const TEMP_FACTORS: Record<number, number> = {
  25: 1.06, 30: 1.00, 35: 0.94, 40: 0.87,
  45: 0.79, 50: 0.71, 55: 0.61, 60: 0.50,
};

// ── Factores de agrupamiento ──────────────────────────────────────────────
// Fuente: IEC 60364-5-52 Tabla B.52.17 (circuitos multipolares agrupados)

export const AGRUP_FACTORS: Record<number, number> = {
  1: 1.00, 2: 0.80, 3: 0.70, 4: 0.65,
  5: 0.60, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.50,
};

// ── Diámetro interior de conduit PVC rígido ───────────────────────────────

export const CONDUIT_DN: readonly { dn: number; dInt: number }[] = [
  { dn: 16, dInt: 14.4 },
  { dn: 20, dInt: 18.0 },
  { dn: 25, dInt: 23.0 },
  { dn: 32, dInt: 29.0 },
  { dn: 40, dInt: 37.0 },
  { dn: 50, dInt: 47.0 },
  { dn: 63, dInt: 59.0 },
  { dn: 75, dInt: 71.0 },
];

/** Límite de ocupación (%) según N° de conductores — RIC N°4 Art. 7.3 */
export function limiteOcupacion(nCond: number): number {
  return nCond <= 3 ? 50 : 33;
}

// ── Serie de disyuntores normalizados IEC 60898 ───────────────────────────

export const DISYUNTORES: readonly number[] = [
  6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200,
];

// ── Serie de diferenciales (RCD) normalizados ─────────────────────────────

export const DIFERENCIALES: readonly number[] = [
  25, 40, 63, 80, 100, 125
];

// ── Sección mínima por tipo de circuito — RIC N°4 Art. 4.1.3 ─────────────

export const SECCION_MINIMA: Record<string, number> = {
  alumbrado: 1.5,
  enchufes: 2.5,
  fuerza: 2.5,
  calefaccion: 2.5,
  climatizacion: 2.5,
};

// ── Conductor de protección (PE) ──────────────────────────────────────────
// Fuente: IEC 60364-5-54 Tabla 54.2 / RIC N°4 Tabla 5.1

/**
 * Calcula la sección del conductor PE según la sección de fase.
 *   S_fase ≤ 16mm²  → PE = S_fase
 *   16 < S_fase ≤ 35 → PE = 16mm²
 *   S_fase > 35mm²  → PE = S_fase / 2 (redondeado a sección comercial)
 */
export function seccionPE(seccionFase: number): number {
  if (seccionFase <= 16) return seccionFase;
  if (seccionFase <= 35) return 16;
  // Redondear al calibre comercial superior
  const mitad = seccionFase / 2;
  const comerciales = [25, 35, 50];
  return comerciales.find(s => s >= mitad) ?? mitad;
}

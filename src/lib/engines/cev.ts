/**
 * MOTOR CEV — Calificación Energética de Viviendas
 * Organismo: MINVU · Resolución Exenta N°1636 / N°1802
 * Normativa base: OGUC Art. 4.1.10 / NCh 853:2007
 *
 * Escala CEV: A++ (óptimo) → G (pésimo)
 * Demanda de referencia por zona térmica A–I (NCh 853 / OGUC zonificación)
 *
 * ObraPro Chile v2.0 — Motor implementado Julio 2026
 */

import type { ZonaClimatica } from "@/lib/engines/thermal";

// ── Tipos ─────────────────────────────────────────────────────────────────────

export type LetraCEV = "A++" | "A+" | "A" | "B" | "C" | "D" | "E" | "F" | "G";

export type TipologiaVivienda =
  | "casa_1piso"
  | "casa_2piso"
  | "dpto_bajo"
  | "dpto_medio"
  | "dpto_alto";

export type OrientacionPrincipal =
  | "N"
  | "NE"
  | "E"
  | "SE"
  | "S"
  | "SW"
  | "W"
  | "NW";

export interface ElementoCEV {
  tipo: "muro" | "techo" | "pisoVentilado" | "ventana" | "puertaOpaca";
  area: number; // m²
  U: number; // W/m²K transmitancia calculada
  descripcion?: string;
}

export interface InputCEV {
  zona: ZonaClimatica;
  tipologia: TipologiaVivienda;
  superficieUtil: number; // m² superficie útil habitable
  elementos: ElementoCEV[];
  orientacionPrincipal?: OrientacionPrincipal;
  /** Factor de infiltraciones (ACH — renovaciones de aire por hora). Default: 1.0 */
  achInfiltracion?: number;
}

export interface ResultadoCEV {
  zona: ZonaClimatica;
  tipologia: TipologiaVivienda;
  superficieUtil: number;
  demandaCalefaccionKWhM2: number; // kWh/m²·año — calculada
  demandaReferenciaKWhM2: number; // kWh/m²·año — límite de referencia MINVU por zona
  ICE: number; // Índice de Calificación Energética (%)
  letra: LetraCEV;
  colorLetra: string; // hex para UI
  perdidaTotalW: number; // W — suma pérdidas por envolvente
  perdidaPorM2: number; // W/m²
  detalle: {
    tipo: string;
    area: number;
    U: number;
    perdida: number;
    porcentaje: number;
  }[];
  cumpleOGUC: boolean; // verifica que todos los U estén bajo el límite OGUC
  observaciones: string[];
}

// ── Constantes normativas ─────────────────────────────────────────────────────

/**
 * Grados-día de calefacción base 18°C por zona térmica (NCh 853 / datos OGUC)
 * Fuente: OGUC zonificación + datos climatológicos DMC Chile
 * Zona A: norte extremo (Arica). Zona I: sur extremo (Punta Arenas)
 */
export const GRADOS_DIA_18: Record<ZonaClimatica, number> = {
  A: 22, // Arica, Iquique — casi sin invierno
  B: 620, // Antofagasta, Copiapó
  C: 1100, // La Serena, costa central norte
  D: 1500, // Santiago, Rancagua — zona más poblada
  E: 2200, // Curicó, Talca
  F: 2900, // Concepción, Los Ángeles (zona PDA)
  G: 3500, // Temuco, Valdivia (zona PDA severa)
  H: 4100, // Osorno, Puerto Montt
  I: 3800, // Aysén, Punta Arenas (menor por tipo suelo)
};

/**
 * Demanda de calefacción de referencia MINVU por zona [kWh/m²·año]
 * Fuente: Res. Exenta MINVU N°1802 — Tabla de umbrales CEV
 * Este valor corresponde al edificio de referencia (letra D/E límite)
 */
export const DEMANDA_REFERENCIA_KWH_M2: Record<ZonaClimatica, number> = {
  A: 8,
  B: 42,
  C: 72,
  D: 100, // Santiago: referencia = 100 kWh/m²·año
  E: 148,
  F: 195,
  G: 235,
  H: 278,
  I: 260,
};

/**
 * Factor de forma por tipología (penaliza tipologías con mayor relación
 * superficie envolvente / volumen habitable — menos eficientes)
 */
const FACTOR_TIPOLOGIA: Record<TipologiaVivienda, number> = {
  casa_1piso: 1.3, // mayor exposición relativa
  casa_2piso: 1.15,
  dpto_bajo: 1.05, // contacto con suelo
  dpto_medio: 0.9, // más aislado (pisos intermedios)
  dpto_alto: 1.0, // contacto con techo
};

/** Factor de orientación: ganancias solares pasivas reducen demanda de calefacción */
const FACTOR_ORIENTACION: Record<OrientacionPrincipal, number> = {
  N: 0.88, // Norte: máximas ganancias solares en Chile (hemisferio sur)
  NE: 0.92,
  E: 0.97,
  SE: 1.02,
  S: 1.1, // Sur: mínimas ganancias → mayor demanda
  SW: 1.06,
  W: 1.0,
  NW: 0.94,
};

/**
 * Límites de transmitancia U máximos por zona — OGUC Art. 4.1.10
 * [W/m²K] — misma fuente que thermal.ts, repetida aquí para autocontenido
 */
const U_MAX_OGUC: Record<ZonaClimatica, Record<ElementoCEV["tipo"], number>> = {
  A: {
    techo: 0.84,
    muro: 2.1,
    pisoVentilado: 3.6,
    ventana: 5.8,
    puertaOpaca: 3.0,
  },
  B: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.7,
    ventana: 3.6,
    puertaOpaca: 1.7,
  },
  C: {
    techo: 0.47,
    muro: 0.8,
    pisoVentilado: 0.87,
    ventana: 3.6,
    puertaOpaca: 1.7,
  },
  D: {
    techo: 0.38,
    muro: 0.6,
    pisoVentilado: 0.6,
    ventana: 3.0,
    puertaOpaca: 1.7,
  },
  E: {
    techo: 0.33,
    muro: 0.6,
    pisoVentilado: 0.6,
    ventana: 2.4,
    puertaOpaca: 1.7,
  },
  F: {
    techo: 0.28,
    muro: 0.45,
    pisoVentilado: 0.5,
    ventana: 2.4,
    puertaOpaca: 1.7,
  },
  G: {
    techo: 0.28,
    muro: 0.4,
    pisoVentilado: 0.39,
    ventana: 2.4,
    puertaOpaca: 1.7,
  },
  H: {
    techo: 0.25,
    muro: 0.3,
    pisoVentilado: 0.32,
    ventana: 2.4,
    puertaOpaca: 1.7,
  },
  I: {
    techo: 0.25,
    muro: 0.35,
    pisoVentilado: 0.32,
    ventana: 2.4,
    puertaOpaca: 1.7,
  },
};

// ── Escala de calificación ────────────────────────────────────────────────────

/**
 * Rangos ICE → Letra CEV (ICE = demanda_real / demanda_referencia × 100)
 * Fuente: MINVU Res. Exenta N°1636 Tabla 1
 */
const RANGOS_CEV: { max: number; letra: LetraCEV; color: string }[] = [
  { max: 10, letra: "A++", color: "#004D00" },
  { max: 20, letra: "A+", color: "#006600" },
  { max: 35, letra: "A", color: "#009900" },
  { max: 50, letra: "B", color: "#66BB00" },
  { max: 70, letra: "C", color: "#CCCC00" },
  { max: 100, letra: "D", color: "#FF9900" },
  { max: 140, letra: "E", color: "#FF6600" },
  { max: 200, letra: "F", color: "#FF3300" },
  { max: Infinity, letra: "G", color: "#CC0000" },
];

// ── Función principal ─────────────────────────────────────────────────────────

/**
 * Calcula el Índice de Calificación Energética (ICE) y la letra CEV.
 *
 * Método simplificado (grados-día):
 *   Demanda_calef [kWh/m²·año] = Σ(U_i × A_i) × GD18_zona × 24h / (1000 × Sup_útil)
 *   × Factor_tipología × Factor_orientación × Factor_infiltración
 *
 * ICE = (Demanda_real / Demanda_referencia) × 100
 */
export function calcularCEV(input: InputCEV): ResultadoCEV {
  const {
    zona,
    tipologia,
    superficieUtil,
    elementos,
    orientacionPrincipal = "N",
    achInfiltracion = 1.0,
  } = input;

  const GD = GRADOS_DIA_18[zona];
  const demRef = DEMANDA_REFERENCIA_KWH_M2[zona];
  const fTipologia = FACTOR_TIPOLOGIA[tipologia];
  const fOrientacion = FACTOR_ORIENTACION[orientacionPrincipal];
  const uMax = U_MAX_OGUC[zona];

  const observaciones: string[] = [];
  let cumpleOGUC = true;

  // ── Calcular pérdidas por elemento ──────────────────────────────────────────
  const detalleRaw = elementos.map((el) => {
    const perdida = el.U * el.area; // W/K (UA)
    const excede = el.U > uMax[el.tipo];
    if (excede) {
      cumpleOGUC = false;
      observaciones.push(
        `${el.tipo.toUpperCase()} (${el.area.toFixed(1)}m²): U=${el.U.toFixed(2)} > U_max=${uMax[el.tipo]} [W/m²K] — OGUC Art.4.1.10`,
      );
    }
    return {
      tipo: el.tipo,
      area: el.area,
      U: el.U,
      perdida,
      descripcion: el.descripcion,
    };
  });

  const sumaUA = detalleRaw.reduce((s, d) => s + d.perdida, 0); // W/K

  // Pérdida total incluyendo infiltraciones (aprox: 0.34 W/m³K × Vol × ACH)
  // Vol estimado = superficieUtil × 2.4m altura libre promedio
  const volEstimadoM3 = superficieUtil * 2.4;
  const perdidaInfiltracionWK = (0.34 * volEstimadoM3 * achInfiltracion) / 3.6; // W/K simplificado

  const perdidaTotalWK = sumaUA + perdidaInfiltracionWK;

  // Demanda calefacción [kWh/m²·año] — método grados-día
  // Q = UA_total [W/K] × GD18 [K·día] × 24h/día / (1000 W/kW) / Superficie_útil
  const demandaBase =
    (perdidaTotalWK * GD * 24) / (1000 * Math.max(superficieUtil, 1));
  const demandaCalefaccion = demandaBase * fTipologia * fOrientacion;

  // ICE
  const ICE = demRef > 0 ? (demandaCalefaccion / demRef) * 100 : 0;

  // Letra
  const rango =
    RANGOS_CEV.find((r) => ICE <= r.max) ?? RANGOS_CEV[RANGOS_CEV.length - 1];

  // Pérdida total W (a ΔT = 1°C)
  const perdidaTotalW = perdidaTotalWK;

  // Detalle con porcentajes
  const detalle = detalleRaw.map((d) => ({
    tipo: d.tipo,
    area: d.area,
    U: d.U,
    perdida: d.perdida,
    porcentaje: perdidaTotalWK > 0 ? (d.perdida / perdidaTotalWK) * 100 : 0,
  }));

  if (superficieUtil <= 0) {
    observaciones.push("Superficie útil debe ser mayor a 0 m²");
  }
  if (elementos.length === 0) {
    observaciones.push(
      "Ingrese al menos un elemento constructivo para calcular CEV",
    );
  }

  return {
    zona,
    tipologia,
    superficieUtil,
    demandaCalefaccionKWhM2: Math.round(demandaCalefaccion * 10) / 10,
    demandaReferenciaKWhM2: demRef,
    ICE: Math.round(ICE * 10) / 10,
    letra: rango.letra,
    colorLetra: rango.color,
    perdidaTotalW,
    perdidaPorM2: superficieUtil > 0 ? perdidaTotalW / superficieUtil : 0,
    detalle,
    cumpleOGUC,
    observaciones,
  };
}

// ── Helpers exportados ────────────────────────────────────────────────────────

/** Descripción legible de la tipología */
export function labelTipologia(t: TipologiaVivienda): string {
  const MAP: Record<TipologiaVivienda, string> = {
    casa_1piso: "Casa 1 piso",
    casa_2piso: "Casa 2 pisos",
    dpto_bajo: "Depto. piso bajo",
    dpto_medio: "Depto. piso medio",
    dpto_alto: "Depto. último piso",
  };
  return MAP[t];
}

/** Ciudades de referencia por zona térmica */
export const CIUDADES_POR_ZONA: Record<ZonaClimatica, string> = {
  A: "Arica / Iquique",
  B: "Antofagasta / Copiapó",
  C: "La Serena / Ovalle",
  D: "Santiago / Rancagua",
  E: "Curicó / Talca",
  F: "Concepción / Los Ángeles",
  G: "Temuco / Valdivia",
  H: "Osorno / Puerto Montt",
  I: "Coyhaique / Punta Arenas",
};

/** Retorna los rangos CEV para renderizar la escala gráfica */
export function getRangosCEV() {
  return RANGOS_CEV;
}

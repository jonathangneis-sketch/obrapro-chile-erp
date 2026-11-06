/**
 * LOCAL THERMAL REFERENCE DATA — not verified for current OGUC compliance.
 * The commune map is incomplete and the 7-zone limits and glazing figures are
 * legacy values. Do not use these arrays to declare compliance; the current
 * DS N°15/2024 tables must be transcribed from an authoritative readable source.
 */

// ── 1. ZONAS TÉRMICAS OGUC + PDA por COMUNAS ────────────────────────────────

export interface ZonaTermicaComuna {
  comuna: string;
  region: string;
  zonaOGUC: number; // Legacy 1–7 reference, not the current A–I table.
  zonaPDA: string; // Local A–I lookup, incomplete and pending official cotejo.
}

export const zonasTermicas: ZonaTermicaComuna[] = [
  // Zona 1 — PDA A/B
  { comuna: "Arica", region: "Arica y Parinacota", zonaOGUC: 1, zonaPDA: "A" },
  {
    comuna: "Camarones",
    region: "Arica y Parinacota",
    zonaOGUC: 1,
    zonaPDA: "A",
  },
  { comuna: "Iquique", region: "Tarapacá", zonaOGUC: 1, zonaPDA: "A" },
  { comuna: "Alto Hospicio", region: "Tarapacá", zonaOGUC: 1, zonaPDA: "A" },
  { comuna: "Antofagasta", region: "Antofagasta", zonaOGUC: 1, zonaPDA: "A" },
  { comuna: "Mejillones", region: "Antofagasta", zonaOGUC: 1, zonaPDA: "A" },
  { comuna: "Tocopilla", region: "Antofagasta", zonaOGUC: 1, zonaPDA: "A" },
  // Zona 2 — PDA B/C
  { comuna: "Copiapó", region: "Atacama", zonaOGUC: 2, zonaPDA: "B" },
  { comuna: "Caldera", region: "Atacama", zonaOGUC: 2, zonaPDA: "B" },
  { comuna: "La Serena", region: "Coquimbo", zonaOGUC: 2, zonaPDA: "C" },
  { comuna: "Coquimbo", region: "Coquimbo", zonaOGUC: 2, zonaPDA: "C" },
  { comuna: "Ovalle", region: "Coquimbo", zonaOGUC: 2, zonaPDA: "C" },
  { comuna: "Calama", region: "Antofagasta", zonaOGUC: 2, zonaPDA: "B" },
  // Zona 3 — PDA C/D
  // Valparaíso es localidad representativa de la Zona C en MINVU-DITEC,
  // «Actualización RT» (nov-2025): «C Coquimbo Valparaíso». Antes decía D.
  { comuna: "Valparaíso", region: "Valparaíso", zonaOGUC: 3, zonaPDA: "C" },
  { comuna: "Viña del Mar", region: "Valparaíso", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Quilpué", region: "Valparaíso", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Santiago", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Providencia", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Las Condes", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Maipú", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Pudahuel", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "La Florida", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Puente Alto", region: "Metropolitana", zonaOGUC: 3, zonaPDA: "D" },
  { comuna: "Quillota", region: "Valparaíso", zonaOGUC: 3, zonaPDA: "C" },
  // Zona 4 — PDA D/E
  { comuna: "Rancagua", region: "O'Higgins", zonaOGUC: 4, zonaPDA: "E" },
  { comuna: "Curicó", region: "Maule", zonaOGUC: 4, zonaPDA: "E" },
  { comuna: "Talca", region: "Maule", zonaOGUC: 4, zonaPDA: "E" },
  { comuna: "San Fernando", region: "O'Higgins", zonaOGUC: 4, zonaPDA: "E" },
  {
    comuna: "San Bernardo",
    region: "Metropolitana",
    zonaOGUC: 4,
    zonaPDA: "D",
  },
  { comuna: "Colina", region: "Metropolitana", zonaOGUC: 4, zonaPDA: "D" },
  // Zona 5 — PDA E/F
  { comuna: "Concepción", region: "Biobío", zonaOGUC: 5, zonaPDA: "F" },
  { comuna: "Talcahuano", region: "Biobío", zonaOGUC: 5, zonaPDA: "F" },
  { comuna: "Chillán", region: "Ñuble", zonaOGUC: 5, zonaPDA: "E" },
  { comuna: "Temuco", region: "Araucanía", zonaOGUC: 5, zonaPDA: "F" },
  { comuna: "Los Ángeles", region: "Biobío", zonaOGUC: 5, zonaPDA: "F" },
  // Zona 6 — PDA F/G
  { comuna: "Valdivia", region: "Los Ríos", zonaOGUC: 6, zonaPDA: "G" },
  { comuna: "Osorno", region: "Los Lagos", zonaOGUC: 6, zonaPDA: "G" },
  { comuna: "Puerto Montt", region: "Los Lagos", zonaOGUC: 6, zonaPDA: "G" },
  { comuna: "Castro", region: "Los Lagos", zonaOGUC: 6, zonaPDA: "G" },
  // Zona 7 — PDA H/I
  { comuna: "Coyhaique", region: "Aysén", zonaOGUC: 7, zonaPDA: "H" },
  { comuna: "Puerto Aysén", region: "Aysén", zonaOGUC: 7, zonaPDA: "H" },
  { comuna: "Punta Arenas", region: "Magallanes", zonaOGUC: 7, zonaPDA: "I" },
  { comuna: "Puerto Natales", region: "Magallanes", zonaOGUC: 7, zonaPDA: "I" },
];

// ── 2. EXIGENCIAS U_MAX (W/m²K) POR ZONA OGUC ───────────────────────────────

export interface ExigenciaTermica {
  zonaOGUC: number;
  techumbre: number; // U_max Techumbre
  muro: number; // U_max Muro
  piso: number; // U_max Piso ventilado
  puerta: number; // U_max Puerta exterior
  ventana_max_pct: number; // % máx de superficie vidriada respecto al muro
}

/** @deprecated Legacy limits; not for current compliance decisions. */
export const exigenciasTermicas: ExigenciaTermica[] = [
  {
    zonaOGUC: 1,
    techumbre: 0.84,
    muro: 4.0,
    piso: 4.0,
    puerta: 5.0,
    ventana_max_pct: 40,
  },
  {
    zonaOGUC: 2,
    techumbre: 0.6,
    muro: 3.0,
    piso: 2.5,
    puerta: 4.0,
    ventana_max_pct: 40,
  },
  {
    zonaOGUC: 3,
    techumbre: 0.47,
    muro: 1.9,
    piso: 1.5,
    puerta: 3.0,
    ventana_max_pct: 30,
  },
  {
    zonaOGUC: 4,
    techumbre: 0.38,
    muro: 1.7,
    piso: 1.2,
    puerta: 3.0,
    ventana_max_pct: 30,
  },
  {
    zonaOGUC: 5,
    techumbre: 0.33,
    muro: 1.6,
    piso: 1.1,
    puerta: 2.5,
    ventana_max_pct: 25,
  },
  {
    zonaOGUC: 6,
    techumbre: 0.28,
    muro: 1.1,
    piso: 0.9,
    puerta: 2.0,
    ventana_max_pct: 20,
  },
  {
    zonaOGUC: 7,
    techumbre: 0.25,
    muro: 0.6,
    piso: 0.6,
    puerta: 1.8,
    ventana_max_pct: 15,
  },
];

// ── 2b. % SUPERFICIE VIDRIADA MÁXIMA POR ORIENTACIÓN Y ZONA ─────────────────
// Fuente: cálculos normativos ObraPro — OGUC Art. 4.1.10 / Res. Exenta MINVU N°1636
// Norte permite más vidriado (ganancia solar benéfica), Sur el menos restrictivo
// Referencia: Zona F, U_ventana=1.6 → Norte 80%, Sur 36% (notebook confirmado)
export interface PorcentajeVidriado {
  zonaOGUC: number;
  norte: number; // % máximo fachada norte
  este: number; // % máximo fachada este (= oeste)
  oeste: number; // % máximo fachada oeste (= este)
  sur: number; // % máximo fachada sur (más restrictivo)
  global: number; // % máximo orientación global teórica (edificios con mucho vidrio)
}

// Tabla orientativa — basada en proporciones del notebook y OGUC.
// Los valores exactos dependen también de la U de la ventana (U_ventana).
// Esta tabla asume U_ventana de referencia ≈ 2.4 W/m²K (doble vidriado estándar).
/** @deprecated Legacy glazing estimates; not for current compliance decisions. */
export const vidriado_por_orientacion: PorcentajeVidriado[] = [
  // Zona 1 (Arica/Iquique) — climas cálidos, menos restricción
  { zonaOGUC: 1, norte: 70, este: 50, oeste: 50, sur: 50, global: 50 },
  // Zona 2
  { zonaOGUC: 2, norte: 60, este: 45, oeste: 45, sur: 40, global: 40 },
  // Zona 3 (Santiago)
  { zonaOGUC: 3, norte: 55, este: 40, oeste: 40, sur: 35, global: 30 },
  // Zona 4 (Rancagua/Curicó)
  { zonaOGUC: 4, norte: 50, este: 35, oeste: 35, sur: 28, global: 25 },
  // Zona 5 (Concepción/Temuco)
  { zonaOGUC: 5, norte: 45, este: 30, oeste: 30, sur: 22, global: 20 },
  // Zona 6 (Valdivia/Puerto Montt) — notebook: U=1.6 → Norte 80%, Sur 36%
  { zonaOGUC: 6, norte: 80, este: 55, oeste: 55, sur: 36, global: 20 },
  // Zona 7 (Coyhaique/Punta Arenas)
  { zonaOGUC: 7, norte: 40, este: 25, oeste: 25, sur: 12, global: 10 },
];

// ── 3. CATÁLOGO DE MATERIALES CON λ (W/m·K) ─────────────────────────────────

export type CategoriaTermica =
  | "Pétreos y Hormigones"
  | "Ladrillos y Cerámicos"
  | "Aislantes Minerales"
  | "Aislantes Sintéticos"
  | "Maderas"
  | "Morteros y Revoques"
  | "Metales"
  | "Vidrios"
  | "Otros";

export interface MaterialTermico {
  nombre: string;
  categoria: CategoriaTermica;
  densidadKgM3: number;
  lambdaWmK: number; // Conductividad térmica
  /** μ típico de referencia para difusión de vapor; verificar ficha del producto instalado. */
  muDifusionVapor?: number;
}

export const conductividadMateriales: MaterialTermico[] = [
  // Pétreos y Hormigones
  {
    nombre: "Hormigón Armado (HA)",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 2400,
    lambdaWmK: 1.63,
    muDifusionVapor: 80,
  },
  {
    nombre: "Hormigón Simple (HS)",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 2200,
    lambdaWmK: 1.4,
  },
  {
    nombre: "Hormigón Alivianado 1400",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 1400,
    lambdaWmK: 0.7,
  },
  {
    nombre: "Hormigón Alivianado 800",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 800,
    lambdaWmK: 0.35,
  },
  {
    nombre: "Piedra Natural (Granito)",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 2600,
    lambdaWmK: 2.8,
  },
  {
    nombre: "Piedra Natural (Arenisca)",
    categoria: "Pétreos y Hormigones",
    densidadKgM3: 2200,
    lambdaWmK: 1.3,
  },
  // Ladrillos y Cerámicos
  {
    nombre: "Ladrillo Cerámico Macizo",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 1800,
    lambdaWmK: 0.8,
  },
  {
    nombre: "Ladrillo Cerámico Hueco 40%",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 1200,
    lambdaWmK: 0.44,
  },
  {
    nombre: "Ladrillo Cerámico Hueco 60%",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 900,
    lambdaWmK: 0.28,
  },
  {
    nombre: "Ladrillo Prensado",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 2000,
    lambdaWmK: 0.58,
  },
  {
    nombre: "Bloque de Hormigón Hueco",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 1200,
    lambdaWmK: 0.6,
  },
  {
    nombre: "Adobe",
    categoria: "Ladrillos y Cerámicos",
    densidadKgM3: 1600,
    lambdaWmK: 0.7,
  },
  // Aislantes Minerales
  {
    nombre: "Lana de Vidrio (LV)",
    categoria: "Aislantes Minerales",
    densidadKgM3: 25,
    lambdaWmK: 0.04,
    muDifusionVapor: 1,
  },
  {
    nombre: "Lana de Roca (LR)",
    categoria: "Aislantes Minerales",
    densidadKgM3: 50,
    lambdaWmK: 0.038,
    muDifusionVapor: 1,
  },
  {
    nombre: "Lana de Oveja (LO)",
    categoria: "Aislantes Minerales",
    densidadKgM3: 30,
    lambdaWmK: 0.04,
  },
  {
    nombre: "Fibra de Celulosa Soplada",
    categoria: "Aislantes Minerales",
    densidadKgM3: 50,
    lambdaWmK: 0.04,
  },
  // Aislantes Sintéticos
  {
    nombre: "EPS (Poliestireno Expandido)",
    categoria: "Aislantes Sintéticos",
    densidadKgM3: 20,
    lambdaWmK: 0.038,
    muDifusionVapor: 60,
  },
  {
    nombre: "XPS (Poliestireno Extruido)",
    categoria: "Aislantes Sintéticos",
    densidadKgM3: 35,
    lambdaWmK: 0.034,
    muDifusionVapor: 150,
  },
  {
    nombre: "Poliuretano Rígido (PUR)",
    categoria: "Aislantes Sintéticos",
    densidadKgM3: 30,
    lambdaWmK: 0.026,
    muDifusionVapor: 60,
  },
  {
    nombre: "PIR (Espuma Poliisocianurato)",
    categoria: "Aislantes Sintéticos",
    densidadKgM3: 35,
    lambdaWmK: 0.024,
  },
  // Maderas
  {
    nombre: "Madera Pino Radiata",
    categoria: "Maderas",
    densidadKgM3: 550,
    lambdaWmK: 0.12,
    muDifusionVapor: 50,
  },
  {
    nombre: "Madera Pino Oregón",
    categoria: "Maderas",
    densidadKgM3: 520,
    lambdaWmK: 0.11,
  },
  {
    nombre: "Madera Nativa (Coigüe/Raulí)",
    categoria: "Maderas",
    densidadKgM3: 650,
    lambdaWmK: 0.14,
  },
  {
    nombre: "OSB (18 mm)",
    categoria: "Maderas",
    densidadKgM3: 620,
    lambdaWmK: 0.13,
    muDifusionVapor: 200,
  },
  {
    nombre: "Terciado / Plywood",
    categoria: "Maderas",
    densidadKgM3: 600,
    lambdaWmK: 0.13,
  },
  // Morteros y Revoques
  {
    nombre: "Mortero de Cemento (1:3)",
    categoria: "Morteros y Revoques",
    densidadKgM3: 2000,
    lambdaWmK: 1.4,
    muDifusionVapor: 25,
  },
  {
    nombre: "Estuco de Yeso",
    categoria: "Morteros y Revoques",
    densidadKgM3: 1200,
    lambdaWmK: 0.4,
  },
  {
    nombre: "Placa Yeso Cartón (PYC)",
    categoria: "Morteros y Revoques",
    densidadKgM3: 900,
    lambdaWmK: 0.17,
  },
  {
    nombre: "Revestimiento Stucco",
    categoria: "Morteros y Revoques",
    densidadKgM3: 1600,
    lambdaWmK: 0.7,
  },
  // Metales
  {
    nombre: "Acero Estructural",
    categoria: "Metales",
    densidadKgM3: 7850,
    lambdaWmK: 50.0,
  },
  {
    nombre: "Aluminio",
    categoria: "Metales",
    densidadKgM3: 2700,
    lambdaWmK: 160.0,
  },
  // Vidrios
  {
    nombre: "Vidrio Simple (4 mm)",
    categoria: "Vidrios",
    densidadKgM3: 2500,
    lambdaWmK: 1.0,
  },
  {
    nombre: "Vidrio DVH (4/12/4 mm)",
    categoria: "Vidrios",
    densidadKgM3: 2500,
    lambdaWmK: 0.5,
  },
  {
    nombre: "Vidrio DVH Low-E (4/16/4 mm)",
    categoria: "Vidrios",
    densidadKgM3: 2500,
    lambdaWmK: 0.35,
  },
  // Otros
  {
    nombre: "Aire en Cámara No Ventilada",
    categoria: "Otros",
    densidadKgM3: 1,
    lambdaWmK: 0.025,
  },
];

// ── 4. RESISTENCIAS SUPERFICIALES (ISO 6946 / NCh 853) ──────────────────────

export type FlujoCaior = "horizontal" | "ascendente" | "descendente";

export interface ResistenciaSuperficial {
  flujo: FlujoCaior;
  Rsi: number; // Resistencia superficial interior (m²K/W)
  Rse: number; // Resistencia superficial exterior (m²K/W)
  descripcion: string;
}

export const resistenciasSuperficiales: ResistenciaSuperficial[] = [
  {
    flujo: "horizontal",
    Rsi: 0.13,
    Rse: 0.04,
    descripcion: "Muros verticales (flujo horizontal)",
  },
  {
    flujo: "ascendente",
    Rsi: 0.1,
    Rse: 0.04,
    descripcion: "Techumbre / Pisos calientes (flujo ascendente)",
  },
  {
    flujo: "descendente",
    Rsi: 0.17,
    Rse: 0.04,
    descripcion: "Pisos sobre terreno (flujo descendente)",
  },
];

// ── 5. TIPOS DE VIDRIO (Upv) para cálculo de Upvm ───────────────────────────

export interface TipoVidrio {
  nombre: string;
  Uv: number; // W/m²K
  descripcion: string;
}

export const tiposVidrio: TipoVidrio[] = [
  {
    nombre: "Vidrio Simple 4mm",
    Uv: 5.8,
    descripcion: "Monolítico sin tratamiento",
  },
  {
    nombre: "DVH 4/6/4",
    Uv: 3.3,
    descripcion: "Doble vidriado hermético 6mm aire",
  },
  {
    nombre: "DVH 4/12/4",
    Uv: 2.7,
    descripcion: "Doble vidriado hermético 12mm aire",
  },
  {
    nombre: "DVH 4/16/4 Low-E",
    Uv: 1.9,
    descripcion: "DVH con capa de baja emisividad",
  },
  {
    nombre: "Triple Vidriado 4/16/4/16/4",
    Uv: 1.1,
    descripcion: "Triple vidriado hermético 16mm argón",
  },
];

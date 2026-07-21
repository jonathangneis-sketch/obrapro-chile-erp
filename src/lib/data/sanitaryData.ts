/**
 * REGULATORY DATA: CHILEAN SANITARY COMPLIANCE (RIDDA & NCh 2485)
 * Version: 2026.1
 */

export interface ArtefactoNormativo {
  id: string;
  nombre: string;
  ueh: number; // Unidades de Equivalencia Hidráulica
  qi: number; // Gasto de Instalación (L/min)
  claseRidda: number; // Clase según RIDDA (1, 2, 3)
}

export interface TuberiaNormativa {
  material:
    | "Cobre"
    | "Cobre Tipo L"
    | "Cobre Tipo K"
    | "PPR"
    | "PEX"
    | "PVC"
    | "PE";
  clase: string;
  diametroNominal: string; // e.g., "1/2\"", "20mm"
  diametroInteriorMm: number;
}

export interface CapacidadSewerAnexo {
  diametroMm: number;
  pendiente1: number; // UEH máx a 1%
  pendiente2: number; // UEH máx a 2%
  pendiente3: number; // UEH máx a 3%
  pendiente4: number; // UEH máx a 4%
}

// 1. Tabla Oficial de Artefactos Sanitario (RIDDA Anexo N°1 y N°2)
export const ARTEFACTOS_SANITA: ArtefactoNormativo[] = [
  { id: "wc", nombre: "Inodoro (WC)", ueh: 3, qi: 10, claseRidda: 1 },
  { id: "lavamanos", nombre: "Lavamanos", ueh: 1, qi: 8, claseRidda: 1 },
  { id: "ducha", nombre: "Ducha", ueh: 2, qi: 10, claseRidda: 1 },
  { id: "lavaplatos", nombre: "Lavaplatos", ueh: 3, qi: 12, claseRidda: 1 },
  { id: "tina", nombre: "Tina de Baño", ueh: 3, qi: 15, claseRidda: 1 },
  { id: "lavadero", nombre: "Lavadero", ueh: 3, qi: 15, claseRidda: 1 },
  { id: "urinario", nombre: "Urinario", ueh: 3, qi: 10, claseRidda: 1 },
  { id: "bidet", nombre: "Bidet", ueh: 1, qi: 6, claseRidda: 1 },
  { id: "lavacopas", nombre: "Lavacopas", ueh: 2, qi: 8, claseRidda: 1 },
];

export const gastosInstalacion = ARTEFACTOS_SANITA;

// 2. Tabla de Consumos Diarios (Dotaciones) según tipo de recinto (RIDDA)
export interface DotacionDiaria {
  recinto: string;
  dotacion: number; // L/hab/día o L/unidad/día
  unidad: string;
}

export const dotacionesDiarias: DotacionDiaria[] = [
  { recinto: "Vivienda Unifamiliar", dotacion: 150, unidad: "L/hab/día" },
  {
    recinto: "Vivienda Completa con Jardín",
    dotacion: 200,
    unidad: "L/hab/día",
  },
  { recinto: "Departamento / Condominio", dotacion: 150, unidad: "L/hab/día" },
  { recinto: "Oficinas", dotacion: 50, unidad: "L/persona/día" },
  {
    recinto: "Escuelas y Colegios (Externado)",
    dotacion: 50,
    unidad: "L/alumno/día",
  },
  { recinto: "Locales Comerciales", dotacion: 20, unidad: "L/m²/día" },
  { recinto: "Hoteles", dotacion: 150, unidad: "L/cama/día" },
  { recinto: "Hospitales y Clínicas", dotacion: 250, unidad: "L/cama/día" },
];

// 3. Tabla de Medidores de Agua Potable (JMAP) y su capacidad máxima (C)
export interface MedidorJMAP {
  diametroMm: number;
  nombre: string;
  capacidadM3Dia: number; // C en m³/día
}

export const medidoresJMAP: MedidorJMAP[] = [
  { diametroMm: 13, nombre: '13 mm (1/2")', capacidadM3Dia: 3.0 },
  { diametroMm: 19, nombre: '19 mm (3/4")', capacidadM3Dia: 5.0 },
  { diametroMm: 25, nombre: '25 mm (1")', capacidadM3Dia: 7.0 },
  { diametroMm: 32, nombre: '32 mm (1 1/4")', capacidadM3Dia: 10.0 },
  { diametroMm: 40, nombre: '40 mm (1 1/2")', capacidadM3Dia: 20.0 },
  { diametroMm: 50, nombre: '50 mm (2")', capacidadM3Dia: 30.0 },
];

// 4. Tabla Comercial y Técnica de Diámetros Interiores (mm)
export const TUBERIAS_SANITA: TuberiaNormativa[] = [
  // Cobre Clase L
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '1/2"',
    diametroInteriorMm: 13.84,
  },
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '3/4"',
    diametroInteriorMm: 19.94,
  },
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '1"',
    diametroInteriorMm: 26.04,
  },
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '1 1/4"',
    diametroInteriorMm: 32.12,
  },
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '1 1/2"',
    diametroInteriorMm: 38.22,
  },
  {
    material: "Cobre",
    clase: "Clase L",
    diametroNominal: '2"',
    diametroInteriorMm: 50.42,
  },

  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '1/2"',
    diametroInteriorMm: 13.84,
  },
  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '3/4"',
    diametroInteriorMm: 19.94,
  },
  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '1"',
    diametroInteriorMm: 26.04,
  },
  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '1 1/4"',
    diametroInteriorMm: 32.12,
  },
  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '1 1/2"',
    diametroInteriorMm: 38.22,
  },
  {
    material: "Cobre Tipo L",
    clase: "Clase L",
    diametroNominal: '2"',
    diametroInteriorMm: 50.42,
  },

  // Cobre Tipo K
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '1/2"',
    diametroInteriorMm: 13.4,
  },
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '3/4"',
    diametroInteriorMm: 18.92,
  },
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '1"',
    diametroInteriorMm: 25.28,
  },
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '1 1/4"',
    diametroInteriorMm: 31.42,
  },
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '1 1/2"',
    diametroInteriorMm: 37.52,
  },
  {
    material: "Cobre Tipo K",
    clase: "Clase K",
    diametroNominal: '2"',
    diametroInteriorMm: 49.76,
  },

  // PPR (Polipropileno Random PN16 / PN20)
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '20 mm (1/2")',
    diametroInteriorMm: 14.4,
  },
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '25 mm (3/4")',
    diametroInteriorMm: 18.0,
  },
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '32 mm (1")',
    diametroInteriorMm: 23.2,
  },
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '40 mm (1 1/4")',
    diametroInteriorMm: 29.0,
  },
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '50 mm (1 1/2")',
    diametroInteriorMm: 36.2,
  },
  {
    material: "PPR",
    clase: "PN16",
    diametroNominal: '63 mm (2")',
    diametroInteriorMm: 45.8,
  },

  // PEX (Polietileno Reticulado SDR 9)
  {
    material: "PEX",
    clase: "SDR 9",
    diametroNominal: '16 mm (3/8")',
    diametroInteriorMm: 11.6,
  },
  {
    material: "PEX",
    clase: "SDR 9",
    diametroNominal: '20 mm (1/2")',
    diametroInteriorMm: 14.4,
  },
  {
    material: "PEX",
    clase: "SDR 9",
    diametroNominal: '25 mm (3/4")',
    diametroInteriorMm: 18.0,
  },
  {
    material: "PEX",
    clase: "SDR 9",
    diametroNominal: '32 mm (1")',
    diametroInteriorMm: 23.2,
  },

  // PVC Sanitario / Presión
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "20 mm",
    diametroInteriorMm: 17.6,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "25 mm",
    diametroInteriorMm: 22.0,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "32 mm",
    diametroInteriorMm: 28.8,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "40 mm",
    diametroInteriorMm: 36.2,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "50 mm",
    diametroInteriorMm: 45.8,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "75 mm",
    diametroInteriorMm: 70.2,
  },
  {
    material: "PVC",
    clase: "Clase 10",
    diametroNominal: "110 mm",
    diametroInteriorMm: 104.6,
  },

  // PE (Polietileno Alta Densidad PN10)
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "20 mm",
    diametroInteriorMm: 16.0,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "25 mm",
    diametroInteriorMm: 20.4,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "32 mm",
    diametroInteriorMm: 26.2,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "40 mm",
    diametroInteriorMm: 32.6,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "50 mm",
    diametroInteriorMm: 40.8,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "63 mm",
    diametroInteriorMm: 51.4,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "75 mm",
    diametroInteriorMm: 61.2,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "90 mm",
    diametroInteriorMm: 73.6,
  },
  {
    material: "PE",
    clase: "PN10",
    diametroNominal: "110 mm",
    diametroInteriorMm: 90.0,
  },
];

export const diametrosTuberiasAP = TUBERIAS_SANITA;

// 5. Capacidades de Conducción en Tuberías Horizontales de Alcantarillado (RIDDA Anexo N°5 / NCh 2702)
// Fuente confirmada: cálculos normativos ObraPro — valores RIDDA Anexo 5 y 6
// 110mm @3% → 780 UEH (colector principal) | 110mm @2% → 630 UEH
// 160mm @3% → 2300 UEH (proyectos grandes, edificios/colegios)
export const CAPACIDADES_ALCANTARILLADO: CapacidadSewerAnexo[] = [
  // Ø50mm — descarga individual de artefactos (RIDDA Art. 5.2)
  {
    diametroMm: 50,
    pendiente1: 0,
    pendiente2: 3,
    pendiente3: 4,
    pendiente4: 6,
  },
  // Ø75mm — ramales secundarios
  {
    diametroMm: 75,
    pendiente1: 0,
    pendiente2: 15,
    pendiente3: 21,
    pendiente4: 28,
  },
  // Ø110mm — colector domiciliario (RIDDA Anexo 5)
  // @2%: 630 UEH | @3%: 780 UEH (fuente: cálculos normativos ObraPro)
  {
    diametroMm: 110,
    pendiente1: 480,
    pendiente2: 630,
    pendiente3: 780,
    pendiente4: 900,
  },
  // Ø160mm — colector edificios/colegios
  // @3%: 2300 UEH (fuente: cálculos normativos ObraPro)
  {
    diametroMm: 160,
    pendiente1: 1400,
    pendiente2: 1800,
    pendiente3: 2300,
    pendiente4: 2700,
  },
  // Ø200mm — colector urbano (referencia NCh 2702)
  {
    diametroMm: 200,
    pendiente1: 2500,
    pendiente2: 3200,
    pendiente3: 4000,
    pendiente4: 4800,
  },
];

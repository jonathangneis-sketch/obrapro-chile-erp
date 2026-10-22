/**
 * REGULATORY DATA: CHILEAN SANITARY COMPLIANCE (RIDDA & NCh 2485)
 * Version: 2026.1
 */

import { capacidadHorizontalUEH, TABLA_MEDIDORES } from "@/lib/sanitario/ridaa";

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

// 1. Artefactos: gasto instalado QI (RIDAA Anexo N°3, L/min agua fría) y UEH de
// descarga clase 1 (RIDAA Anexo N°5). Corregido con los anexos oficiales del
// DS 50/2002: urinario 6 L/min (no 10) y 1 UEH (pedestal: 3), lavacopas 12 L/min
// y 3 UEH en clase 1. Para otras clases usar `uehArtefacto()` del módulo RIDAA.
export const ARTEFACTOS_SANITA: ArtefactoNormativo[] = [
  { id: "wc", nombre: "Inodoro (WC)", ueh: 3, qi: 10, claseRidda: 1 },
  { id: "lavamanos", nombre: "Lavamanos", ueh: 1, qi: 8, claseRidda: 1 },
  { id: "ducha", nombre: "Ducha (baño lluvia)", ueh: 2, qi: 10, claseRidda: 1 },
  { id: "lavaplatos", nombre: "Lavaplatos", ueh: 3, qi: 12, claseRidda: 1 },
  { id: "tina", nombre: "Tina de Baño", ueh: 3, qi: 15, claseRidda: 1 },
  { id: "lavadero", nombre: "Lavadero", ueh: 3, qi: 15, claseRidda: 1 },
  { id: "urinario", nombre: "Urinario", ueh: 1, qi: 6, claseRidda: 2 },
  { id: "bidet", nombre: "Bidet", ueh: 1, qi: 6, claseRidda: 1 },
  { id: "lavacopas", nombre: "Lavacopas", ueh: 3, qi: 12, claseRidda: 1 },
  { id: "bebedero", nombre: "Bebedero", ueh: 0, qi: 5, claseRidda: 1 },
];

export const gastosInstalacion = ARTEFACTOS_SANITA;

// 2. Tabla de Consumos Diarios (Dotaciones) según tipo de recinto (RIDDA)
export interface DotacionDiaria {
  recinto: string;
  dotacion: number; // L/hab/día o L/unidad/día (mínimo del rango del Anexo 4)
  /** extremo superior del rango del Anexo 4, si lo hay */
  dotacionMax?: number;
  unidad: string;
}

export const dotacionesDiarias: DotacionDiaria[] = [
  // Anexo N°4 RIDAA (valores referenciales; se usa el mínimo del rango y `dotacionMax` el máximo).
  { recinto: "Vivienda Unifamiliar", dotacion: 150, dotacionMax: 450, unidad: "L/hab/día" },
  { recinto: "Vivienda Completa con Jardín", dotacion: 200, dotacionMax: 450, unidad: "L/hab/día" },
  { recinto: "Departamento / Condominio", dotacion: 200, dotacionMax: 300, unidad: "L/hab/día" },
  { recinto: "Edificio de deptos. con arranque único", dotacion: 450, unidad: "L/hab/día" },
  { recinto: "Oficinas", dotacion: 150, unidad: "L/empleado/día" },
  { recinto: "Escuelas y Colegios (Externado)", dotacion: 50, unidad: "L/alumno/día" },
  { recinto: "Escuelas (Medio pupilo)", dotacion: 100, unidad: "L/alumno/día" },
  { recinto: "Escuelas (Internado)", dotacion: 200, unidad: "L/alumno/día" },
  { recinto: "Locales Comerciales", dotacion: 10, unidad: "L/m²/día" },
  { recinto: "Restaurantes y fuentes de soda", dotacion: 40, unidad: "L/m²/día" },
  { recinto: "Hoteles", dotacion: 200, unidad: "L/cama/día" },
  { recinto: "Hospitales y Clínicas", dotacion: 1300, dotacionMax: 2000, unidad: "L/cama/día" },
];

// 3. Tabla de Medidores de Agua Potable (JMAP) y su capacidad máxima (C)
export interface MedidorJMAP {
  diametroMm: number;
  nombre: string;
  capacidadM3Dia: number; // C en m³/día
}

const NOMBRE_MEDIDOR: Record<number, string> = {
  13: '13 mm (1/2")',
  19: '19 mm (3/4")',
  25: '25 mm (1")',
  38: '38 mm (1 1/2")',
};
// Art. 52 c.b RIDAA: la tabla llega hasta 38 mm. Sobre eso rige la ficha del
// fabricante; se deja 50 mm como último escalón referencial.
export const medidoresJMAP: MedidorJMAP[] = [
  ...TABLA_MEDIDORES.map((m) => ({
    diametroMm: m.diametroMm,
    nombre: NOMBRE_MEDIDOR[m.diametroMm] ?? `${m.diametroMm} mm`,
    capacidadM3Dia: m.cM3Dia,
  })),
  { diametroMm: 50, nombre: '50 mm (2") — según fabricante', capacidadM3Dia: 30.0 },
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

// 5. Capacidades de tuberías horizontales de alcantarillado — RIDAA Anexo N°6-B,
// "tuberías principales". Derivadas de la tabla oficial (antes eran cifras
// propias sin respaldo: p. ej. Ø110 a 4 % daba 900 UEH y Ø160 a 3 % 2.300 UEH).
// Los diámetros comerciales se leen contra el nominal RIDAA inmediatamente
// inferior (110 → 100, 160 → 150).
const DIAMETROS_CAPACIDAD = [75, 100, 110, 125, 150, 160, 175, 200, 250, 300];
export const CAPACIDADES_ALCANTARILLADO: CapacidadSewerAnexo[] = DIAMETROS_CAPACIDAD.map(
  (d) => ({
    diametroMm: d,
    pendiente1: capacidadHorizontalUEH(d, 1, "PRINCIPAL").capacidadUEH,
    pendiente2: capacidadHorizontalUEH(d, 2, "PRINCIPAL").capacidadUEH,
    pendiente3: capacidadHorizontalUEH(d, 3, "PRINCIPAL").capacidadUEH,
    pendiente4: capacidadHorizontalUEH(d, 4, "PRINCIPAL").capacidadUEH,
  }),
);

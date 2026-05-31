/**
 * REGULATORY DATA: CHILEAN ELECTRICAL COMPLIANCE (RIC SEC Chile)
 * Centralizes static catalogs for RIC 10, RIC 4, and Conduits
 */

export interface ArtefactoElectrico {
  id: string;
  nombre: string;
  potenciaBaseW: number;
  uso: "Alumbrado" | "Enchufes" | "Fuerza" | "Clima" | "Especial";
}

export interface ConductorElectrico {
  seccionMm2: number;
  capacidadAmp: number; // Iz (Ampacidad máxima según RIC 04 Método de instalación B1/A1 a 30°C)
  material: "Cobre" | "Aluminio";
  tipo: "EVA/NYA" | "RZ1-K" | "H07Z1-K"; // RZ1-K y H07Z1-K son libres de halógenos
  diametroExteriorMm: number; // Para cálculo de sección ocupada en ducto
  isCompliant: boolean; // Flag para compatibilidad RIC 04 (Libre halógenos)
}

export interface CanalizacionElectrica {
  id: string;
  tipo: "PVC" | "EMT" | "FLEXIBLE" | "BANDEJA";
  diametroNominal: string; // e.g. "16mm", "20mm", "1/2\"", "3/4\""
  diametroInteriorMm: number;
}

export interface FactorCorreccionTemperatura {
  tempMin: number;
  tempMax: number;
  factor: number;
}

export interface FactorCorreccionAgrupamiento {
  numConductoresMin: number;
  numConductoresMax: number;
  factor: number;
}

// 1. Factores de Corrección RIC N°4 (Temperatura > 30°C)
export const FACTORES_TEMPERATURA_RIC4: FactorCorreccionTemperatura[] = [
  { tempMin: 31, tempMax: 35, factor: 0.94 },
  { tempMin: 36, tempMax: 40, factor: 0.87 },
  { tempMin: 41, tempMax: 45, factor: 0.79 },
  { tempMin: 46, tempMax: 50, factor: 0.71 },
  { tempMin: 51, tempMax: 55, factor: 0.61 },
  { tempMin: 56, tempMax: 60, factor: 0.50 },
];

// 2. Factores de Corrección RIC N°4 (Por Agrupamiento)
export const FACTORES_AGRUPAMIENTO_RIC4: FactorCorreccionAgrupamiento[] = [
  { numConductoresMin: 4, numConductoresMax: 6, factor: 0.80 },
  { numConductoresMin: 7, numConductoresMax: 9, factor: 0.70 },
  { numConductoresMin: 10, numConductoresMax: 20, factor: 0.50 },
];

// 3. Catálogo de Artefactos Estándar (RIC 10 y Carga Básica)
export const ARTEFACTOS_RIC_10: ArtefactoElectrico[] = [
  { id: "alumbrado_led", nombre: "Centro Alumbrado LED", potenciaBaseW: 100, uso: "Alumbrado" },
  { id: "enchufe_hembra", nombre: "Enchufe Hembra Simple (10A)", potenciaBaseW: 150, uso: "Enchufes" },
  { id: "enchufe_doble", nombre: "Enchufe Hembra Doble (10/16A)", potenciaBaseW: 250, uso: "Enchufes" },
  { id: "ducha_electrica", nombre: "Ducha Eléctrica / Calentador", potenciaBaseW: 3000, uso: "Especial" },
  { id: "cocina_encimera", nombre: "Cocina Encimera Inducción", potenciaBaseW: 4000, uso: "Fuerza" },
  { id: "termo_agua", nombre: "Termo Eléctrico (100L)", potenciaBaseW: 1500, uso: "Especial" },
  { id: "clima_split", nombre: "Climatización Split 9000 BTU", potenciaBaseW: 1200, uso: "Clima" },
  { id: "clima_split_12k", nombre: "Climatización Split 12000 BTU", potenciaBaseW: 1800, uso: "Clima" },
  { id: "motor_trifasico", nombre: "Motor Fuerza General", potenciaBaseW: 2200, uso: "Fuerza" },
];

// 4. Tabla de Ampacidad de Conductores (RIC 04)
export const CONDUCTORES_RIC_4: ConductorElectrico[] = [
  { seccionMm2: 1.5, capacidadAmp: 15, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 3.0, isCompliant: false },
  { seccionMm2: 2.5, capacidadAmp: 20, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 3.6, isCompliant: false },
  { seccionMm2: 4.0, capacidadAmp: 27, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 4.2, isCompliant: false },
  { seccionMm2: 6.0, capacidadAmp: 36, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 4.8, isCompliant: false },
  { seccionMm2: 10.0, capacidadAmp: 50, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 6.0, isCompliant: false },
  { seccionMm2: 16.0, capacidadAmp: 66, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 7.2, isCompliant: false },
  { seccionMm2: 25.0, capacidadAmp: 87, material: "Cobre", tipo: "EVA/NYA", diametroExteriorMm: 9.0, isCompliant: false },
  
  // Cables libres de halógenos obligatorios en Locales de Reunión o Alimentadores (RIC 04 / RIC 10)
  { seccionMm2: 1.5, capacidadAmp: 15, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 3.2, isCompliant: true },
  { seccionMm2: 2.5, capacidadAmp: 20, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 3.8, isCompliant: true },
  { seccionMm2: 4.0, capacidadAmp: 27, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 4.4, isCompliant: true },
  { seccionMm2: 6.0, capacidadAmp: 36, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 5.0, isCompliant: true },
  { seccionMm2: 10.0, capacidadAmp: 50, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 6.2, isCompliant: true },
  { seccionMm2: 16.0, capacidadAmp: 66, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 7.4, isCompliant: true },
  { seccionMm2: 25.0, capacidadAmp: 87, material: "Cobre", tipo: "RZ1-K", diametroExteriorMm: 9.2, isCompliant: true },
  
  // H07Z1-K
  { seccionMm2: 1.5, capacidadAmp: 15, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 3.1, isCompliant: true },
  { seccionMm2: 2.5, capacidadAmp: 20, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 3.7, isCompliant: true },
  { seccionMm2: 4.0, capacidadAmp: 27, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 4.3, isCompliant: true },
  { seccionMm2: 6.0, capacidadAmp: 36, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 4.9, isCompliant: true },
  { seccionMm2: 10.0, capacidadAmp: 50, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 6.1, isCompliant: true },
  { seccionMm2: 16.0, capacidadAmp: 66, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 7.3, isCompliant: true },
  { seccionMm2: 25.0, capacidadAmp: 87, material: "Cobre", tipo: "H07Z1-K", diametroExteriorMm: 9.1, isCompliant: true },
];

// 5. Catálogo de Canalizaciones / Conduit
export const CANALIZACIONES_RIC: CanalizacionElectrica[] = [
  { id: "pvc_16", tipo: "PVC", diametroNominal: "16 mm", diametroInteriorMm: 13.0 },
  { id: "pvc_20", tipo: "PVC", diametroNominal: "20 mm", diametroInteriorMm: 16.8 },
  { id: "pvc_25", tipo: "PVC", diametroNominal: "25 mm", diametroInteriorMm: 21.6 },
  { id: "pvc_32", tipo: "PVC", diametroNominal: "32 mm", diametroInteriorMm: 28.0 },
  
  { id: "emt_12", tipo: "EMT", diametroNominal: "1/2\"", diametroInteriorMm: 15.8 },
  { id: "emt_34", tipo: "EMT", diametroNominal: "3/4\"", diametroInteriorMm: 20.9 },
  { id: "emt_1", tipo: "EMT", diametroNominal: "1\"", diametroInteriorMm: 26.6 },
  { id: "emt_114", tipo: "EMT", diametroNominal: "1 1/4\"", diametroInteriorMm: 35.1 },
];

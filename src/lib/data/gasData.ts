/**
 * REGULATORY DATA ACCORDING TO DECRETO 66 (DS66 SEC CHILE)
 * Lógica de Vaporización de GLP, Cañerías de Gas y Parámetros Térmicos
 */

export interface ComunaGas {
  nombre: string;
  temperaturaDiseno: number; // °C
}

export interface PipeDiameter {
  material: "Cobre Tipo L" | "Cobre Tipo K" | "Acero Sch 40" | "PE SDR 11";
  nominal: string;
  exteriorMm: number;
  interiorMm: number;
}

export interface VaporizationRate {
  tipo: "Cilindro 45kg" | "Tanque 120kg" | "Tanque 500kg" | "Tanque 1000kg";
  rates: { [temperatura: number]: number }; // temperatura -> kg/h
}

export interface ApplianceGas {
  tipo: string;
  potenciaKw: number;
}

export const TEMPERATURAS_COMUNA: Record<string, number> = {
  Santiago: 15,
  Valparaíso: 15,
  Concepción: 12,
  Temuco: 10,
  Valdivia: 10,
  "Puerto Montt": 8,
  "Punta Arenas": 5,
  Antofagasta: 18,
  Calama: 12,
  Iquique: 20,
  Copiapó: 18,
  "La Serena": 15,
  Rancagua: 12,
  Talca: 12,
  Chillán: 10,
  Coyhaique: 5,
  Arica: 20,
  Osorno: 8,
  Castro: 8,
};

export const DIAMETROS_CANERIAS: PipeDiameter[] = [
  // Cobre Tipo L (NCh396)
  {
    material: "Cobre Tipo L",
    nominal: '3/8"',
    exteriorMm: 12.7,
    interiorMm: 11.18,
  },
  {
    material: "Cobre Tipo L",
    nominal: '1/2"',
    exteriorMm: 15.88,
    interiorMm: 13.84,
  },
  {
    material: "Cobre Tipo L",
    nominal: '3/4"',
    exteriorMm: 22.22,
    interiorMm: 19.94,
  },
  {
    material: "Cobre Tipo L",
    nominal: '1"',
    exteriorMm: 28.58,
    interiorMm: 26.04,
  },
  {
    material: "Cobre Tipo L",
    nominal: '1-1/4"',
    exteriorMm: 34.92,
    interiorMm: 32.13,
  },
  {
    material: "Cobre Tipo L",
    nominal: '1-1/2"',
    exteriorMm: 41.28,
    interiorMm: 38.22,
  },
  {
    material: "Cobre Tipo L",
    nominal: '2"',
    exteriorMm: 53.98,
    interiorMm: 50.42,
  },

  // Cobre Tipo K
  {
    material: "Cobre Tipo K",
    nominal: '3/8"',
    exteriorMm: 12.7,
    interiorMm: 10.22,
  },
  {
    material: "Cobre Tipo K",
    nominal: '1/2"',
    exteriorMm: 15.88,
    interiorMm: 13.4,
  },
  {
    material: "Cobre Tipo K",
    nominal: '3/4"',
    exteriorMm: 22.22,
    interiorMm: 18.92,
  },
  {
    material: "Cobre Tipo K",
    nominal: '1"',
    exteriorMm: 28.58,
    interiorMm: 25.28,
  },
  {
    material: "Cobre Tipo K",
    nominal: '1-1/4"',
    exteriorMm: 34.92,
    interiorMm: 31.5,
  },
  {
    material: "Cobre Tipo K",
    nominal: '1-1/2"',
    exteriorMm: 41.28,
    interiorMm: 37.62,
  },
  {
    material: "Cobre Tipo K",
    nominal: '2"',
    exteriorMm: 53.98,
    interiorMm: 49.76,
  },

  // Acero Sch 40 (ASTM A53)
  {
    material: "Acero Sch 40",
    nominal: '1/2"',
    exteriorMm: 21.3,
    interiorMm: 15.8,
  },
  {
    material: "Acero Sch 40",
    nominal: '3/4"',
    exteriorMm: 26.7,
    interiorMm: 20.93,
  },
  {
    material: "Acero Sch 40",
    nominal: '1"',
    exteriorMm: 33.4,
    interiorMm: 26.64,
  },
  {
    material: "Acero Sch 40",
    nominal: '1-1/4"',
    exteriorMm: 42.2,
    interiorMm: 35.08,
  },
  {
    material: "Acero Sch 40",
    nominal: '1-1/2"',
    exteriorMm: 48.3,
    interiorMm: 40.9,
  },
  {
    material: "Acero Sch 40",
    nominal: '2"',
    exteriorMm: 60.3,
    interiorMm: 52.5,
  },

  // PE (Polietileno PE80/PE100 SDR 11) - Solo subterráneo exterior
  {
    material: "PE SDR 11",
    nominal: "20mm",
    exteriorMm: 20.0,
    interiorMm: 16.0,
  },
  {
    material: "PE SDR 11",
    nominal: "25mm",
    exteriorMm: 25.0,
    interiorMm: 20.4,
  },
  {
    material: "PE SDR 11",
    nominal: "32mm",
    exteriorMm: 32.0,
    interiorMm: 26.2,
  },
  {
    material: "PE SDR 11",
    nominal: "40mm",
    exteriorMm: 40.0,
    interiorMm: 32.6,
  },
  {
    material: "PE SDR 11",
    nominal: "50mm",
    exteriorMm: 50.0,
    interiorMm: 40.8,
  },
  {
    material: "PE SDR 11",
    nominal: "63mm",
    exteriorMm: 63.0,
    interiorMm: 51.4,
  },
];

export const VAPORIZACION_GLP: VaporizationRate[] = [
  {
    tipo: "Cilindro 45kg",
    rates: {
      5: 0.8,
      8: 0.9,
      10: 1.0,
      12: 1.1,
      15: 1.2,
      18: 1.35,
      20: 1.5,
    },
  },
  {
    tipo: "Tanque 120kg",
    rates: {
      5: 2.2,
      8: 2.5,
      10: 2.8,
      12: 3.1,
      15: 3.5,
      18: 3.9,
      20: 4.2,
    },
  },
  {
    tipo: "Tanque 500kg",
    rates: {
      5: 6.5,
      8: 7.2,
      10: 8.0,
      12: 8.8,
      15: 9.6,
      18: 10.8,
      20: 12.0,
    },
  },
  {
    tipo: "Tanque 1000kg",
    rates: {
      5: 11.5,
      8: 13.0,
      10: 14.5,
      12: 16.0,
      15: 18.0,
      18: 20.0,
      20: 22.0,
    },
  },
];

export const ARTEFACTOS_DEFAULT_GAS: Record<string, number> = {
  "Cocina 4 Platos": 10.0,
  "Calefón 10L/min": 20.0,
  "Calefón 13L/min": 26.0,
  "Calefón 16L/min": 32.0,
  "Caldera Mural (Calefacción + ACS)": 24.0,
  "Estufa Mural de Tiro Balanceado": 4.2,
  "Horno Industrial Gastronómico": 15.0,
};

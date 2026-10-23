/**
 * DS 66 — tablas de GLP transcritas desde GasCalc (documento de estudio del usuario).
 *
 * ⚠ NO CONTRASTADAS. El DS 66 remite estas tablas al Diario Oficial del 19-07-2007
 * (págs. 37-38) y el texto de la BCN no las trae; esta transcripción viene de una
 * aplicación de estudio y no se ha confrontado con el original. Mientras
 * `TABLAS_GLP_CONTRASTADAS` sea `false`, ningún resultado
 * calculado con ellas puede presentarse como cumplimiento: es una ESTIMACIÓN DE
 * REFERENCIA. Cuando alguien tenga las páginas a la vista, se contrasta tabla por
 * tabla, se anota quién y cuándo, y recién ahí se cambia la bandera de esa tabla.
 *
 * Archivo generado a partir de gascalc.html (constantes COMUNAS, ARTEFACTOS, RV, CMD,
 * DISTANCIAS). No editar valores a mano sin la fuente a la vista.
 */

export type FrecuenciaConsumo = "intermitente" | "continuo";
export type NivelConsumo = "Bajo" | "Medio" | "Alto";
export type CapacidadCilindroKg = 15 | 45;

export interface EstadoTablaGLP {
  /** Tabla del DS 66 a la que corresponde. */
  tabla: string;
  contrastada: boolean;
  /** Quién y cuándo la contrastó contra el Diario Oficial (vacío mientras no). */
  contrastadaPor?: string;
  fuente: string;
}

export const ESTADO_TABLAS_GLP: Record<
  "XVI" | "XVII" | "XVIII" | "XIX" | "temperaturas" | "f7",
  EstadoTablaGLP
> = {
  XVI: {
    tabla: "Tabla XVI — Nivel de consumo según superficie construida (63.1)",
    contrastada: false,
    fuente: "GasCalc; Diario Oficial 19-07-2007 pág. 37 (imagen)",
  },
  XVII: {
    tabla: "Tabla XVII — Consumo diario kW/día (63.2)",
    contrastada: false,
    fuente: "GasCalc; Diario Oficial 19-07-2007 pág. 37 (imagen)",
  },
  XVIII: {
    tabla: "Tabla XVIII — Razón de vaporización kW/h (63.3.1)",
    contrastada: false,
    fuente: "GasCalc; Diario Oficial 19-07-2007 pág. 37 (imagen)",
  },
  XIX: {
    tabla: "Tabla XIX — Distancias mínimas de seguridad (Art. 65)",
    contrastada: false,
    fuente: "GasCalc; Diario Oficial 19-07-2007 pág. 38 (imagen)",
  },
  temperaturas: {
    tabla:
      "Temperatura de cálculo por comuna (63.3.3: mínima del mes más frío + 5 °C, NCh1079)",
    contrastada: false,
    fuente: "GasCalc; tabla de comunas del DS 66 (imagen)",
  },
  f7: {
    tabla: "Fórmula f.7 — N = consumo diario × 0,032",
    contrastada: false,
    fuente: "GasCalc; texto de f.7 remitido al Diario Oficial pág. 38",
  },
};

/** `true` sólo si TODAS las tablas usadas por el dimensionamiento están contrastadas. */
export const TABLAS_GLP_CONTRASTADAS = Object.values(ESTADO_TABLAS_GLP).every(
  (t) => t.contrastada,
);

/** Factor de la fórmula f.7: N cilindros en servicio = consumo diario (kW/día) × 0,032. NO contrastado. */
export const FACTOR_F7_CONSUMO_DIARIO = 0.032;

/** Tabla XVI — límites de nivel de consumo por superficie construida (m²): < 50 Bajo; 50–75 Medio; > 75 Alto. NO contrastada. */
export const UMBRAL_NIVEL_BAJO_M2 = 50;
export const UMBRAL_NIVEL_MEDIO_M2 = 75;

/** Temperatura de cálculo (°C) por comuna o localidad (63.3.3). */
export const TEMPERATURA_CALCULO_COMUNA: Readonly<Record<string, number>> = {
  Ancud: -5,
  Antofagasta: 10,
  Arauco: 0,
  Arica: 10,
  Aysen: -5,
  Balmaceda: -20,
  Baquedano: 10,
  Batuco: 5,
  Buin: 5,
  Calama: -5,
  Caldera: 10,
  "Calera de tango": 5,
  Castro: -5,
  Catalina: 10,
  Cauquenes: 0,
  Cerrillos: 5,
  "Cerro Navia": 5,
  Colina: 5,
  Combarbalá: 5,
  Concepción: 0,
  Conchalí: 5,
  Constitución: 5,
  Copiapó: 5,
  Coquimbo: 5,
  Coronel: 0,
  Coyaique: 5,
  Curacaví: 5,
  Curico: 0,
  chanco: 5,
  Chañaral: 10,
  Chillán: 0,
  "El Bosque": 5,
  "El Monte": 5,
  "El Teniente": -15,
  "Estación Central": 5,
  Farellones: -20,
  Huara: 10,
  Huasco: 10,
  Huechuraba: 5,
  Illapel: 5,
  Independencia: 5,
  Iquique: 10,
  "Isla Juan Fernandez": 10,
  "Isla de Maipo": 5,
  "Isla de Pascua": 10,
  "La Cisterna": 5,
  "La Florida": 5,
  "La Granja": 5,
  "La Pintana": 5,
  "La Reina": 0,
  "La Serena": 5,
  Lampa: 5,
  "Las Condes": 0,
  Lebu: 0,
  Linares: 0,
  "Lo Barnechea": 0,
  "Lo Espejo": 5,
  "Lo Prado": 5,
  Lonquimay: -15,
  "Los Andes": 0,
  "Los Vilos": 5,
  Macul: 0,
  Maipú: 5,
  Malloco: 5,
  "María Pinto": 5,
  "María Elena": 10,
  Melipilla: 5,
  Ñuñoa: 5,
  Ovalle: 5,
  Paine: 5,
  "Pedro Aguirre Cerda": 5,
  Peñaflor: 5,
  Peñalolen: 0,
  Pichilemu: 5,
  Pirque: 0,
  Pisagua: 10,
  Potrerillos: -15,
  "Pozo Almonte": 10,
  Providencia: 5,
  Pudahuel: 5,
  "Pueblo Hundido": 5,
  "Puente Alto": 0,
  "Puerto Montt": 0,
  "Puerto Natales": -5,
  "Punta Arenas": -5,
  Quilicura: 5,
  Quillagua: 10,
  "Quinta Normal": 5,
  Quintero: 0,
  Rancagua: 0,
  Recoleta: 5,
  Refresco: 10,
  Renca: 5,
  "San Antonio": 5,
  "San Bernando": 5,
  "San Felipe": 5,
  "San Joaquím": 5,
  "San José de Maipo": 0,
  "San Miguel": 5,
  "San Pedro (Stgo.)": 5,
  "San Ramón": 5,
  Santiago: 5,
  Talca: 0,
  Taltal: 10,
  Tocopilla: 10,
  Tomé: 0,
  Talcahuano: 0,
  Talagante: 5,
  "Til - Til": 5,
  Valdivia: 0,
  Valparaíso: 5,
  Vallenar: 5,
  Vicuña: 5,
  "Viña del Mar": 5,
  Vitacura: 0,
};

/** Artefactos de referencia con su potencia nominal. La potencia real debe tomarse de la placa del artefacto certificado. */
export const ARTEFACTOS_GLP_REFERENCIA: Readonly<
  Record<
    string,
    { kw: number; mcalH: number; clase: "estufa" | "calefon" | "cocina" | null }
  >
> = {
  Cocina: {
    kw: 9.3,
    mcalH: 8,
    clase: "cocina",
  },
  Encimera: {
    kw: 4.7,
    mcalH: 4,
    clase: null,
  },
  Horno: {
    kw: 5.8,
    mcalH: 5,
    clase: null,
  },
  "Calefón 5 (l/min)": {
    kw: 13,
    mcalH: 11,
    clase: "calefon",
  },
  "Calefón 10 (l/min)": {
    kw: 23,
    mcalH: 20,
    clase: "calefon",
  },
  "Calefón 13 (l/min)": {
    kw: 30,
    mcalH: 26,
    clase: "calefon",
  },
  "Calefón 16 (l/min)": {
    kw: 35,
    mcalH: 30,
    clase: "calefon",
  },
  "Termo 130 (l)": {
    kw: 10.5,
    mcalH: 9,
    clase: "calefon",
  },
  "Termo 200 (l)": {
    kw: 10.5,
    mcalH: 9,
    clase: "calefon",
  },
  "Termo 260 (l)": {
    kw: 14,
    mcalH: 12,
    clase: "calefon",
  },
  "Termo 330 (l)": {
    kw: 14,
    mcalH: 12,
    clase: "calefon",
  },
  "Estufa Mural chica": {
    kw: 3.5,
    mcalH: 3,
    clase: "estufa",
  },
  "Estufa Mural grande": {
    kw: 5.8,
    mcalH: 5,
    clase: "estufa",
  },
  "Estufa Ambiental": {
    kw: 14,
    mcalH: 12,
    clase: "estufa",
  },
  "Secadora de ropa": {
    kw: 20,
    mcalH: 17,
    clase: null,
  },
};

/** Tabla XVIII — razón de vaporización (kW/h) por frecuencia, temperatura (°C) y capacidad del cilindro (kg). */
export const RAZON_VAPORIZACION_KWH: Readonly<
  Record<
    FrecuenciaConsumo,
    Readonly<Record<string, Readonly<Record<CapacidadCilindroKg, number>>>>
  >
> = {
  intermitente: {
    "0": {
      "15": 16,
      "45": 34,
    },
    "5": {
      "15": 17,
      "45": 37,
    },
    "10": {
      "15": 19,
      "45": 41,
    },
    "15": {
      "15": 20,
      "45": 44,
    },
    "-5": {
      "15": 15,
      "45": 30,
    },
    "-10": {
      "15": 14,
      "45": 28,
    },
    "-15": {
      "15": 12,
      "45": 23,
    },
    "-20": {
      "15": 9,
      "45": 17,
    },
  },
  continuo: {
    "0": {
      "15": 13,
      "45": 28,
    },
    "5": {
      "15": 14,
      "45": 31,
    },
    "10": {
      "15": 16,
      "45": 35,
    },
    "15": {
      "15": 17,
      "45": 38,
    },
    "-5": {
      "15": 12,
      "45": 24,
    },
    "-10": {
      "15": 10,
      "45": 21,
    },
    "-15": {
      "15": 8,
      "45": 16,
    },
    "-20": {
      "15": 6,
      "45": 10,
    },
  },
};

export interface FilaConsumoDiario {
  estufas: number;
  calefones: number;
  cocinas: number;
  kwDia: number;
}

/** Tabla XVII — consumo diario (kW/día) por nivel, temperatura (°C) y combinación de artefactos. */
export const CONSUMO_DIARIO_KW_DIA: Readonly<
  Record<NivelConsumo, Readonly<Record<string, readonly FilaConsumoDiario[]>>>
> = {
  Bajo: {
    "0": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 10.5,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 17.4,
      },
    ],
    "5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 3.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 3.5,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 8.1,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 11.6,
      },
    ],
    "10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 1.7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 2.3,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 3.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 7.6,
      },
    ],
    "-5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 10.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 10.5,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
    ],
    "-10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 10.5,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 24.4,
      },
    ],
    "-15": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 17.4,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 10.5,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 27.9,
      },
    ],
    "-20": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 10.5,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 31.4,
      },
    ],
  },
  Medio: {
    "0": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 41.9,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 27.9,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 48.8,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 52.3,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 59.3,
      },
    ],
    "5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 10.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 10.5,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 5.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 16.3,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 26.7,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 21.5,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 32,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 32,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 37.2,
      },
    ],
    "10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 3.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 4.6,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 11.6,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 15.1,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 15.1,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 18.6,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 16.9,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 20.4,
      },
    ],
    "-5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 31.4,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 52.3,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 27.9,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 59.3,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 68,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 75,
      },
    ],
    "-10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 41.9,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 62.8,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 27.9,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 69.8,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 83.7,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 90.7,
      },
    ],
    "-15": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 52.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 73.3,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 27.9,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 80.2,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 99.4,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 106.4,
      },
    ],
    "-20": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 62.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 83.7,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 27.9,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 90.7,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 108.2,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 115.1,
      },
    ],
  },
  Alto: {
    "0": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 27.9,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 9.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 30.2,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 58.2,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 40.7,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 68.6,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 72.1,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 82.6,
      },
    ],
    "5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 14,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 8.1,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 25.7,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 36,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 29.1,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 43,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 43,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 50,
      },
    ],
    "10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 3.5,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 14,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 17.4,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 17.4,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 20.9,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 19.2,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 22.7,
      },
    ],
    "-5": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 41.9,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 9.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 30.2,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 72.1,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 40.7,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 96.1,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 93,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 103.5,
      },
    ],
    "-10": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 55.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 9.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 30.2,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 86.1,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 40.7,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 96.5,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 114,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 124.4,
      },
    ],
    "-15": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 69.8,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 9.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 30.2,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 100,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 40.7,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 110.5,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 134.9,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 145.4,
      },
    ],
    "-20": [
      {
        estufas: 1,
        calefones: 0,
        cocinas: 0,
        kwDia: 83.7,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 0,
        kwDia: 20.9,
      },
      {
        estufas: 0,
        calefones: 0,
        cocinas: 1,
        kwDia: 9.3,
      },
      {
        estufas: 0,
        calefones: 1,
        cocinas: 1,
        kwDia: 30.2,
      },
      {
        estufas: 1,
        calefones: 1,
        cocinas: 1,
        kwDia: 114,
      },
      {
        estufas: 0,
        calefones: 2,
        cocinas: 1,
        kwDia: 40.7,
      },
      {
        estufas: 1,
        calefones: 2,
        cocinas: 1,
        kwDia: 124.4,
      },
      {
        estufas: 2,
        calefones: 1,
        cocinas: 1,
        kwDia: 155.8,
      },
      {
        estufas: 2,
        calefones: 2,
        cocinas: 1,
        kwDia: 166.3,
      },
    ],
  },
};

export interface BandaDistanciasGLP {
  cilindrosDesde: number;
  cilindrosHasta: number;
  aberturasM: number;
  conductoresMenor380VM: number;
  conductoresMayorIgual380VM: number;
  camarasViasM: number;
  chispasM: number;
}

/** Tabla XIX — distancias mínimas de seguridad por rango de cilindros. NO contrastada. */
export const DISTANCIAS_SEGURIDAD_GLP: readonly BandaDistanciasGLP[] = [
  {
    cilindrosDesde: 0,
    cilindrosHasta: 2,
    aberturasM: 1,
    conductoresMenor380VM: 0.3,
    conductoresMayorIgual380VM: 2,
    camarasViasM: 1,
    chispasM: 1,
  },
  {
    cilindrosDesde: 2,
    cilindrosHasta: 4,
    aberturasM: 2,
    conductoresMenor380VM: 0.3,
    conductoresMayorIgual380VM: 2,
    camarasViasM: 1,
    chispasM: 2,
  },
  {
    cilindrosDesde: 4,
    cilindrosHasta: 8,
    aberturasM: 3,
    conductoresMenor380VM: 0.5,
    conductoresMayorIgual380VM: 4,
    camarasViasM: 2,
    chispasM: 2,
  },
  {
    cilindrosDesde: 8,
    cilindrosHasta: 12,
    aberturasM: 3,
    conductoresMenor380VM: 0.5,
    conductoresMayorIgual380VM: 4,
    camarasViasM: 2,
    chispasM: 2,
  },
];

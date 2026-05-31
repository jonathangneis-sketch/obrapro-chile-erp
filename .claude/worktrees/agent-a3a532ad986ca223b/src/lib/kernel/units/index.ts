/**
 * Unidades de medida estandarizadas para el sistema de ingeniería.
 */

export const UNITS = {
  LONGITUD: "m",
  AREA: "m2",
  VOLUMEN: "m3",
  PESO: "kg",
  TIEMPO: "hr",
  POTENCIA_E: "W",
  POTENCIA_T: "kW",
  CAUDAL: "L/s",
  PRESION: "bar",
  MONEDA: "CLP",
  PORCENTAJE: "%",
} as const;

export type StandardUnit = typeof UNITS[keyof typeof UNITS];

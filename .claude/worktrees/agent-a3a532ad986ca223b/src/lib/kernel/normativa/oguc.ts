/**
 * OGUC - Ordenanza General de Urbanismo y Construcciones
 * Artículo 4.1.10 - Exigencias de acondicionamiento térmico.
 */

export const OGUC_TABLES = {
  ZONAS_TERMICAS: [
    { zona: 1, techumbreU: 0.84, murosU: 4.0, pisosU: 0.87 },
    { zona: 2, techumbreU: 0.60, murosU: 3.0, pisosU: 0.70 },
    { zona: 3, techumbreU: 0.47, murosU: 1.9, pisosU: 0.60 },
    { zona: 4, techumbreU: 0.38, murosU: 1.7, pisosU: 0.50 },
    { zona: 5, techumbreU: 0.33, murosU: 1.6, pisosU: 0.40 },
    { zona: 6, techumbreU: 0.28, murosU: 1.1, pisosU: 0.35 },
    { zona: 7, techumbreU: 0.25, murosU: 0.6, pisosU: 0.32 },
    { zona: 8, techumbreU: 0.22, murosU: 0.5, pisosU: 0.30 },
    { zona: 9, techumbreU: 0.20, murosU: 0.4, pisosU: 0.28 },
  ],
  LAMBDA_MATERIALES: {
    LANA_VIDRIO: 0.04,
    EPS: 0.037,
    POLIURETANO: 0.025,
    MADERA: 0.13,
    HORMIGON: 1.63,
  }
} as const;

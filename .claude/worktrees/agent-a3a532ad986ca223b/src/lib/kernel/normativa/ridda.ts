/**
 * RIDDA - Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado
 * Decreto Supremo MOP N° 1098/2005.
 */

export const RIDDA_TABLES = {
  ARTEFACTOS: [
    { id: 'wc_est', nombre: 'WC c/Estanque', ueh: 3, diamMin: 110 },
    { id: 'wc_val', nombre: 'WC c/Válvula', ueh: 6, diamMin: 110 },
    { id: 'lo', nombre: 'Lavamanos', ueh: 1, diamMin: 40 },
    { id: 'do', nombre: 'Ducha', ueh: 2, diamMin: 50 },
    { id: 'lp', nombre: 'Lavaplatos', ueh: 3, diamMin: 50 },
  ],
  CAPACIDAD_RAMALES: [
    { diam: 40, p3: 2, p4: 2 },
    { diam: 50, p3: 6, p4: 8 },
    { diam: 75, p3: 20, p4: 24 },
    { diam: 110, p1: 160, p2: 210, p3: 250, p4: 300 },
    { diam: 160, p1: 620, p2: 850, p3: 1050, p4: 1300 },
    { diam: 200, p1: 1400, p2: 1900, p3: 2300, p4: 2800 },
  ],
  DIAMETROS_COMERCIALES: [40, 50, 75, 110, 160, 200],
  PENDIENTES_LIMITES: {
    MIN_SMALL: 3, // 3% para Ø <= 100mm
    MIN_LARGE: 1, // 1% para Ø >= 110mm
    MAX: 15,      // 15% límite general de diseño (referencial)
  }
} as const;

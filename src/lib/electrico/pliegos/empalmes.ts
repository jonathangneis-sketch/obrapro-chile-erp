/**
 * RIC N°01 — Anexo 1.3: tipos de empalme de baja tensión y potencias
 * estandarizadas (monofásicos y trifásicos).
 *
 * `kw` = potencia nominal o a contratar; `kva` = potencia máxima del empalme.
 */

export interface EmpalmeNormalizado {
  amp: number;
  kw: number;
  kva: number;
  /** Tipo normalizado de la columna «Tipo de empalme» (aéreo / subterráneo). */
  tipo?: string;
}

export const EMPALMES_MONOFASICOS: EmpalmeNormalizado[] = [
  { amp: 6, kw: 1, kva: 1.3, tipo: "A-6 / S-6" },
  { amp: 10, kw: 2, kva: 2.2, tipo: "A-6 / S-6" },
  { amp: 16, kw: 3, kva: 3.5, tipo: "A-6 / S-6" },
  { amp: 20, kw: 4, kva: 4.4, tipo: "A-6 / S-6" },
  { amp: 25, kw: 5, kva: 5.5, tipo: "A-6 / S-6" },
  { amp: 30, kw: 6, kva: 6.6, tipo: "A-6 / S-6" },
  { amp: 32, kw: 6.5, kva: 7.0, tipo: "A-9 / S-9" },
  { amp: 35, kw: 7, kva: 7.7, tipo: "A-9 / S-9" },
  { amp: 40, kw: 8, kva: 8.8, tipo: "A-9 / S-9" },
  { amp: 50, kw: 10, kva: 11, tipo: "A-16 / S-16" },
  { amp: 63, kw: 13, kva: 13.8, tipo: "A-16 / S-16" },
];

export const EMPALMES_TRIFASICOS: EmpalmeNormalizado[] = [
  { amp: 6, kw: 3.6, kva: 3.95 },
  { amp: 10, kw: 6, kva: 6.58 },
  { amp: 16, kw: 9.7, kva: 10.53, tipo: "A-16" },
  { amp: 20, kw: 12, kva: 13.16, tipo: "AR-18 / S-18 / SR-18" },
  { amp: 25, kw: 15, kva: 16.45, tipo: "AR-18 / S-18 / SR-18" },
  { amp: 30, kw: 18, kva: 19.75, tipo: "A-27 / AR-27" },
  { amp: 32, kw: 19, kva: 21.06, tipo: "S-27 / SR-27" },
  { amp: 35, kw: 21, kva: 23.04 },
  { amp: 40, kw: 24, kva: 26.33 },
  { amp: 50, kw: 30, kva: 32.91 },
  { amp: 63, kw: 38, kva: 41.47, tipo: "AR-48 / SR-48" },
  { amp: 80, kw: 48, kva: 52.65, tipo: "AR-48 / SR-48" },
  { amp: 90, kw: 55, kva: 59.24, tipo: "AR-75 / SR-75" },
  { amp: 100, kw: 61, kva: 65.82, tipo: "AR-75 / SR-75" },
  { amp: 125, kw: 76, kva: 82.27, tipo: "AR-100 / SR-100" },
  { amp: 150, kw: 91, kva: 98.7, tipo: "AR-150 / SR-150" },
  { amp: 160, kw: 97, kva: 105.31, tipo: "AR-150 / SR-150" },
  { amp: 200, kw: 122, kva: 131.64, tipo: "AR-225 / SR-225" },
  { amp: 225, kw: 137, kva: 148.1, tipo: "AR-225 / SR-225" },
  { amp: 250, kw: 153, kva: 164.54, tipo: "AR-250 / SR-250" },
  { amp: 320, kw: 195, kva: 210.62, tipo: "AR-350 / SR-350" },
  { amp: 350, kw: 214, kva: 230.4, tipo: "AR-350 / SR-350" },
  { amp: 400, kw: 244, kva: 263.27, tipo: "AR-750 / SR-750" },
  { amp: 450, kw: 275, kva: 296.2, tipo: "AR-750 / SR-750" },
  { amp: 500, kw: 306, kva: 329.09, tipo: "AR-750 / SR-750" },
  { amp: 630, kw: 385, kva: 414.65, tipo: "AR-750 / SR-750" },
  { amp: 800, kw: 489, kva: 526.54, tipo: "AR-750 / SR-750" },
  { amp: 1000, kw: 612, kva: 658.18, tipo: "AR-750 / SR-750" },
];

/** Potencia máxima de un empalme monofásico normalizado: 63 A / 13 kW. */
export const EMPALME_MONO_MAX_KW = 13;
/** Mayor empalme trifásico normalizado: 1000 A / 612 kW. */
export const EMPALME_TRI_MAX_KW = 612;

export interface SeleccionEmpalme {
  empalme: EmpalmeNormalizado;
  fases: 1 | 3;
  /** true si la demanda supera el mayor empalme normalizado de baja tensión. */
  excedeBajaTension: boolean;
}

/**
 * Menor empalme normalizado cuya potencia nominal cubre la demanda (kW).
 * Si el monofásico no alcanza (> 13 kW) o se pide trifásico, usa el trifásico.
 * Sobre 612 kW devuelve el mayor y marca `excedeBajaTension` (corresponde
 * empalme en media tensión, RIC N°13/N°16).
 */
export function seleccionarEmpalme(
  demandaKw: number,
  fasesPreferidas: 1 | 3 = 1,
): SeleccionEmpalme {
  if (fasesPreferidas === 1 && demandaKw <= EMPALME_MONO_MAX_KW) {
    const e =
      EMPALMES_MONOFASICOS.find((x) => x.kw >= demandaKw) ??
      EMPALMES_MONOFASICOS[EMPALMES_MONOFASICOS.length - 1];
    return { empalme: e, fases: 1, excedeBajaTension: false };
  }
  const e = EMPALMES_TRIFASICOS.find((x) => x.kw >= demandaKw);
  return {
    empalme: e ?? EMPALMES_TRIFASICOS[EMPALMES_TRIFASICOS.length - 1],
    fases: 3,
    excedeBajaTension: !e,
  };
}

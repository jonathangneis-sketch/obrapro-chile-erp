/**
 * RIC N°05 y N°06 — puesta a tierra y protección contra contactos indirectos.
 */

/** RIC N°05, 5.8 — tensión de seguridad (CA) en volts. */
export function tensionSeguridadV(lugar: "SECO" | "HUMEDO_O_MOJADO"): number {
  return lugar === "SECO" ? 50 : 24;
}

/** RIC N°05, Tabla 5.1 — tiempo máximo de interrupción (s) en CA. */
export function tiempoMaxInterrupcionS(u0V: number): number {
  if (u0V <= 220) return 0.4;
  if (u0V <= 380) return 0.2;
  return 0.1;
}

/** RIC N°06, 7.3: R_TP ≤ V_S / I_0 (I_0: corriente de operación de la protección). */
export function resistenciaProteccionMaxOhm(vSeguridadV: number, i0A: number): number {
  return i0A > 0 ? vSeguridadV / i0A : 0;
}

/** Resistencia máxima de tierra de protección con diferencial de sensibilidad IΔn (A). */
export function resistenciaMaxConDiferencialOhm(lugar: "SECO" | "HUMEDO_O_MOJADO", sensibilidadA: number): number {
  return resistenciaProteccionMaxOhm(tensionSeguridadV(lugar), sensibilidadA);
}

export interface CondicionServicio80 {
  potenciaInstaladaKw: number;
  esquemaNeutralizacion: boolean;
  generalOmnipolar: boolean;
  diferencialAlimentadores300mA: boolean;
  diferencialCircuitos30mA: boolean;
  proteccionSobretension: boolean;
}

/**
 * RIC N°06, 6.1 y 6.2 — límite de la tierra de servicio:
 *  20 Ω en general; 80 Ω si (6.2.1) ≤ 10 kW + neutralización + general omnipolar +
 *  diferenciales de 300 mA en alimentadores y 30 mA en circuitos, o (6.2.2)
 *  neutralización + general omnipolar + protecciones de sobretensión
 *  (UNE-EN 50550 permanente y IEC 61643-11 transitoria).
 */
export function limiteTierraServicioOhm(c: CondicionServicio80): { ohm: number; referencia: string } {
  const caso1 =
    c.potenciaInstaladaKw <= 10 &&
    c.esquemaNeutralizacion &&
    c.generalOmnipolar &&
    c.diferencialAlimentadores300mA &&
    c.diferencialCircuitos30mA;
  if (caso1) return { ohm: 80, referencia: "RIC N°06 6.2.1" };
  if (c.esquemaNeutralizacion && c.generalOmnipolar && c.proteccionSobretension) {
    return { ohm: 80, referencia: "RIC N°06 6.2.2" };
  }
  return { ohm: 20, referencia: "RIC N°06 6.1" };
}

/** Tabla 6.3 — resistividad media aproximada (Ω·m). */
export const RESISTIVIDAD_MEDIA_OHM_M = {
  TERRENO_FERTIL_HUMEDO: 50,
  TERRAPLEN_POCO_FERTIL: 500,
  PEDREGOSO_DESNUDO_ARENA_SECA: 3000,
} as const;

/** Tabla 6.4 — resistencia de tierra de electrodos simples (Ω). */
export const electrodo = {
  /** Pica vertical de longitud L (m): R = ρ / L. */
  pica: (rhoOhmM: number, largoM: number) => (largoM > 0 ? rhoOhmM / largoM : Infinity),
  /** Placa enterrada de perímetro P (m): R = 0,8 ρ / P. */
  placa: (rhoOhmM: number, perimetroM: number) => (perimetroM > 0 ? (0.8 * rhoOhmM) / perimetroM : Infinity),
  /** Conductor enterrado horizontal de largo L (m): R = 2 ρ / L. */
  conductorHorizontal: (rhoOhmM: number, largoM: number) => (largoM > 0 ? (2 * rhoOhmM) / largoM : Infinity),
};

/**
 * Cantidad de picas iguales en paralelo para alcanzar R objetivo, con un
 * factor de utilización η (≈0,75–0,9 según separación ≥ 2 × largo). n = ⌈R1 / (η·Robj)⌉.
 */
export function picasNecesarias(rhoOhmM: number, largoPicaM: number, rObjetivoOhm: number, utilizacion = 0.8): number {
  const r1 = electrodo.pica(rhoOhmM, largoPicaM);
  if (!Number.isFinite(r1) || rObjetivoOhm <= 0) return 0;
  return Math.max(1, Math.ceil(r1 / (utilizacion * rObjetivoOhm)));
}

/**
 * RIC N°05, 8.7.6.2 (TN): Z_s · I_a ≤ U_L y 8.7.7.3 (TT): R_A · I_a ≤ U_L, con
 * U_L la tensión de contacto límite (50 V seco / 24 V húmedo, 5.8) e I_a la
 * corriente que hace actuar la protección dentro del tiempo de la Tabla 5.1
 * (con diferencial, su sensibilidad asignada).
 *
 * Ojo: el pliego fija el límite en U_L y no en U_0 como la IEC 60364; se
 * implementa el texto del pliego. Con diferencial de 30 mA es holgado.
 */
export function verificaCorteAutomatico(
  impedanciaBucleOResistenciaOhm: number,
  iaA: number,
  ulV: number,
): { cumple: boolean; maxOhm: number } {
  const maxOhm = iaA > 0 ? ulV / iaA : 0;
  return { cumple: impedanciaBucleOResistenciaOhm <= maxOhm, maxOhm };
}

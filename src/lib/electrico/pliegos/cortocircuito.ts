/**
 * Cortocircuito en baja tensión (método de impedancias, IEC 60909 simplificado).
 *
 * RIC N°18 6.2.3.2.7 exige cálculos de cortocircuito o los niveles informados
 * por la distribuidora; RIC N°02 6.1.23 exige que el tablero resista los
 * esfuerzos electrodinámicos; las protecciones deben tener poder de corte
 * (capacidad de ruptura) suficiente (RIC N°01 8.2 en el empalme).
 *
 * Unidades: ohm, kA (salidas), m, mm². Las magnitudes de red se refieren a la
 * tensión de línea de vacío del secundario (por defecto 400 V).
 */

export interface FuenteTransformador {
  tipo: "TRANSFORMADOR";
  potenciaKva: number;
  /** Tensión de cortocircuito u_cc (%), p. ej. 4. */
  uccPct: number;
  /** Pérdidas en el cobre a plena carga (W). Por defecto 1 % de S. */
  perdidasCobreW?: number;
  /** Tensión de línea en vacío del secundario (V). Por defecto 400. */
  tensionVacioV?: number;
  /** Icc de la red de media tensión (kA); omitir = barra infinita. */
  iccRedMtKa?: number;
  tensionMtKv?: number;
}

export interface FuenteRedBT {
  tipo: "RED_BT";
  /** Nivel de cortocircuito trifásico informado por la distribuidora en el empalme (kA). */
  icc3Ka: number;
  tensionV?: number;
  /** Relación X/R de la fuente (por defecto 3 → R = 0,32 Z). */
  xSobreR?: number;
}

export type FuenteCC = FuenteTransformador | FuenteRedBT;

export interface TramoCable {
  nombre: string;
  seccionMm2: number;
  largoM: number;
  /** Conductores en paralelo por fase. */
  paralelos?: number;
  material?: "Cu" | "Al";
  /** Sección del neutro/PE del lazo fase-neutro (mm²); por defecto = fase. */
  seccionRetornoMm2?: number;
}

export interface NodoCC {
  nombre: string;
  /** Icc trifásica simétrica máxima (kA). */
  icc3MaxKa: number;
  /** Icc bifásica (kA) = 0,866 · Icc3. */
  icc2Ka: number;
  /** Icc monofásica fase-neutro mínima (kA), lazo con conductores calientes. */
  iccFnMinKa: number;
  /** Valor de cresta ip (kA) para los esfuerzos electrodinámicos. */
  ipKa: number;
  rOhm: number;
  xOhm: number;
}

const RHO20_CU = 0.01851; // Ω·mm²/m a 20 °C (IEC 60909 / IEC 60228)
const RHO20_AL = 0.03; //   idem aluminio
const X_CABLE_OHM_POR_M = 0.00008; // 0,08 mΩ/m, reactancia típica de cables BT

function rho20(m: "Cu" | "Al" | undefined) {
  return m === "Al" ? RHO20_AL : RHO20_CU;
}

/** Impedancia de la fuente referida a la tensión de línea U (ohm). */
export function impedanciaFuente(f: FuenteCC): { r: number; x: number; u: number } {
  if (f.tipo === "RED_BT") {
    const u = f.tensionV ?? 400;
    const z = (u / Math.sqrt(3)) / (f.icc3Ka * 1000);
    const xr = f.xSobreR ?? 3;
    const r = z / Math.sqrt(1 + xr * xr);
    return { r, x: r * xr, u };
  }
  const u = f.tensionVacioV ?? 400;
  const s = f.potenciaKva * 1000;
  const zt = (f.uccPct / 100) * (u * u) / s;
  const pcu = f.perdidasCobreW ?? 0.01 * s;
  const rt = (pcu * u * u) / (s * s);
  const xt = Math.sqrt(Math.max(zt * zt - rt * rt, 0));
  let r = rt;
  let x = xt;
  if (f.iccRedMtKa && f.tensionMtKv) {
    // Red MT referida al secundario: Z = U² / S_cc
    const sccMva = Math.sqrt(3) * f.tensionMtKv * f.iccRedMtKa;
    const zq = (u * u) / (sccMva * 1e6);
    r += 0.1 * zq;
    x += 0.995 * zq;
  }
  return { r, x, u };
}

/** Factor κ de IEC 60909 para el valor de cresta: κ = 1,02 + 0,98·e^(−3R/X). */
export function factorKappa(r: number, x: number): number {
  if (x <= 0) return 1.02;
  return 1.02 + 0.98 * Math.exp((-3 * r) / x);
}

/**
 * Calcula Icc en la fuente y aguas abajo de cada tramo (cascada).
 * Icc3 máx: R a 20 °C. Icc fase-neutro mín.: R del lazo con conductores
 * calientes (ρ ×1,5, método convencional UTE C15-105 / IEC 60364-4-43) y 0,8·U0
 * por caída de tensión en el arranque.
 */
export function calcularCascada(fuente: FuenteCC, tramos: TramoCable[]): NodoCC[] {
  const f = impedanciaFuente(fuente);
  const u0 = f.u / Math.sqrt(3);
  const nodos: NodoCC[] = [];
  let r = f.r;
  let x = f.x;
  let rLazoMin = f.r * 2; // fase + retorno en la fuente, valor mínimo conservador
  let xLazo = f.x * 2;

  const registrar = (nombre: string) => {
    const z = Math.hypot(r, x);
    const icc3 = u0 / z / 1000;
    const zl = Math.hypot(rLazoMin, xLazo);
    const iccFn = (0.8 * u0) / zl / 1000;
    nodos.push({
      nombre,
      icc3MaxKa: icc3,
      icc2Ka: icc3 * (Math.sqrt(3) / 2),
      iccFnMinKa: iccFn,
      ipKa: factorKappa(r, x) * Math.SQRT2 * icc3,
      rOhm: r,
      xOhm: x,
    });
  };
  registrar("Fuente");

  for (const t of tramos) {
    const n = t.paralelos ?? 1;
    const rho = rho20(t.material);
    const rFase = (rho * t.largoM) / (t.seccionMm2 * n);
    const rRet = (rho * t.largoM) / ((t.seccionRetornoMm2 ?? t.seccionMm2) * n);
    const xT = (X_CABLE_OHM_POR_M * t.largoM) / n;
    r += rFase;
    x += xT;
    rLazoMin += 1.5 * (rFase + rRet);
    xLazo += 2 * xT;
    registrar(t.nombre);
  }
  return nodos;
}

export interface ProteccionCC {
  nombre: string;
  /** Corriente nominal In (A). */
  inA: number;
  /** Poder de corte último Icu/Icn (kA). */
  poderCorteKa: number;
  curva: "B" | "C" | "D" | "MA" | "REGULABLE";
  /** Múltiplo máximo de disparo magnético (B=5, C=10, D=20); regulables: indicar. */
  multiploMagnetico?: number;
  /** Tiempo de despeje a Icc máx (s), por defecto 0,01 (limitador, <125 A). */
  tiempoDespejeS?: number;
}

export const MULTIPLO_MAGNETICO: Record<string, number> = { B: 5, C: 10, D: 20, MA: 12 };

/** Constante k (IEC 60364-4-43, tabla 43A) del conductor de cobre. */
export const K_AISLACION = { PVC_70C: 115, XLPE_90C: 143 } as const;

export interface VerificacionProteccion {
  poderCorteOk: boolean;
  disparoMagneticoOk: boolean;
  /** Tiempo máximo (s) que el cable soporta la Icc máx: t = (k·S/I)². */
  tiempoMaxCableS: number;
  cableSoportaOk: boolean;
  largoMaxProteccionM: number | null;
  mensajes: string[];
}

/**
 * Verifica una protección en un nodo:
 *  1) Icu ≥ Icc3 máx. en su ubicación (si no, se necesita filiación/back-up).
 *  2) Icc fase-neutro mín. ≥ múltiplo magnético × In (disparo instantáneo).
 *  3) Térmico del conductor protegido: I²t ≤ k²S² con el tiempo de despeje.
 */
export function verificarProteccion(
  nodo: NodoCC,
  p: ProteccionCC,
  cable: { seccionMm2: number; k: number },
): VerificacionProteccion {
  const msgs: string[] = [];
  const poderCorteOk = p.poderCorteKa >= nodo.icc3MaxKa;
  if (!poderCorteOk) {
    msgs.push(
      `Poder de corte ${p.poderCorteKa} kA < Icc máx ${nodo.icc3MaxKa.toFixed(2)} kA en ${nodo.nombre}: aumentar o coordinar con protección aguas arriba (filiación).`,
    );
  }
  const mult = p.multiploMagnetico ?? MULTIPLO_MAGNETICO[p.curva] ?? 10;
  const iMag = mult * p.inA;
  const disparoMagneticoOk = nodo.iccFnMinKa * 1000 >= iMag;
  if (!disparoMagneticoOk) {
    msgs.push(
      `Icc fase-neutro mín ${(nodo.iccFnMinKa * 1000).toFixed(0)} A < ${iMag.toFixed(0)} A (${mult}·In): la protección puede no disparar instantáneamente; reducir largo, subir sección o usar curva B.`,
    );
  }
  const iccA = nodo.icc3MaxKa * 1000;
  const tMax = Math.pow((cable.k * cable.seccionMm2) / iccA, 2);
  const tDespeje = p.tiempoDespejeS ?? 0.01;
  const cableSoportaOk = tMax >= tDespeje;
  if (!cableSoportaOk) {
    msgs.push(
      `El cable de ${cable.seccionMm2} mm² soporta ${tMax.toFixed(3)} s a ${nodo.icc3MaxKa.toFixed(1)} kA, menos que el despeje (${tDespeje} s).`,
    );
  }
  // Largo máximo protegido (UTE C15-105): L = 0,8·U0·S / (1,5·ρ·(1+m)·Imag), m = S/Sret (=1)
  const u0 = 230;
  const largo = (0.8 * u0 * cable.seccionMm2) / (1.5 * RHO20_CU * 2 * iMag);
  return {
    poderCorteOk,
    disparoMagneticoOk,
    tiempoMaxCableS: tMax,
    cableSoportaOk,
    largoMaxProteccionM: Number.isFinite(largo) ? largo : null,
    mensajes: msgs,
  };
}

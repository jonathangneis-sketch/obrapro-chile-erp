/**
 * RIC N°07 — motores y condensadores (5.5 dimensionamiento, 5.6 protecciones,
 * 6.2 condensadores hasta 1 000 V).
 */

export const HP_A_KW = 0.7457;

export type RegimenMotor = "PERMANENTE" | "BREVE_DURACION" | "INTERMITENTE" | "PERIODICO" | "VARIABLE";
/** Período de funcionamiento (columnas de la Tabla 7.1). */
export type PeriodoFuncionamiento = "5" | "15" | "30_60" | "MAS_60";

/** Tabla 7.1 — factores para motores de régimen no permanente. */
export const TABLA_7_1: Record<Exclude<RegimenMotor, "PERMANENTE">, Record<PeriodoFuncionamiento, number>> = {
  BREVE_DURACION: { "5": 1.1, "15": 1.2, "30_60": 1.5, MAS_60: 1.5 },
  INTERMITENTE: { "5": 0.85, "15": 0.85, "30_60": 0.9, MAS_60: 1.4 },
  PERIODICO: { "5": 0.85, "15": 0.9, "30_60": 0.95, MAS_60: 1.4 },
  VARIABLE: { "5": 1.1, "15": 1.2, "30_60": 1.5, MAS_60: 2 },
};

export interface MotorEntrada {
  id: string;
  /** Potencia nominal en el eje (kW). */
  potenciaKw: number;
  tensionV: number;
  fases: 1 | 3;
  /** Rendimiento 0–1 (por defecto 0,9: supuesto, declarar en la memoria). */
  eficiencia?: number;
  /** Factor de potencia (por defecto 0,85: supuesto). */
  cosPhi?: number;
  regimen?: RegimenMotor;
  periodo?: PeriodoFuncionamiento;
  /** Factor de servicio (por defecto 1,0). */
  factorServicio?: number;
}

/** Corriente de plena carga (A). */
export function corrientePlenaCargaA(m: MotorEntrada): number {
  const eta = m.eficiencia ?? 0.9;
  const cos = m.cosPhi ?? 0.85;
  const raiz = m.fases === 3 ? Math.sqrt(3) : 1;
  return (m.potenciaKw * 1000) / (raiz * m.tensionV * eta * cos);
}

export function potenciaHp(m: Pick<MotorEntrada, "potenciaKw">): number {
  return m.potenciaKw / HP_A_KW;
}

function factorRegimen(m: MotorEntrada): number {
  const r = m.regimen ?? "PERMANENTE";
  if (r === "PERMANENTE") return 1;
  return TABLA_7_1[r][m.periodo ?? "MAS_60"];
}

export interface AlimentacionMotores {
  corrienteDimensionamientoA: number;
  detalle: string[];
}

/**
 * Corriente mínima de capacidad de transporte para alimentar uno o más motores.
 *  - 1 motor permanente: 1,25 × In (5.5.2). No permanente: In × factor Tabla 7.1 (5.5.3).
 *  - Grupo permanente: 1,25 × In(mayor) + Σ In restantes (5.5.5).
 *  - Grupo mixto (5.5.6): Σ In permanentes + Σ In no permanentes × factor
 *    + 0,25 × In(mayor) × factor correspondiente.
 */
export function corrienteAlimentacionMotoresA(motores: MotorEntrada[]): AlimentacionMotores {
  const detalle: string[] = [];
  if (motores.length === 0) return { corrienteDimensionamientoA: 0, detalle };
  const conIn = motores.map((m) => ({ m, i: corrientePlenaCargaA(m), f: factorRegimen(m) }));
  const mayor = conIn.reduce((a, b) => (b.i > a.i ? b : a));
  if (conIn.length === 1) {
    const { i, f, m } = conIn[0];
    if ((m.regimen ?? "PERMANENTE") === "PERMANENTE") {
      detalle.push(`RIC N°07 5.5.2: 1,25 × ${i.toFixed(1)} A`);
      return { corrienteDimensionamientoA: 1.25 * i, detalle };
    }
    detalle.push(`RIC N°07 5.5.3 / Tabla 7.1: ${f} × ${i.toFixed(1)} A`);
    return { corrienteDimensionamientoA: f * i, detalle };
  }
  const todosPermanentes = conIn.every((x) => (x.m.regimen ?? "PERMANENTE") === "PERMANENTE");
  if (todosPermanentes) {
    const resto = conIn.filter((x) => x !== mayor).reduce((s, x) => s + x.i, 0);
    detalle.push(`RIC N°07 5.5.5: 1,25 × ${mayor.i.toFixed(1)} A (mayor) + ${resto.toFixed(1)} A (resto)`);
    return { corrienteDimensionamientoA: 1.25 * mayor.i + resto, detalle };
  }
  const suma = conIn.reduce((s, x) => s + x.i * x.f, 0);
  const extra = 0.25 * mayor.i * mayor.f;
  detalle.push(`RIC N°07 5.5.6: Σ (In × factor) = ${suma.toFixed(1)} A + 0,25 × ${mayor.i.toFixed(1)} A × ${mayor.f}`);
  return { corrienteDimensionamientoA: suma + extra, detalle };
}

export interface ProtecionesMotor {
  /** Máximo ajuste de la protección de sobrecarga (A) o null si no se exige (≤ 1 HP). */
  sobrecargaMaxA: number | null;
  seccionMinimaMm2: number;
  exigeProteccionAsimetria: boolean;
  exigeDiferencial: boolean;
  referencias: string[];
}

/** Exigencias de protección de un motor (5.5.1, 5.6.1.2, 5.6.2.8, 5.6.2.9). */
export function proteccionesMotor(m: MotorEntrada): ProtecionesMotor {
  const hp = potenciaHp(m);
  const i = corrientePlenaCargaA(m);
  const fs = m.factorServicio ?? 1;
  const refs: string[] = [];
  let sobrecargaMaxA: number | null = null;
  if (hp > 1) {
    sobrecargaMaxA = (fs >= 1.15 ? 1.25 : 1.15) * i;
    refs.push(`RIC N°07 5.6.1.2: sobrecarga ≤ ${fs >= 1.15 ? "1,25" : "1,15"} × In`);
  }
  const seccionMinimaMm2 = hp > 3 ? 2.5 : 1.5;
  if (hp > 3) refs.push("RIC N°07 5.5.1: sección mínima 2,5 mm² (motores fijos > 3 HP)");
  const exigeProteccionAsimetria = m.fases === 3 && hp >= 5;
  if (exigeProteccionAsimetria) refs.push("RIC N°07 5.6.2.8: protección de asimetría obligatoria (≥ 5 HP)");
  refs.push("RIC N°07 5.6.2.9: todo motor lleva protector diferencial");
  return { sobrecargaMaxA, seccionMinimaMm2, exigeProteccionAsimetria, exigeDiferencial: true, referencias: refs };
}

/** Corriente nominal de un condensador / banco (A) a partir de kVAr. */
export function corrienteCondensadorA(kvar: number, tensionV: number, fases: 1 | 3): number {
  return (kvar * 1000) / (fases === 3 ? Math.sqrt(3) * tensionV : tensionV);
}

/** RIC N°07 6.2.4 y 6.2.6 c): conductores y desconectador ≥ 135 % de la corriente nominal. */
export function capacidadMinimaCondensadorA(kvar: number, tensionV: number, fases: 1 | 3): number {
  return 1.35 * corrienteCondensadorA(kvar, tensionV, fases);
}

/**
 * Potencia reactiva (kVAr) para llevar el factor de potencia de cos φ1 a cos φ2.
 * Qc = P · (tan φ1 − tan φ2). El umbral tarifario habitual es 0,93.
 */
export function kvarCompensacion(potenciaKw: number, cosPhiActual: number, cosPhiObjetivo: number): number {
  if (cosPhiActual >= cosPhiObjetivo) return 0;
  const t1 = Math.tan(Math.acos(cosPhiActual));
  const t2 = Math.tan(Math.acos(cosPhiObjetivo));
  return potenciaKw * (t1 - t2);
}

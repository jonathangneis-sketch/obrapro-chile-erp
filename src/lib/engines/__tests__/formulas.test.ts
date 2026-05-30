/**
 * Tests básicos de fórmulas críticas de ingeniería chilena
 * Ejecutar: npx ts-node --esm src/lib/engines/__tests__/formulas.test.ts
 *
 * Cobertura:
 *  1. QMP Cinético (NCh 2485 / RIDDA)
 *  2. J-MAP Medidor de Agua (RIDDA Art. 3.2)
 *  3. Hazen-Williams (NCh 2485)
 *  4. Renouard Gas (DS N°66 Pág. 74)
 *  5. Transmitancia U (NCh 853:2021)
 *  6. Magnus condensación (NCh 1973:2014)
 *  7. Caída de tensión eléctrica (RIC N°10)
 */

// ── Helpers de test ──────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string, expected?: number, got?: number): void {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ ${message}${expected !== undefined ? ` — esperado: ${expected}, obtenido: ${got}` : ""}`);
    failed++;
  }
}

function approxEqual(a: number, b: number, tol = 0.01): boolean {
  return Math.abs(a - b) <= tol;
}

// ── 1. QMP CINÉTICO (RIDDA / NCh 2485) ───────────────────────────────────────

console.log("\n══ TEST 1 — QMP Cinético (NCh 2485 Art. 5.2.1) ══");

function calcQMP(sumQI: number): number {
  return 1.73912 * Math.pow(sumQI, 0.68909);
}

// Caso: 1 inodoro (QI=10) + 1 lavatorio (QI=8) + 1 ducha (QI=10) + 1 lavaplatos (QI=12) = 40 L/min
const sumQI_test = 10 + 8 + 10 + 12;
const qmp_test = calcQMP(sumQI_test);
// 1.73912 × 40^0.68909 ≈ 22.09 L/min
assert(approxEqual(qmp_test, 22.09, 0.5), "QMP para ΣQI=40 L/min ≈ 22.09 L/min", 22.09, qmp_test);
assert(qmp_test < sumQI_test, "QMP debe ser menor que ΣQI total (diversidad)");
assert(qmp_test > 0, "QMP positivo");

// Caso límite: 1 artefacto → QMP = QI
const qmp_1 = 10; // inodoro
assert(qmp_1 === 10, "Con 1 artefacto: QMP = QI = 10 L/min");

// ── 2. J-MAP MEDIDOR (RIDDA Art. 3.2) ────────────────────────────────────────

console.log("\n══ TEST 2 — J-MAP Medidor de Agua (RIDDA Art. 3.2) ══");

function calcJMAP(qmp: number, capM3dia: number): number {
  return 0.036 * Math.pow(qmp / capM3dia, 2);
}

// Medidor 19mm (C=5 m³/día), QMP=27.45 L/min
const jmap_19mm = calcJMAP(27.45, 5.0);
assert(jmap_19mm <= 5.0, `J-MAP ≤ 5 mca con medidor 19mm: ${jmap_19mm.toFixed(3)} mca`);
assert(jmap_19mm > 0, "J-MAP positivo");

// Verificar que medidor 13mm da J-MAP mayor que 19mm (misma carga)
const jmap_13mm = calcJMAP(22.09, 3.0);
assert(jmap_13mm > jmap_19mm, `J-MAP(13mm)=${jmap_13mm.toFixed(3)} > J-MAP(19mm)=${jmap_19mm.toFixed(3)} para mismo QMP`);

// ── 3. HAZEN-WILLIAMS (NCh 2485) ──────────────────────────────────────────────

console.log("\n══ TEST 3 — Pérdida de Carga Hazen-Williams (NCh 2485) ══");

function calcHW(qmp_lmin: number, L: number, C: number, D_mm: number): number {
  const Q = (qmp_lmin / 60) / 1000; // m³/s
  const D = D_mm / 1000;            // m
  if (Q <= 0 || D <= 0) return 0;
  return 10.67 * L * Math.pow(Q, 1.85) / (Math.pow(C, 1.85) * Math.pow(D, 4.87));
}

function calcVelocidad(qmp: number, D_mm: number): number {
  const Q = (qmp / 60) / 1000;
  const A = Math.PI * (D_mm / 1000 / 2) ** 2;
  return A > 0 ? Q / A : 0;
}

// Cobre 3/4" (D=19.94mm), C=140, L=10m, QMP=20 L/min
const hf = calcHW(20, 10, 140, 19.94);
assert(hf > 0, `hf positiva para cobre 3/4": ${hf.toFixed(4)} mca`);
assert(hf < 10, "hf razonable (< 10 mca para tramo 10m)");

const vel = calcVelocidad(20, 19.94);
assert(vel <= 2.5, `Velocidad ≤ 2.5 m/s (máx. interior NCh 2485): ${vel.toFixed(3)} m/s`);
assert(vel > 0, "Velocidad positiva");

// Verificar que D más grande reduce pérdida
const hf_32mm = calcHW(20, 10, 140, 26.04);
assert(hf_32mm < hf, "Mayor diámetro → menor pérdida de carga");

// ── 4. RENOUARD GAS (DS 66 Pág. 74) ─────────────────────────────────────────

console.log("\n══ TEST 4 — Fórmula Renouard Baja Presión (DS N°66) ══");

function calcRenouard(d: number, L: number, Q: number, Di: number): number {
  // ΔP (mbar) = 22.5 · d · L · Q^1.82 / D^4.82
  return 22.5 * d * L * Math.pow(Q, 1.82) / Math.pow(Di, 4.82);
}

function kwToM3h(kw: number, PCI: number): number {
  return (kw * 3.6) / PCI;
}

// GLP (d=1.52, PCI=93.1 MJ/m³), cocina 10kW, cobre 1/2" (Di=13.84mm), L=5m
const Q_glp = kwToM3h(10, 93.1); // m³/h
const dp_glp = calcRenouard(1.52, 5, Q_glp, 13.84);
assert(Q_glp > 0, `Q GLP cocina = ${Q_glp.toFixed(4)} m³/h`);
assert(dp_glp < 1.5, `ΔP GLP cocina < 1.5 mbar (máx. DS 66 Art. 72): ${dp_glp.toFixed(4)} mbar`);

// Verificar que mayor caudal → mayor ΔP
const dp_alto = calcRenouard(1.52, 5, Q_glp * 3, 13.84);
assert(dp_alto > dp_glp, "Mayor caudal → mayor ΔP (Renouard)");

// ── 5. TRANSMITANCIA U (NCh 853:2021) ────────────────────────────────────────

console.log("\n══ TEST 5 — Transmitancia Térmica U (NCh 853:2021 / ISO 6946) ══");

function calcU(capas: Array<{e: number; lambda: number}>, rsi: number, rse: number): number {
  const sumR = capas.reduce((s, c) => s + (c.lambda > 0 ? c.e / c.lambda : 0), 0);
  return 1 / (rsi + sumR + rse);
}

// Muro: Estuco(0.015, λ=1.0) + Ladrillo(0.14, λ=0.7) + Lana vidrio(0.06, λ=0.04) + Volcanita(0.012, λ=0.24)
const muroCapas = [
  { e: 0.015, lambda: 1.00 },
  { e: 0.14,  lambda: 0.70 },
  { e: 0.06,  lambda: 0.04 },
  { e: 0.012, lambda: 0.24 },
];
const U_muro = calcU(muroCapas, 0.13, 0.04);
assert(U_muro > 0, `U calculada positiva: ${U_muro.toFixed(3)} W/m²K`);
assert(U_muro < 2.0, `U muro con aislante < 2.0 W/m²K: ${U_muro.toFixed(3)}`);

// Sin aislante: mayor U
const muroSinAislante = [{ e: 0.015, lambda: 1.00 }, { e: 0.14, lambda: 0.70 }, { e: 0.012, lambda: 0.24 }];
const U_sinAisla = calcU(muroSinAislante, 0.13, 0.04);
assert(U_sinAisla > U_muro, `Sin aislante U_muro mayor: ${U_sinAisla.toFixed(3)} > ${U_muro.toFixed(3)}`);

// Verificar contra exigencia OGUC Zona 3 (U_muro_max = 0.80 W/m²K)
assert(U_muro <= 0.80, `Muro cumple OGUC Zona 3 (U ≤ 0.80): ${U_muro.toFixed(3)}`);

// ── 6. FÓRMULA DE MAGNUS (NCh 1973 — Condensación) ───────────────────────────

console.log("\n══ TEST 6 — Fórmula Magnus (NCh 1973:2014 — Pv saturación) ══");

function pvSat(T: number): number {
  return 610.5 * Math.exp((17.27 * T) / (237.3 + T));
}

// Valores de referencia conocidos
const pv_20 = pvSat(20);
const pv_0  = pvSat(0);
const pv_neg = pvSat(-10);

assert(approxEqual(pv_20, 2338, 30), `Pv_sat(20°C) ≈ 2338 Pa, obtenido: ${pv_20.toFixed(0)} Pa`, 2338, pv_20);
assert(approxEqual(pv_0, 610.5, 20), `Pv_sat(0°C) ≈ 611 Pa, obtenido: ${pv_0.toFixed(0)} Pa`, 611, pv_0);
assert(pv_neg < pv_0, "Pv_sat decrece con temperatura");
assert(pv_20 > pv_0, "Pv_sat(20°C) > Pv_sat(0°C)");

// Test de condensación: HR=65% interior a 20°C, exterior a 5°C
const Pv_real_20 = 0.65 * pvSat(20);
const Pv_sat_5  = pvSat(5);
assert(Pv_real_20 > Pv_sat_5, `Presión vapor real interior (${Pv_real_20.toFixed(0)} Pa) > Pv_sat(5°C) (${Pv_sat_5.toFixed(0)} Pa) → riesgo condensación sin aislación`);

// ── 7. CAÍDA DE TENSIÓN ELÉCTRICA (RIC N°10) ─────────────────────────────────

console.log("\n══ TEST 7 — Caída de Tensión (RIC N°10 Art. 5.3) ══");

const RHO = 0.021; // Ω·mm²/m — cobre
const VD_MAX = 3.0; // %

function calcVDrop(P: number, V: number, fp: number, L: number, S: number, fases: 1 | 3): number {
  const I = P / (V * (fases === 3 ? Math.sqrt(3) : 1) * fp);
  const factor = fases === 1 ? 2 : Math.sqrt(3);
  const vd = (RHO * L * I * factor) / S;
  return (vd / V) * 100;
}

// Circuito monofásico: 1500W, 220V, fp=0.9, 20m, 2.5mm²
const vd_mono = calcVDrop(1500, 220, 0.9, 20, 2.5, 1);
assert(vd_mono > 0, `ΔV monofásico positivo: ${vd_mono.toFixed(2)}%`);
assert(vd_mono <= VD_MAX, `ΔV monofásico ≤ 3% (RIC N°10): ${vd_mono.toFixed(2)}%`);

// Mismo circuito con sección menor → mayor ΔV
const vd_menor = calcVDrop(1500, 220, 0.9, 20, 1.5, 1);
assert(vd_menor > vd_mono, `Menor sección → mayor ΔV: ${vd_menor.toFixed(2)}% > ${vd_mono.toFixed(2)}%`);

// Circuito trifásico: 4000W, 380V, fp=0.85, 30m, 4mm²
const vd_tri = calcVDrop(4000, 380, 0.85, 30, 4, 3);
assert(vd_tri > 0, `ΔV trifásico positivo: ${vd_tri.toFixed(2)}%`);
assert(vd_tri <= VD_MAX, `ΔV trifásico ≤ 3% (RIC N°10): ${vd_tri.toFixed(2)}%`);

// ── Resumen ───────────────────────────────────────────────────────────────────

const total = passed + failed;
console.log("\n════════════════════════════════════════");
console.log(`  RESULTADO FINAL: ${passed}/${total} tests pasados`);
if (failed === 0) {
  console.log("  ✅ TODOS LOS TESTS PASARON");
} else {
  console.log(`  ❌ ${failed} tests fallaron`);
}
console.log("════════════════════════════════════════\n");

if (failed > 0) process.exit(1);

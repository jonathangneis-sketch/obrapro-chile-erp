/**
 * Test cases de verificación — Motor Unificado electricUnified.ts
 * Ejecutar: npx tsx src/lib/engines/__tests__/testUnified.ts
 */

import { calcCircuito, calcDemandaRIC, seccionPE, CalcConfig, CircuitoInput } from "../electricUnified";

// ══════════════════════════════════════════════════════════════════════════════
//  CASO 1 — Alumbrado monofásico 480W / 18m
//  Expect: 1.5mm², disyuntor 6A o 10A, ΔV < 3%
// ══════════════════════════════════════════════════════════════════════════════

const caso1_input: CircuitoInput = {
  tipo: "alumbrado",
  conexion: "mono",
  potencia: 60,
  cantidad: 8,
  longitud: 18,
  fp: 0.95,
};

const caso1_config: CalcConfig = {
  kt: 1.00,
  ka: 0.70,
  longAlim: 10,
  fdGlobal: 0.60, // simulated from calcDemandaRIC
};

const r1 = calcCircuito(caso1_input, caso1_config);

console.log("═══ CASO 1: Alumbrado 8×60W mono ═══");
console.log(`  Potencia Total:    ${r1.potenciaTotal} W`);
console.log(`  Potencia Demanda:  ${r1.potenciaDemanda} W`);
console.log(`  Corriente Ib:     ${r1.corriente.toFixed(2)} A`);
console.log(`  Sección:          ${r1.seccion}`);
console.log(`  Ampacidad Nom:    ${r1.ampacidadNom} A`);
console.log(`  Ampacidad Corr:   ${r1.ampacidadCorr.toFixed(1)} A (kt=${r1.kt} ka=${r1.ka})`);
console.log(`  Disyuntor In:     ${r1.disyuntor} A`);
console.log(`  Regla Oro:        Ib(${r1.corriente.toFixed(2)}) ≤ In(${r1.disyuntor}) ≤ Iz(${r1.ampacidadCorr.toFixed(1)}) → ${r1.cumpleReglaOro ? "✓ CUMPLE" : "✗ FALLA"}`);
console.log(`  ΔV terminal:      ${r1.caidaPct.toFixed(2)}% → ${r1.cumpleTerminal ? "✓ ≤3%" : "✗ >3%"}`);
console.log(`  ΔV total:         ${r1.caidaTotal.toFixed(2)}% → ${r1.cumpleTotal ? "✓ ≤5%" : "✗ >5%"}`);
console.log(`  PE:               ${r1.seccionPE} mm²`);
console.log();

// ══════════════════════════════════════════════════════════════════════════════
//  CASO 2 — Enchufes monofásico 6×200W / 22m
//  Expect: 2.5mm² mínimo (enchufes), ΔV < 3%
// ══════════════════════════════════════════════════════════════════════════════

const caso2_input: CircuitoInput = {
  tipo: "enchufes",
  conexion: "mono",
  potencia: 200,
  cantidad: 6,
  longitud: 22,
  fp: 0.95,
};

const caso2_config: CalcConfig = {
  kt: 1.00,
  ka: 0.70,
  longAlim: 10,
  fdGlobal: 0.60,
};

const r2 = calcCircuito(caso2_input, caso2_config);

console.log("═══ CASO 2: Enchufes 6×200W mono ═══");
console.log(`  Potencia Total:    ${r2.potenciaTotal} W`);
console.log(`  Corriente Ib:     ${r2.corriente.toFixed(2)} A`);
console.log(`  Sección:          ${r2.seccion} (mín 2.5mm² enchufes: ${r2.seccionNum >= 2.5 ? "✓" : "✗ FALLA"})`);
console.log(`  Disyuntor In:     ${r2.disyuntor} A`);
console.log(`  Regla Oro:        Ib(${r2.corriente.toFixed(2)}) ≤ In(${r2.disyuntor}) ≤ Iz(${r2.ampacidadCorr.toFixed(1)}) → ${r2.cumpleReglaOro ? "✓ CUMPLE" : "✗ FALLA"}`);
console.log(`  ΔV terminal:      ${r2.caidaPct.toFixed(2)}% → ${r2.cumpleTerminal ? "✓ ≤3%" : "✗ >3%"}`);
console.log(`  PE:               ${r2.seccionPE} mm²`);
console.log();

// ══════════════════════════════════════════════════════════════════════════════
//  CASO 3 — Motor trifásico 3700W / 25m
//  Expect: 2.5mm² mínimo, sección por ΔV puede subir, PE = 2.5mm²
// ══════════════════════════════════════════════════════════════════════════════

const caso3_input: CircuitoInput = {
  tipo: "fuerza",
  conexion: "tri",
  potencia: 3700,
  cantidad: 1,
  longitud: 25,
  fp: 0.85,
};

const caso3_config: CalcConfig = {
  kt: 1.00,
  ka: 0.70,
  longAlim: 10,
  fdGlobal: 0.60,
};

const r3 = calcCircuito(caso3_input, caso3_config);

console.log("═══ CASO 3: Motor trifásico 3700W ═══");
console.log(`  Potencia Total:    ${r3.potenciaTotal} W`);
console.log(`  Corriente Ib:     ${r3.corriente.toFixed(2)} A`);
console.log(`  Sección:          ${r3.seccion}`);
console.log(`  Ampacidad Nom:    ${r3.ampacidadNom} A`);
console.log(`  Ampacidad Corr:   ${r3.ampacidadCorr.toFixed(1)} A`);
console.log(`  Disyuntor In:     ${r3.disyuntor} A`);
console.log(`  Regla Oro:        Ib(${r3.corriente.toFixed(2)}) ≤ In(${r3.disyuntor}) ≤ Iz(${r3.ampacidadCorr.toFixed(1)}) → ${r3.cumpleReglaOro ? "✓ CUMPLE" : "✗ FALLA"}`);
console.log(`  ΔV terminal:      ${r3.caidaPct.toFixed(2)}% → ${r3.cumpleTerminal ? "✓ ≤3%" : "✗ >3%"}`);
console.log(`  ΔV total:         ${r3.caidaTotal.toFixed(2)}% → ${r3.cumpleTotal ? "✓ ≤5%" : "✗ >5%"}`);
console.log(`  PE:               ${r3.seccionPE} mm²`);
console.log(`  Conexión:         ${r3.nConductores} conductores (3F+N)`);
console.log();

// ══════════════════════════════════════════════════════════════════════════════
//  VERIFICACIÓN DEMANDA RIC N°4 Tabla A
// ══════════════════════════════════════════════════════════════════════════════

console.log("═══ DEMANDA RIC N°4 Tabla A ═══");
const tests = [
  { Pi: 800,   expectDem: 800 },
  { Pi: 3000,  expectDem: 1000 + (3000-1000)*0.40 },  // 1800
  { Pi: 10000, expectDem: 1000 + 4000*0.40 + (10000-5000)*0.25 }, // 3850
];

for (const t of tests) {
  const { demandadaW, fdEfectivo } = calcDemandaRIC(t.Pi);
  const ok = Math.abs(demandadaW - t.expectDem) < 1;
  console.log(`  Pi=${t.Pi}W → Pd=${demandadaW}W (esperado: ${t.expectDem}W) fd=${fdEfectivo.toFixed(3)} → ${ok ? "✓" : "✗ FALLA"}`);
}

// ══════════════════════════════════════════════════════════════════════════════
//  VERIFICACIÓN PE — RIC N°4 Tabla 5.1
// ══════════════════════════════════════════════════════════════════════════════

console.log("\n═══ CONDUCTOR PE ═══");
const peTests = [
  { S: 1.5, expectPE: 1.5 },
  { S: 4,   expectPE: 4 },
  { S: 16,  expectPE: 16 },
  { S: 25,  expectPE: 16 },
  { S: 35,  expectPE: 16 },
  { S: 50,  expectPE: 25 },
  { S: 70,  expectPE: 35 },
  { S: 95,  expectPE: 50 },
];

for (const t of peTests) {
  const pe = seccionPE(t.S);
  const ok = pe === t.expectPE;
  console.log(`  S=${t.S}mm² → PE=${pe}mm² (esperado: ${t.expectPE}mm²) → ${ok ? "✓" : "✗ FALLA"}`);
}

console.log("\n═══ FIN TEST CASES ═══");

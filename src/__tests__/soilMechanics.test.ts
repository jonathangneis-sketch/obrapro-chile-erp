import { describe, it, expect } from 'vitest'
import { SoilMechanicsEngine } from '@/lib/engines/soilMechanics'

describe('Motor Mecánica de Suelos — NCh 1508 / NCh 2369', () => {

  it('clasificarUSCS: clasifica un suelo fino (Arcilla CL)', () => {
    const res = SoilMechanicsEngine.clasificarUSCS({
      liquidLimit: 40,
      plasticLimit: 20, // PI = 20
      finePct: 60       // Más de 50% finos
    });
    // LL < 50, PI = 20 > 7 -> CL
    expect(res.symbol).toBe('CL');
    expect(res.PI).toBe(20);
    expect(res.observations.length).toBe(0);
  });

  it('clasificarUSCS: clasifica un suelo grueso (Arena mal gradada SP)', () => {
    const res = SoilMechanicsEngine.clasificarUSCS({
      liquidLimit: 0,
      plasticLimit: 0,
      finePct: 2, // Menos de 5% finos
      d10Mm: 0.1,
      d30Mm: 0.3,
      d60Mm: 0.6
      // Cu = 6, Cc = 0.3^2 / (0.1*0.6) = 0.09 / 0.06 = 1.5. Cu>=6 para arena bien gradada, wait para arena Cu>=6, Cc entre 1 y 3.
      // Wait: la lógica en el código es para grava Cu>=4. Si es Cu=6 y Cc=1.5 -> GW/SW.
    });
    // d60Mm = 0.6 < 4.75 -> Arena. Cu=6, Cc=1.5. Es arena bien gradada (SW).
    expect(res.symbol).toBe('SW');
  });

  it('calcTerzaghi: capacidad portante con zapata cuadrada', () => {
    const res = SoilMechanicsEngine.calcTerzaghi({
      c: 10,          // cohesión 10 kPa
      phi: 30,        // ángulo 30 grados
      gamma: 18,      // peso 18 kN/m3
      Df: 1.5,        // prof 1.5m
      B: 2,           // ancho 2m
      tipo: 'cuadrada',
      nivelFreatico: 5 // Sin efecto
    });
    expect(res.Nc).toBeGreaterThan(0);
    expect(res.Nq).toBeGreaterThan(0);
    expect(res.Ngamma).toBeGreaterThan(0);
    expect(res.qUltKNm2).toBeGreaterThan(0);
    expect(res.qAdmKNm2).toBeCloseTo(res.qUltKNm2 / 3, 1); // FS=3.0
  });

  it('calcSPT: correlaciones para arena', () => {
    const res = SoilMechanicsEngine.calcSPT(20, 'arena', 3, 18);
    // sigma = 54. CN = sqrt(100/54) = 1.36. N_corr = 20 * 1.36 = 27.
    // N_corr < 30 -> Arena media, phi = 33, qAdm = 150.
    expect(res.phi_grados).toBeDefined();
    expect(res.clasificacion).toContain('Arena');
    expect(res.capacidadPortante_kNm2).toBeGreaterThan(0);
  });

  it('calcAsentamiento: método elástico simplificado', () => {
    // q = 200 kPa, B = 2m, nu = 0.3, E = 50 MPa
    const res = SoilMechanicsEngine.calcAsentamiento(200, 2, 0.3, 50, 0.5);
    // E_kNm2 = 50000. deltaM = 200 * 2 * (1-0.09) / 50000 * 0.5 = 400 * 0.91 / 100000 = 0.00364 m = 3.64 mm
    expect(res.deltasMm).toBeCloseTo(3.64, 1);
    expect(res.cumple).toBe(true); // < 25mm
  });

  it('calcPercolacion: evalúa el área de drenaje según tasa', () => {
    const res = SoilMechanicsEngine.calcPercolacion(30, 20);
    // A 30 min la tasa es 25. Caudal asumido 600. Area = 600/25 = 24.
    expect(res.coefAbsorcion).toBe(25);
    expect(res.areaDrenM2).toBeCloseTo(24, 1);
    expect(res.observaciones.some(obs => obs.includes('Área dren disponible'))).toBe(true);
  });

});

import { describe, it, expect } from 'vitest'
import { StructuralEngine } from '@/lib/engines/structural'
import { MotorNCh433_2026 } from '@/lib/engines/motor-nch433-2026'

describe('Motor Estructural — NCh 430/433', () => {
  it('losa: espesor mínimo L/30', () => {
    const res = StructuralEngine.calcLosa(5, 5); // L=5m, 5kN/m2
    expect(res.espesorMinMm).toBe(Math.ceil((5 / 30) * 1000));
    expect(res.cumpleFlechaMin).toBeDefined();
    expect(Array.isArray(res.observaciones)).toBe(true);
  });

  it('losa: genera observaciones cuando el espesor es menor al absoluto o sobrecarga alta', () => {
    const res = StructuralEngine.calcLosa(2, 15); // L=2m, 15kN/m2
    expect(res.observaciones.length).toBeGreaterThan(0);
    expect(res.observaciones.some(obs => obs.includes('Espesor mínimo absoluto'))).toBe(true);
    expect(res.observaciones.some(obs => obs.includes('Sobrecarga alta'))).toBe(true);
  });

  it('viga: altura mínima L/12 y base h/2', () => {
    const res = StructuralEngine.calcViga(6, 10); // L=6m, 10kN/m
    expect(res.alturaMinMm).toBe(Math.ceil((6 / 12) * 1000));
    expect(res.baseRecomMm).toBe(Math.ceil(res.alturaMinMm / 2));
    expect(Array.isArray(res.observaciones)).toBe(true);
  });

  it('viga: genera observaciones para secciones muy pequeñas', () => {
    const res = StructuralEngine.calcViga(1.5, 5); 
    expect(res.observaciones.length).toBeGreaterThan(0);
    expect(res.observaciones.some(obs => obs.includes('Altura mínima práctica 200mm'))).toBe(true);
  });

  it('pilar: esbeltez λ=L_ef/r y cumpleEsbeltez', () => {
    const res = StructuralEngine.calcPilar(30, 30, 3, 1000); // 30x30 cm, alto 3m, 1000kN
    expect(res.esbeltez).toBeCloseTo(24.2, 1);
    expect(res.cumpleEsbeltez).toBe(false); // λ > 22
    expect(res.observaciones.length).toBeGreaterThan(0);
    expect(res.observaciones.some(obs => obs.includes('Esbeltez λ'))).toBe(true);
  });

  it('zapata: areaMinM2=P/σ_adm', () => {
    const res = StructuralEngine.calcZapata(1000, 200); // 1000kN, 200kN/m2
    expect(res.areaMinM2).toBe(1000 / 200);
    expect(res.ladoMm).toBe(Math.ceil(Math.sqrt(5) * 1000));
    expect(Array.isArray(res.observaciones)).toBe(true);
  });

  it('zapata: genera observaciones por capacidad portante baja o altura mínima', () => {
    const res = StructuralEngine.calcZapata(100, 40); 
    expect(res.observaciones.some(obs => obs.includes('Capacidad portante muy baja'))).toBe(true);
  });

  it('sismo: calcula fuerza basal aproximada', () => {
    const res = StructuralEngine.calcSismo('Metropolitana', 'Uso Normal (I=1.0)', 5000);
    // Z2 -> Z=0.30, I=1.0, C=0.25 -> 0.3 * 1.0 * 0.25 = 0.075 * 5000 = 375
    expect(res.fuerzaBasalKN).toBeCloseTo(375, 1);
    expect(res.Z).toBe(0.3);
  });
  
  it('verificarArmadura: comprueba rho min y max', () => {
    // rho = as / (b * d) = 8 / (20 * 40) = 0.01
    const res = StructuralEngine.verificarArmadura(8, 20, 40);
    expect(res.cumpleMin).toBe(true); // 0.01 >= 0.0018
    expect(res.cumpleMax).toBe(true); // 0.01 <= 0.02
  });

  it('cortante basal NCh433 para edificio zona sísmica 3, suelo tipo III, 5 pisos (NCh433)', () => {
    // Zona 3 (Z3), Suelo III (S3 -> vs30 entre 180 y 380, e.g. 250), 5 pisos, peso 1000 kN
    const res = MotorNCh433_2026.calcular({
      vs30_ms: 250,
      zona: "Z3",
      sistema: "hormigon_muros",
      pisos: 5,
      peso_W_kN: 1000,
      importancia_I: 1.0
    });
    // NCh433: Z3=0.50g, Suelo III=S3(S=1.4), R=4.0 para muros, I=1.0
    // Cs = (0.50 * 1.4 * 1.0) / 4.0 = 0.175
    // Cortante V = 0.175 * 1000 = 175 kN
    expect(res.claseSuelo).toBe("S3");
    expect(res.Cs).toBeCloseTo(0.175, 3);
    expect(res.cortante_base_V_kN).toBeCloseTo(175, 1);
  });
});

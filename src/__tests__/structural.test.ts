import { describe, it, expect } from "vitest";
import { StructuralEngine } from "@/lib/engines/structural";
import { MotorNCh433_2026 } from "@/lib/engines/motor-nch433-2026";

/**
 * Valores esperados calculados a mano con ACI 318 (f'c = 25 MPa, fy = 420 MPa).
 * Se prueba la mecánica de cada verificación y las propiedades que un
 * predimensionamiento serio no puede violar, no sólo que «devuelva algo».
 */
describe("Motor Estructural — losa unidireccional", () => {
  // L = 4 m simplemente apoyada, w = 5 kN/m² sin peso propio (30 % viva por defecto)
  //  h tabla = L/20 = 200 mm; peso propio = 24,5·0,2 = 4,9 kN/m²
  //  D = 3,5 + 4,9 = 8,4; L = 1,5 → Wu = máx(1,4·8,4 ; 1,2·8,4 + 1,6·1,5) = 12,48 kN/m²
  //  Mu = Wu·L²/8 = 24,96 kN·m/m ; d = 200 − 20 − 5 = 175 mm
  //  Rn = 24,96e6/(0,9·1000·175²) = 0,9056 MPa ; ρ = 0,85·25/420·(1 − √(1 − 2·0,9056/21,25)) = 0,0022045
  //  As = ρ·b·d = 385,8 mm²/m = 3,86 cm²/m (> mínimo 0,0018·b·h = 3,60 cm²/m)
  const r = StructuralEngine.calcLosa(4, 5);

  it("reproduce el cálculo a mano: peso propio, carga última, momento y armadura", () => {
    expect(r.espesorTablaMm).toBe(200);
    expect(r.espesorMinMm).toBe(200);
    expect(r.pesoPropioKNm2).toBeCloseTo(4.9, 2);
    expect(r.cargaUltimaKNm2).toBeCloseTo(12.48, 2);
    expect(r.momentoKNm).toBeCloseTo(24.96, 2);
    expect(r.cortanteKN).toBeCloseTo(24.96, 2);
    expect(r.armaduraPositiva_cm2m).toBeCloseTo(3.86, 2);
  });

  it("el espesor nunca es menor que el mínimo de tabla ACI (L/20 simple) — la versión anterior daba L/30", () => {
    for (const L of [2.5, 3, 4, 5, 6]) {
      expect(
        StructuralEngine.calcLosa(L, 4).espesorMinMm,
      ).toBeGreaterThanOrEqual(Math.ceil((L * 1000) / 20 / 10) * 10);
    }
  });

  it("a mayor carga nunca baja el espesor ni la armadura", () => {
    const a = StructuralEngine.calcLosa(5, 3);
    const b = StructuralEngine.calcLosa(5, 9);
    expect(b.espesorMinMm).toBeGreaterThanOrEqual(a.espesorMinMm);
    expect(b.armaduraPositiva_cm2m).toBeGreaterThanOrEqual(
      a.armaduraPositiva_cm2m,
    );
  });

  it("en continuidad aparece momento negativo y el voladizo sólo tiene negativo = Wu·L²/2", () => {
    const c = StructuralEngine.calcLosa(4, 5, { apoyo: "interior" });
    expect(c.momentoNegativoKNm).toBeGreaterThan(c.momentoKNm);
    const v = StructuralEngine.calcLosa(1.5, 4, { apoyo: "voladizo" });
    expect(v.momentoKNm).toBe(0);
    expect(v.momentoNegativoKNm).toBeCloseTo(
      (v.cargaUltimaKNm2 * 1.5 ** 2) / 2,
      1,
    );
    expect(v.cortanteKN).toBeCloseTo(v.cargaUltimaKNm2 * 1.5, 1);
  });

  it("declara el supuesto de reparto permanente/viva y rechaza datos inválidos", () => {
    expect(r.observaciones.some((o) => o.includes("Supuesto"))).toBe(true);
    expect(() => StructuralEngine.calcLosa(0, 5)).toThrow(RangeError);
    expect(() => StructuralEngine.calcLosa(4, -1)).toThrow(RangeError);
  });

  it("sin cumplimiento posible lo dice en vez de entregar un número engañoso", () => {
    const x = StructuralEngine.calcLosa(14, 30);
    if (!(x.cumpleFlexion && x.cumpleCorte && x.cumpleFlechaMin)) {
      expect(x.observaciones.some((o) => o.includes("NO CUMPLE"))).toBe(true);
    }
  });
});

describe("Motor Estructural — viga", () => {
  const v = StructuralEngine.calcViga(6, 15);

  it("momento y cortante últimos coinciden con wu·L²/8 y wu·L/2 con el peso propio incluido", () => {
    expect(v.momentoKNm).toBeCloseTo((v.cargaUltimaKNm * 36) / 8, 1);
    expect(v.cortanteKN).toBeCloseTo((v.cargaUltimaKNm * 6) / 2, 1);
    expect(v.pesoPropioKNm).toBeCloseTo(
      (24.5 * v.baseRecomMm * v.alturaMinMm) / 1e6,
      2,
    );
  });

  it("la altura adoptada no es menor que la de tabla ACI (L/16) y la armadura respeta el mínimo de flexión", () => {
    expect(v.alturaMinMm).toBeGreaterThanOrEqual(v.alturaTablaMm);
    expect(v.alturaTablaMm).toBeGreaterThanOrEqual(375);
    const d = v.alturaMinMm - 60;
    const asMin = (1.4 / 420) * v.baseRecomMm * d; // mm², gobierna sobre 0,25·√f'c/fy
    expect(v.armaduraPositiva_cm2 * 100).toBeGreaterThanOrEqual(asMin - 1);
  });

  it("cumple las tres verificaciones y las estribos respetan d/2", () => {
    expect(v.cumpleFlexion && v.cumpleCorte && v.cumpleFlecha).toBe(true);
    expect(v.separacionEstribosMm).toBeLessThanOrEqual(
      Math.floor((v.alturaMinMm - 60) / 2),
    );
  });

  it("verificarArmadura usa el mínimo de flexión ACI 9.6.1.2 (≈0,33 %), no el 0,18 % de retracción", () => {
    const bajo = StructuralEngine.verificarArmadura(2.4, 20, 40); // ρ = 0,3 % < 0,333 %
    expect(bajo.cumpleMin).toBe(false);
    const ok = StructuralEngine.verificarArmadura(8, 20, 40); // ρ = 1 %
    expect(ok.cumpleMin).toBe(true);
    expect(ok.cumpleMax).toBe(true);
  });
});

describe("Motor Estructural — pilar", () => {
  // 40×40 cm, 3 m, P = 1.500 kN de servicio → Pu = 2.100 kN
  //  Ast = (Pu/(0,8·0,65) − 0,85·f'c·Ag)/(fy − 0,85·f'c) = (4,038e6 − 3,4e6)/398,75 = 1.600 mm² = 1 % Ag (rige el mínimo)
  //  Ig = 400⁴/12; EIef = 0,4·Ec·Ig/(1+0,6) ; Pc = π²·EIef/(kLu)² = 13.744 kN ; λ = 3000/(0,3·400) = 25
  const p = StructuralEngine.calcPilar(40, 40, 3, 1500);
  it("reproduce el cálculo a mano", () => {
    expect(p.cargaUltimaKN).toBeCloseTo(2100, 0);
    expect(p.pAreaMinCm2).toBeCloseTo(16, 1);
    expect(p.cargaCriticaEulerKN).toBeCloseTo(13744, -1);
    expect(p.esbeltez).toBeCloseTo(25, 1);
    expect(p.cumpleEsbeltez).toBe(false);
  });
  it("cuando la carga exige más del mínimo, sube la cuantía; y avisa si supera el 6 %", () => {
    const fuerte = StructuralEngine.calcPilar(30, 30, 2.5, 3500);
    expect(fuerte.pAreaMinCm2).toBeGreaterThan(9);
    const imposible = StructuralEngine.calcPilar(25, 25, 2.5, 6000);
    expect(imposible.cumpleResistencia).toBe(false);
  });
  it("trata la carga como última sólo si se indica", () => {
    const u = StructuralEngine.calcPilar(40, 40, 3, 2100, {
      cargaEsUltima: true,
    });
    expect(u.cargaUltimaKN).toBeCloseTo(2100, 0);
  });
});

describe("Motor Estructural — zapata", () => {
  const z = StructuralEngine.calcZapata(800, 150);
  it("área por tensión admisible incluyendo peso propio y presión de servicio dentro del límite", () => {
    expect(z.areaMinM2).toBeCloseTo((800 * 1.1) / 150, 2);
    expect(z.ladoMm).toBeGreaterThanOrEqual(Math.sqrt(z.areaMinM2) * 1000);
    expect(z.presionSueloKNm2).toBeLessThanOrEqual(150);
  });
  it("verifica corte y punzonamiento y la altura cubre d + recubrimiento", () => {
    expect(z.cumpleCorte && z.cumplePunzonamiento).toBe(true);
    expect(z.alturaMinMm).toBeGreaterThanOrEqual(z.dUtilMm + 75);
  });
  it("más carga o suelo más blando nunca reduce el tamaño", () => {
    const a = StructuralEngine.calcZapata(1200, 150);
    const b = StructuralEngine.calcZapata(800, 100);
    expect(a.ladoMm).toBeGreaterThanOrEqual(z.ladoMm);
    expect(b.ladoMm).toBeGreaterThanOrEqual(z.ladoMm);
  });
  it("avisa de capacidad portante muy baja", () => {
    expect(
      StructuralEngine.calcZapata(100, 40).observaciones.some((o) =>
        o.includes("muy baja"),
      ),
    ).toBe(true);
  });
});

describe("Motor sísmico NCh 433 (única fuente del análisis sísmico)", () => {
  it("exige que el profesional confirme la zona en lugar de asumir una comuna", () => {
    expect(() =>
      MotorNCh433_2026.calcular({
        vs30_ms: 250,
        zona: "" as "Z1",
        sistema: "hormigon_muros",
        pisos: 5,
        peso_W_kN: 1000,
      }),
    ).toThrow(
      "Selecciona la zona sísmica según el emplazamiento y la fuente oficial.",
    );
  });

  it("cortante basal NCh433 para edificio zona sísmica 3, suelo tipo D, 5 pisos (NCh433 Mod.2009/DS61, Tabla 4.2/6.2-6.4)", () => {
    // Zona 3 (Ao=0.40g), Suelo D (Vs30=250 -> 180<=250<350, Tabla 4.2), 5 pisos
    // (T*≈0,1×5=0,5s estimado), hormigón muros (R=4.0), peso 1000 kN, I=1.0.
    const res = MotorNCh433_2026.calcular({
      vs30_ms: 250,
      zona: "Z3",
      sistema: "hormigon_muros",
      pisos: 5,
      peso_W_kN: 1000,
      importancia_I: 1.0,
    });
    // Ec.(6-2): C = 2,75·Ao·S/(g·R)·(T'/T*)^n = 2,75·0,4·1,2/4·(0,85/0,5)^1,8 ≈ 0,858
    // Tabla 6.4: Cmáx = 0,55·S·Ao/g = 0,55·1,2·0,4 = 0,264 -> gobierna el máximo (edificio corto/rígido)
    // Cortante V = Cmáx · I · P = 0,264 * 1000 = 264 kN
    expect(res.claseSuelo).toBe("D");
    expect(res.gobernadoPor).toBe("maximo");
    expect(res.Cs_max).toBeCloseTo(0.264, 3);
    expect(res.Cs_usado).toBeCloseTo(0.264, 3);
    expect(res.cortante_base_V_kN).toBeCloseTo(264, 1);
  });
});

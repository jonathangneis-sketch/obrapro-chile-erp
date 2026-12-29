import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { IMM_VIGENTE } from "@/lib/domain/hr/previredIndicadores";
import { RANGO_LEYES_SOCIALES } from "../defaults";
import { calcularLeyesSocialesLegales } from "../leyesSocialesTrazables";

const caso = { contrato: "obra", periodo: "2026-12", imm: 553_553 } as const;
const pct = (r: ReturnType<typeof calcularLeyesSocialesLegales>, id: string) =>
  r!.lineas.find((l) => l.id === id)!.pct;

describe("leyes sociales desde la ley", () => {
  it("caso a mano: $850.000, obra o faena, diciembre 2026", () => {
    // 25 % de 850.000 = 212.500, bajo el tope de 219.115 (4,75 × 553.553 / 12).
    const r = calcularLeyesSocialesLegales({ ...caso, sueldoBase: 850_000 });
    expect(pct(r, "gratificacion")).toBeCloseTo(0.25, 6);
    expect(pct(r, "seguroSocial")).toBeCloseTo(1.25 * 0.035, 6);
    expect(pct(r, "cesantia")).toBeCloseTo(1.25 * 0.03, 6);
    expect(pct(r, "mutual")).toBeCloseTo(1.25 * (0.0093 + 0.017), 6);
    expect(pct(r, "feriado")).toBeCloseTo((1.25 * 21) / 360, 6);
    expect(pct(r, "termino")).toBeCloseTo((1.25 * 2.5) / 30, 6);
    expect(r!.total).toBeCloseTo(0.5412, 3);
  });

  it("con sueldos altos el tope de la gratificación baja el porcentaje", () => {
    const r = calcularLeyesSocialesLegales({ ...caso, sueldoBase: 2_000_000 });
    expect(pct(r, "gratificacion")).toBeCloseTo((4.75 * 553_553) / 12 / 2_000_000, 6);
  });

  it("contrato indefinido: cesantía 2,4 % y sin indemnización (depende de la causal)", () => {
    const r = calcularLeyesSocialesLegales({ ...caso, contrato: "indefinido", sueldoBase: 850_000 });
    expect(pct(r, "cesantia")).toBeCloseTo(1.25 * 0.024, 6);
    expect(r!.lineas.some((l) => l.id === "termino")).toBe(false);
  });

  it("la cotización adicional de la mutual no pasa del máximo legal (10,2 %)", () => {
    const r = calcularLeyesSocialesLegales({ ...caso, sueldoBase: 850_000, mutualAdicional: 0.17 });
    expect(pct(r, "mutual")).toBeCloseTo(1.25 * (0.0093 + 0.102), 6);
  });

  it("sueldo inválido: no inventa un resultado", () => {
    for (const s of [0, -1, NaN]) expect(calcularLeyesSocialesLegales({ ...caso, sueldoBase: s })).toBeNull();
  });

  it("el umbral de advertencia equivale al mínimo legal sin la indemnización", () => {
    const r = calcularLeyesSocialesLegales({ ...caso, imm: IMM_VIGENTE, sueldoBase: 850_000 })!;
    expect(RANGO_LEYES_SOCIALES.minProfesional).toBeCloseTo(r.total - pct(r, "termino"), 2);
  });

  it("ninguna pantalla, PDF ni regla atribuye el porcentaje a documentos que no tenemos", () => {
    const salida = execSync(
      'grep -rnE "CChC (Manual|2024)|ONDAC (MO|Tabla MO)|MINVU 2024|47 y 67 CT, CChC|N°67, ONDAC" src --include=*.ts --include=*.tsx --exclude-dir=__tests__ || true',
      { encoding: "utf8" },
    )
      .split("\n")
      .filter((l) => l && !l.includes("leyesSocialesTrazables.ts") && !l.includes("itemizadoService.ts"));
    expect(salida).toEqual([]);
  });
});

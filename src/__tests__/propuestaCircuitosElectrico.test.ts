import { describe, expect, it } from "vitest";
import { CircuitType, createEmptyRow } from "@/hooks/useElectricalState";
import {
  casoEjemploHabitacional,
  completarFaltantes,
  confirmarPropuesta,
  contarPropuestos,
  proponerCircuitos,
} from "@/lib/electrico/propuestaCircuitos";

const potenciaTotal = (f: { powerW: string; quantity: string }) =>
  Number(f.powerW) * Number(f.quantity);

describe("proponerCircuitos", () => {
  it("vivienda de 72 m²: alumbrado, enchufes y cocina/lavadero + lavadora (≥60 m²)", () => {
    const filas = proponerCircuitos({ superficieM2: 72, pisos: 1 });
    expect(filas.map((f) => f.ubicacion)).toEqual([
      "Alumbrado general",
      "Enchufes generales",
      "Cocina / lavadero",
      "Lavadora",
    ]);
    // Alumbrado: max(600, 72·11=792) → 800 W en max(4, ceil(72/12)=6) centros.
    expect(f0(filas, 0).quantity).toBe("6");
    expect(potenciaTotal(filas[0])).toBeGreaterThanOrEqual(798);
    expect(potenciaTotal(filas[0])).toBeLessThanOrEqual(802);
    // Largo base = max(12, round(√72·2.2)=19) + 4 por piso.
    expect(filas[0].lengthM).toBe("23");
  });

  it("toda fila propuesta queda marcada y es monofásica", () => {
    const filas = proponerCircuitos({ superficieM2: 120, pisos: 2 });
    expect(filas.every((f) => f.propuesta === true && f.phases === 1)).toBe(true);
    expect(filas.some((f) => f.type === CircuitType.Climatizacion)).toBe(true);
  });

  it("vivienda chica (<60 m²) no agrega lavadora ni climatización", () => {
    const filas = proponerCircuitos({ superficieM2: 40, pisos: 1 });
    expect(filas).toHaveLength(3);
  });

  it("sin superficie usa 80 m² de respaldo y no produce NaN", () => {
    const filas = proponerCircuitos({ superficieM2: null, pisos: null });
    for (const f of filas) {
      expect(Number.isFinite(Number(f.powerW))).toBe(true);
      expect(Number.isFinite(Number(f.lengthM))).toBe(true);
      expect(Number(f.quantity)).toBeGreaterThanOrEqual(1);
    }
  });

  it("es determinista", () => {
    const sinId = (f: ReturnType<typeof proponerCircuitos>[number]) =>
      Object.fromEntries(Object.entries(f).filter(([k]) => k !== "id"));
    const a = proponerCircuitos({ superficieM2: 90, pisos: 1 }).map(sinId);
    const b = proponerCircuitos({ superficieM2: 90, pisos: 1 }).map(sinId);
    expect(a).toEqual(b);
  });

  it("la potencia propuesta crece con la superficie (monotonía)", () => {
    const total = (m2: number) =>
      proponerCircuitos({ superficieM2: m2, pisos: 1 }).reduce((s, f) => s + potenciaTotal(f), 0);
    expect(total(60)).toBeLessThanOrEqual(total(100));
    expect(total(100)).toBeLessThanOrEqual(total(200));
  });
});

describe("casoEjemploHabitacional", () => {
  it("replica el caso SEC de la planilla: 4 circuitos y 5,55 kW instalados", () => {
    const filas = casoEjemploHabitacional();
    expect(filas).toHaveLength(4);
    const total = filas.reduce((s, f) => s + potenciaTotal(f), 0);
    expect(total).toBeGreaterThanOrEqual(5545);
    expect(total).toBeLessThanOrEqual(5557);
    expect(filas.map((f) => f.lengthM)).toEqual(["18", "16", "10", "14"]);
  });
});

describe("completarFaltantes", () => {
  const ctx = { superficieM2: 72, pisos: 1 };

  it("rellena solo lo vacío y no pisa lo escrito", () => {
    const fila = { ...createEmptyRow(CircuitType.Iluminacion), powerW: "150", quantity: "5" };
    const { filas, completados } = completarFaltantes([fila], ctx, { exigeCocina: false });
    expect(filas[0].powerW).toBe("150");
    expect(filas[0].quantity).toBe("5");
    expect(Number(filas[0].lengthM)).toBeGreaterThan(0);
    expect(filas[0].ubicacion).toBeTruthy();
    expect(filas[0].propuesta).toBe(true);
    expect(completados).toBe(2); // largo y ubicación
  });

  it("una fila ya completa no se toca ni se marca", () => {
    const fila = {
      ...createEmptyRow(CircuitType.EnchufesNormales),
      powerW: "180",
      quantity: "8",
      lengthM: "20",
      ubicacion: "Living",
    };
    const { filas, completados } = completarFaltantes([fila], ctx, { exigeCocina: false });
    expect(filas[0]).toEqual(fila);
    expect(completados).toBe(0);
  });

  it("en vivienda agrega el circuito de cocina/lavadero si falta", () => {
    const alum = { ...createEmptyRow(CircuitType.Iluminacion), powerW: "100", quantity: "8", lengthM: "18", ubicacion: "Casa" };
    const { filas } = completarFaltantes([alum], ctx, { exigeCocina: true });
    expect(filas).toHaveLength(2);
    expect(filas[1].type).toBe(CircuitType.CircuitoEspecial);
    expect(filas[1].ubicacion).toMatch(/cocina/i);
  });

  it("no duplica la cocina si ya existe", () => {
    const cocina = { ...createEmptyRow(CircuitType.CircuitoEspecial), powerW: "750", quantity: "2", lengthM: "10", ubicacion: "Cocina" };
    const { filas } = completarFaltantes([cocina], ctx, { exigeCocina: true });
    expect(filas).toHaveLength(1);
  });

  it("sin exigencia de cocina (local) no agrega circuitos", () => {
    const { filas } = completarFaltantes([], ctx, { exigeCocina: false });
    expect(filas).toHaveLength(0);
  });
});

describe("confirmarPropuesta y contarPropuestos", () => {
  it("cuenta las filas propuestas y la confirmación las limpia sin tocar valores", () => {
    const filas = proponerCircuitos({ superficieM2: 72, pisos: 1 });
    expect(contarPropuestos(filas)).toBe(filas.length);
    const confirmadas = confirmarPropuesta(filas);
    expect(contarPropuestos(confirmadas)).toBe(0);
    expect(confirmadas.map((f) => f.powerW)).toEqual(filas.map((f) => f.powerW));
  });
});

function f0<T>(a: T[], i: number): T {
  return a[i];
}

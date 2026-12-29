import { describe, expect, it } from "vitest";
import { rutDeFicha } from "@/lib/rut";

describe("rutDeFicha", () => {
  it("usa el RUT de la ficha, no el id interno", () => {
    expect(rutDeFicha("12.345.678-5", "aB3kdKq9ZzP0mNn4TtQ1")).toBe("12.345.678-5");
  });
  it("en registros antiguos usa el id solo si es un RUT", () => {
    expect(rutDeFicha(undefined, "12345678-5")).toBe("12345678-5");
    expect(rutDeFicha("aB1c2d3e4f5g6h7i8j9k", "aB1c2d3e4f5g6h7i8j9k")).toBe("");
    expect(rutDeFicha("", "a12345678b5")).toBe("");
  });
});

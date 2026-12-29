import { describe, expect, it } from "vitest";
import { datosPropiedad } from "../activos";

describe("datosPropiedad", () => {
  it("arrendada conserva arrendador y devolución, ambos opcionales", () => {
    expect(datosPropiedad({ propiedad: "arrendada", arrendador: " Arriendos Sur ", fechaDevolucion: "2027-03-01" })).toEqual({
      propiedad: "arrendada",
      arrendador: "Arriendos Sur",
      fechaDevolucion: "2027-03-01",
    });
    expect(datosPropiedad({ propiedad: "arrendada", arrendador: " ", fechaDevolucion: "" })).toEqual({ propiedad: "arrendada" });
  });
  it("propia no arrastra datos de arriendo escritos antes de cambiar", () => {
    expect(datosPropiedad({ propiedad: "propia", arrendador: "X", fechaDevolucion: "2027-03-01" })).toEqual({ propiedad: "propia" });
  });
});

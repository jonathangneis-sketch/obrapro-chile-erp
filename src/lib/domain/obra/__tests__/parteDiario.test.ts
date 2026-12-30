import { describe, expect, it } from "vitest";
import { direccionDeObra } from "../parteDiario";
import { acumuladoDeOtrosPartes } from "../avanceParteDiario";

describe("direccionDeObra", () => {
  it.each([
    [{ ubicacion: { direccion: "Calle 1", comuna: "Maipú" } }, "Calle 1, Maipú"],
    [{ ubicacion: { direccion: "Calle 1, Maipú", comuna: "maipú" } }, "Calle 1, Maipú"],
    [{ ubicacion: { direccion: "", comuna: "Maipú" } }, "Maipú"],
    [{ ubicacion: "Camino viejo s/n" }, "Camino viejo s/n"],
    [{ direccion: "Calle 2", ubicacion: {} }, "Calle 2"],
    [{}, ""],
  ])("%j", (obra, esperado) => expect(direccionDeObra(obra)).toBe(esperado));
});

describe("acumuladoDeOtrosPartes", () => {
  it("resta lo de este parte y nunca baja de cero", () => {
    expect(acumuladoDeOtrosPartes({ cantidad: 100, cantidadEjecutada: 12 }, 7)).toBe(5);
    expect(acumuladoDeOtrosPartes({ cantidad: 100, cantidadEjecutada: 3 }, 7)).toBe(0);
  });
  it("a los respaldos históricos no les resta nada", () => {
    expect(acumuladoDeOtrosPartes({ cantidad: 100, metradoEjecutado: 40 }, 7)).toBe(40);
    expect(acumuladoDeOtrosPartes({ cantidad: 200, avancePct: 25 }, 7)).toBe(50);
  });
});

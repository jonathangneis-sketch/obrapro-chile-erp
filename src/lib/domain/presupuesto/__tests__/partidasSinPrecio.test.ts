import { describe, it, expect } from "vitest";
import { contarPartidasSinPrecio, textoPartidasSinPrecio } from "../partidasSinPrecio";

describe("contarPartidasSinPrecio", () => {
  it("cuenta precio 0, vacío, negativo o no numérico", () => {
    expect(
      contarPartidasSinPrecio([
        { precioUnitario: 0 },
        { precioUnitario: undefined },
        { precioUnitario: NaN },
        { precioUnitario: -5 },
        { precioUnitario: "abc" },
        { precioUnitario: 1500 },
        { precioUnitario: "2500" },
      ]),
    ).toBe(5);
  });
  it("lista vacía o todas con precio: 0", () => {
    expect(contarPartidasSinPrecio([])).toBe(0);
    expect(contarPartidasSinPrecio([{ precioUnitario: 10 }])).toBe(0);
  });
  it("singular y plural", () => {
    expect(textoPartidasSinPrecio(1)).toBe("1 partida sin precio unitario");
    expect(textoPartidasSinPrecio(4)).toBe("4 partidas sin precio unitario");
  });
});

import { describe, expect, it } from "vitest";
import {
  conductividadMateriales,
  resistenciasSuperficiales,
} from "@/lib/data/thermalData";
import {
  MATERIALES_CONDENSA,
  RSI_DEFAULT,
  RSE_DEFAULT,
} from "@/lib/engines/condensation";
import { RESISTENCIAS_SUPERFICIALES } from "@/lib/engines/thermal";

describe("fuente térmica compartida entre transmitancia y condensación", () => {
  it("deriva ambas resistencias superficiales del mismo catálogo", () => {
    expect(RSI_DEFAULT.muro).toBe(
      resistenciasSuperficiales.find((x) => x.flujo === "horizontal")?.Rsi,
    );
    expect(RSI_DEFAULT.techo).toBe(
      resistenciasSuperficiales.find((x) => x.flujo === "ascendente")?.Rsi,
    );
    expect(RSI_DEFAULT.piso).toBe(
      resistenciasSuperficiales.find((x) => x.flujo === "descendente")?.Rsi,
    );
    expect(RSE_DEFAULT).toBe(resistenciasSuperficiales[0].Rse);
    expect(RESISTENCIAS_SUPERFICIALES.rsi_muro).toBe(RSI_DEFAULT.muro);
  });

  it("usa la λ de la capa térmica seleccionada y solo adjunta μ conocido", () => {
    const catalogo = conductividadMateriales.find(
      (m) => m.nombre === "EPS (Poliestireno Expandido)",
    );
    const condensacion = MATERIALES_CONDENSA.find(
      (m) => m.nombre === catalogo?.nombre,
    );

    expect(catalogo).toBeDefined();
    expect(condensacion?.lambda).toBe(catalogo?.lambdaWmK);
    expect(condensacion?.mu).toBe(60);
  });
});

import { describe, expect, it } from "vitest";
import { interpretarRespuesta } from "../verificacion";

describe("interpretarRespuesta", () => {
  it("lee cada respuesta de la API", () => {
    expect(interpretarRespuesta(null)).toBeNull();
    expect(interpretarRespuesta({ encontrado: false })).toBe("inexistente");
    expect(interpretarRespuesta({ encontrado: true, requiereCodigo: true })).toBe("requiere-codigo");
    expect(interpretarRespuesta({ encontrado: true, valido: false })).toBe("codigo-incorrecto");
    expect(interpretarRespuesta({ encontrado: true, valido: true, integro: true })).toBe("valido");
    expect(interpretarRespuesta({ encontrado: true, valido: true, integro: false })).toBe("alterado");
  });

  it("un contrato (integro: null) no se presenta como «datos sin cambios»", () => {
    expect(interpretarRespuesta({ encontrado: true, valido: true, integro: null })).toBe("valido-sin-integridad");
  });
});

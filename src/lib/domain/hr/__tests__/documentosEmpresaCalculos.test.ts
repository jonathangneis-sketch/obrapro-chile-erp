import { describe, expect, it } from "vitest";
import { calcularEstadoDocumentoEmpresa } from "../documentosEmpresaCalculos";

describe("calcularEstadoDocumentoEmpresa", () => {
  const AHORA = new Date("2026-08-21T12:00:00");

  it("devuelve sin_subir cuando no hay documentoUrl", () => {
    expect(calcularEstadoDocumentoEmpresa(undefined, AHORA)).toBe("sin_subir");
    expect(calcularEstadoDocumentoEmpresa({ documentoUrl: undefined, vencimiento: "2027-01-01" }, AHORA)).toBe(
      "sin_subir",
    );
  });

  it("devuelve vigente cuando hay documento sin vencimiento declarado", () => {
    expect(calcularEstadoDocumentoEmpresa({ documentoUrl: "https://x", vencimiento: undefined }, AHORA)).toBe(
      "vigente",
    );
  });

  it("devuelve vencido cuando la fecha de vencimiento ya pasó", () => {
    expect(
      calcularEstadoDocumentoEmpresa({ documentoUrl: "https://x", vencimiento: "2026-08-01" }, AHORA),
    ).toBe("vencido");
  });

  it("devuelve por_vencer dentro de los 30 días siguientes", () => {
    expect(
      calcularEstadoDocumentoEmpresa({ documentoUrl: "https://x", vencimiento: "2026-09-10" }, AHORA),
    ).toBe("por_vencer");
  });

  it("devuelve vigente cuando el vencimiento está a más de 30 días", () => {
    expect(
      calcularEstadoDocumentoEmpresa({ documentoUrl: "https://x", vencimiento: "2027-01-01" }, AHORA),
    ).toBe("vigente");
  });
});

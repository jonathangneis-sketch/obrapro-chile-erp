import { describe, expect, it } from "vitest";
import { estadoAsistenciaRegistrada } from "../estadoAsistenciaParteDiario";

describe("estadoAsistenciaRegistrada", () => {
  it("keeps missing attendance as unrecorded", () => {
    expect(estadoAsistenciaRegistrada(undefined)).toBe("sin_registro");
    expect(estadoAsistenciaRegistrada(null)).toBe("sin_registro");
  });

  it("preserves an explicitly recorded attendance state", () => {
    expect(estadoAsistenciaRegistrada("presente")).toBe("presente");
    expect(estadoAsistenciaRegistrada("ausente")).toBe("ausente");
    expect(estadoAsistenciaRegistrada("licencia")).toBe("licencia");
  });

  it("does not accept unknown states as attendance evidence", () => {
    expect(estadoAsistenciaRegistrada("otro")).toBe("sin_registro");
  });
});

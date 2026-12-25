import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ notificar: vi.fn() }));
vi.mock("../notificar", () => ({ notificar: h.notificar }));

import { avisarCasoLegalEnCampana, claveAvisoCasoLegal } from "../avisoCasoLegal";

beforeEach(() => {
  vi.clearAllMocks();
  h.notificar.mockResolvedValue({ creada: true });
});

describe("avisarCasoLegalEnCampana", () => {
  it("Ley Karin: roles del cron de plazos legales, enlace y texto genérico", async () => {
    await avisarCasoLegalEnCampana({ caso: "ley_karin", organizationId: "orgA", registroId: "d1" });
    expect(h.notificar).toHaveBeenCalledWith({
      organizationId: "orgA",
      evento: "denuncia_karin_recibida",
      titulo: "Nueva denuncia Ley Karin recibida",
      cuerpo: expect.not.stringMatching(/\d{1,2}\.\d{3}\.\d{3}|@/),
      tipo: "warning",
      enlace: "/dashboard/rrhh/ley-karin",
      audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] },
      claveUnica: "denuncia_karin_recibida:orgA:d1",
    });
  });

  it("ARCOP: enlace propio y clave por solicitud", async () => {
    await avisarCasoLegalEnCampana({ caso: "arcop", organizationId: "orgA", registroId: "s9" });
    const n = h.notificar.mock.calls[0][0];
    expect(n.titulo).toBe("Nueva solicitud de derechos ARCOP recibida");
    expect(n.enlace).toBe("/dashboard/rrhh/derechos-arcop");
    expect(n.claveUnica).toBe("solicitud_arcop_recibida:orgA:s9");
  });

  it("la clave es estable y distingue organización y registro", () => {
    expect(claveAvisoCasoLegal("arcop", "o", "1")).toBe(claveAvisoCasoLegal("arcop", "o", "1"));
    expect(claveAvisoCasoLegal("arcop", "o", "1")).not.toBe(claveAvisoCasoLegal("arcop", "o", "2"));
    expect(claveAvisoCasoLegal("arcop", "o", "1")).not.toBe(claveAvisoCasoLegal("arcop", "p", "1"));
    expect(claveAvisoCasoLegal("arcop", "o", "1")).not.toBe(claveAvisoCasoLegal("ley_karin", "o", "1"));
  });

  it("nunca lanza y solo registra una constante y el código, sin el mensaje del error", async () => {
    const errores = vi.spyOn(console, "error").mockImplementation(() => {});
    h.notificar.mockRejectedValue(Object.assign(new Error("detalle con rut 12.345.678-5"), { code: "unavailable" }));
    await expect(
      avisarCasoLegalEnCampana({ caso: "ley_karin", organizationId: "orgA", registroId: "d1" }),
    ).resolves.toBeUndefined();
    const log = JSON.stringify(errores.mock.calls);
    expect(log).toContain("unavailable");
    expect(log).not.toContain("12.345.678-5");
    expect(log).not.toContain("detalle con");
    errores.mockRestore();
  });

  it("sin código usa el nombre del error", async () => {
    const errores = vi.spyOn(console, "error").mockImplementation(() => {});
    h.notificar.mockRejectedValue(new TypeError("texto libre"));
    await avisarCasoLegalEnCampana({ caso: "arcop", organizationId: "orgA", registroId: "s1" });
    const log = JSON.stringify(errores.mock.calls);
    expect(log).toContain("TypeError");
    expect(log).not.toContain("texto libre");
    errores.mockRestore();
  });
});

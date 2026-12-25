import { describe, it, expect, vi } from "vitest";
import { confirmarVerificacionCorreo } from "../confirmarVerificacionCorreo";

function usuario(verificadoDespuesDeReload: boolean) {
  const u = {
    emailVerified: false,
    reload: vi.fn(async () => {
      u.emailVerified = verificadoDespuesDeReload;
    }),
    getIdToken: vi.fn(async () => "token"),
  };
  return u;
}

describe("confirmarVerificacionCorreo", () => {
  it("si el correo ya está verificado, fuerza un token nuevo y renueva la cookie de sesión", async () => {
    const u = usuario(true);
    const sincronizar = vi.fn(async () => true);
    await expect(confirmarVerificacionCorreo(u, sincronizar)).resolves.toBe(true);
    expect(u.getIdToken).toHaveBeenCalledWith(true);
    expect(sincronizar).toHaveBeenCalledTimes(1);
    // El token se refresca ANTES de renovar la cookie: si no, la cookie llevaría el viejo.
    expect(u.getIdToken.mock.invocationCallOrder[0]).toBeLessThan(
      sincronizar.mock.invocationCallOrder[0],
    );
  });

  it("si todavía no está verificado, no toca el token ni la cookie", async () => {
    const u = usuario(false);
    const sincronizar = vi.fn(async () => true);
    await expect(confirmarVerificacionCorreo(u, sincronizar)).resolves.toBe(false);
    expect(u.getIdToken).not.toHaveBeenCalled();
    expect(sincronizar).not.toHaveBeenCalled();
  });

  it("si el refresco del token falla, igual informa verificado y no lanza", async () => {
    const u = usuario(true);
    u.getIdToken.mockRejectedValueOnce(new Error("red caída"));
    const sincronizar = vi.fn(async () => true);
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(confirmarVerificacionCorreo(u, sincronizar)).resolves.toBe(true);
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
  });

  it("si reload() falla, el error se propaga para que la pantalla lo muestre", async () => {
    const u = usuario(true);
    u.reload.mockRejectedValueOnce(new Error("sin conexión"));
    await expect(confirmarVerificacionCorreo(u, vi.fn(async () => true))).rejects.toThrow("sin conexión");
  });
});

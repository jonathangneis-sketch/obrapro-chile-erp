import { describe, it, expect, vi, beforeEach } from "vitest";
import { respuestaErrorInterno, respuestaErrorSolicitud } from "../respuestaError";

describe("respuestas de error de la API", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("el error interno no filtra el detalle y lo deja en el registro", async () => {
    const r = respuestaErrorInterno("api/x", new Error("PERMISSION_DENIED: organizaciones/abc/apus @ L12"));
    expect(r.status).toBe(500);
    const cuerpo = await r.json();
    expect(cuerpo.error).not.toMatch(/PERMISSION|organizaciones|@ L/);
    expect(console.error).toHaveBeenCalledWith("[api/x]", expect.any(Error));
  });

  it("el error de solicitud conserva el mensaje en español pensado para la persona", async () => {
    const r = respuestaErrorSolicitud("api/x", new Error("El código de la partida ya existe."));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe("El código de la partida ya existe.");
  });

  it("el error de solicitud oculta los textos técnicos", async () => {
    const r = respuestaErrorSolicitud("api/x", new Error("Cannot read properties of undefined (reading 'id')"), "No se pudo guardar.");
    expect((await r.json()).error).toBe("No se pudo guardar.");
  });

  it("acepta otro status", async () => {
    const r = respuestaErrorSolicitud("api/x", "x", undefined, 409);
    expect(r.status).toBe(409);
  });
});

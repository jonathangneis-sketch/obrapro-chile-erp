import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ProveedorDTEError } from "@/lib/services/sii/proveedores/errores";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  crear: vi.fn(),
  probar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/security/rateLimit", () => ({ checkRateLimitAsync: m.limite }));
vi.mock("@/lib/services/sii/proveedores/credenciales", () => ({ leerIntegracionDTE: m.leer }));
vi.mock("@/lib/services/sii/proveedores", () => ({ crearProveedorDTE: m.crear }));

import { POST } from "../route";

const KEY_BODY = "key-del-formulario-9999";
const KEY_GUARDADA = "key-guardada-8888";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/integraciones/proveedor-dte/probar", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "owner", rolAplicacion: "ADMIN" },
  });
  m.limite.mockResolvedValue({ allowed: true, remaining: 9, resetIn: 1000, limit: 10 });
  m.leer.mockResolvedValue({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_GUARDADA });
  m.probar.mockResolvedValue({ ok: true, mensaje: "Conexión correcta." });
  m.crear.mockReturnValue({ probarConexion: m.probar });
});

describe("POST /api/integraciones/proveedor-dte/probar", () => {
  it("solo SUPER_ADMIN y ADMIN pueden probar la conexión", async () => {
    await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN"]);
  });

  it("sin permiso: no llama al proveedor", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox" });
    expect(res.status).toBe(403);
    expect(m.crear).not.toHaveBeenCalled();
    expect(m.leer).not.toHaveBeenCalled();
  });

  it("miembro de solo lectura (lector): 403 y no llama al proveedor", async () => {
    m.sesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u1", organizationId: "org1", role: "lector", rolAplicacion: "ADMIN" },
    });
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(res.status).toBe(403);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("límite estricto de 10 pruebas por minuto por organización: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 20_000, limit: 10 });
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(res.status).toBe(429);
    expect(m.limite).toHaveBeenCalledWith("dte-probar:org1", { windowMs: 60_000, max: 10 });
    expect(m.crear).not.toHaveBeenCalled();
  });

  it.each([
    ["proveedor desconocido", { proveedor: "otro", ambiente: "sandbox" }],
    ["ambiente inválido", { proveedor: "openfactura", ambiente: "x" }],
    ["apiKey demasiado larga", { proveedor: "openfactura", ambiente: "sandbox", apiKey: "k".repeat(201) }],
    ["cuerpo nulo", null],
  ])("entrada inválida (%s): 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400", async () => {
    const res = await llamar("{roto", true);
    expect(res.status).toBe(400);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("con apiKey en el cuerpo: la prueba (recortada) y no lee la guardada", async () => {
    const res = await llamar({ proveedor: "openfactura", ambiente: "produccion", apiKey: `  ${KEY_BODY}  ` });
    expect(res.status).toBe(200);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.crear).toHaveBeenCalledWith({ proveedor: "openfactura", ambiente: "produccion", apiKey: KEY_BODY });
    expect(await res.json()).toEqual({ ok: true, mensaje: "Conexión correcta." });
  });

  it("sin apiKey: usa la guardada de la organización de la sesión", async () => {
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.leer).toHaveBeenCalledWith("org1");
    expect(m.crear).toHaveBeenCalledWith({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_GUARDADA });
  });

  it("apiKey solo con espacios: se trata como ausente y usa la guardada", async () => {
    await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: "   " });
    expect(m.leer).toHaveBeenCalledWith("org1");
  });

  it("sin key en el cuerpo ni guardada: 400 sin llamar al proveedor", async () => {
    m.leer.mockResolvedValue(null);
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox" });
    expect(res.status).toBe(400);
    expect((await res.json()).ok).toBe(false);
    expect(m.crear).not.toHaveBeenCalled();
  });

  it("la respuesta solo trae ok y mensaje, nunca la key (ni la del cuerpo ni la guardada)", async () => {
    m.probar.mockResolvedValue({ ok: true, mensaje: "Conexión correcta.", apiKey: KEY_BODY, cabeceras: { a: KEY_GUARDADA } });
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["mensaje", "ok"]);
    expect(JSON.stringify(body)).not.toContain(KEY_BODY);
    expect(JSON.stringify(body)).not.toContain(KEY_GUARDADA);
  });

  it("proveedor rechaza la conexión: 400 con el mensaje", async () => {
    m.probar.mockResolvedValue({ ok: false, mensaje: "API key inválida." });
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, mensaje: "API key inválida." });
  });

  it("error de autenticación del proveedor: 502 con mensaje saneado", async () => {
    m.probar.mockRejectedValue(new ProveedorDTEError("AUTENTICACION", "El proveedor rechazó la API key."));
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain(KEY_BODY);
  });

  it("falla interna: 500 genérico, sin filtrar el error ni la key", async () => {
    m.probar.mockRejectedValue(new Error(`secreto-interno ${KEY_BODY}`));
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_BODY });
    expect(res.status).toBe(500);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain("secreto-interno");
    expect(texto).not.toContain(KEY_BODY);
  });

  it("falla al leer/descifrar la key guardada: 500 genérico sin detalles", async () => {
    m.leer.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ proveedor: "openfactura", ambiente: "sandbox" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

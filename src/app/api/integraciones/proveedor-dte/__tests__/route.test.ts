import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ProveedorDTEError } from "@/lib/services/sii/proveedores/errores";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  guardar: vi.fn(),
  leerEstado: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.limite,
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));
vi.mock("@/lib/services/sii/proveedores/credenciales", () => ({
  guardarIntegracionDTE: m.guardar,
  leerEstadoPublicoIntegracion: m.leerEstado,
}));

import { GET, PUT } from "../route";

const KEY_SECRETA = "sk_live_SUPERSECRETA_1234";

const estadoPublico = {
  configurado: true,
  proveedor: "openfactura",
  ambiente: "sandbox",
  apiKeyEnmascarada: "••••1234",
};

const get = () =>
  GET(new NextRequest("http://localhost/api/integraciones/proveedor-dte", { headers: { Authorization: "Bearer t" } }));

const put = (cuerpo: unknown, crudo = false) =>
  PUT(
    new NextRequest("http://localhost/api/integraciones/proveedor-dte", {
      method: "PUT",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
  );

const valido = { proveedor: "openfactura", ambiente: "sandbox", apiKey: KEY_SECRETA, codigoSucursalSII: "123" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "owner", rolAplicacion: "ADMIN" },
  });
  m.limite.mockResolvedValue({ allowed: true, remaining: 99, resetIn: 1000, limit: 100 });
  m.leerEstado.mockResolvedValue(estadoPublico);
  m.guardar.mockResolvedValue(estadoPublico);
});

describe("GET /api/integraciones/proveedor-dte", () => {
  it("cualquier staff autenticado puede ver el estado (sin lista de roles)", async () => {
    await get();
    expect(m.sesion.mock.calls[0][1]).toBeUndefined();
  });

  it("sin sesión: responde con el estado de la sesión y no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 401, error: "Sesión inválida." });
    const res = await get();
    expect(res.status).toBe(401);
    expect(m.leerEstado).not.toHaveBeenCalled();
  });

  it("lee el estado de la organización de la sesión, sin caché compartida", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(m.leerEstado).toHaveBeenCalledWith("org1");
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual(estadoPublico);
  });

  it("la respuesta solo trae la key enmascarada", async () => {
    const texto = JSON.stringify(await (await get()).json());
    expect(texto).toContain("••••1234");
    expect(texto).not.toContain("apiKeyCifrada");
    expect(texto).not.toContain(KEY_SECRETA);
  });

  it("error del proveedor/configuración: mensaje saneado con su estado", async () => {
    m.leerEstado.mockRejectedValue(new ProveedorDTEError("CONFIGURACION", "No se pudo leer la API key."));
    const res = await get();
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("No se pudo leer la API key.");
  });

  it("falla interna: 500 genérico, sin filtrar el error", async () => {
    m.leerEstado.mockRejectedValue(new Error("secreto-interno"));
    const res = await get();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

describe("PUT /api/integraciones/proveedor-dte", () => {
  it("solo SUPER_ADMIN y ADMIN pueden configurar", async () => {
    await put(valido);
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN"]);
  });

  it("sin permiso: no guarda nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await put(valido);
    expect(res.status).toBe(403);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("miembro de solo lectura (lector): 403 y no guarda", async () => {
    m.sesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u1", organizationId: "org1", role: "lector", rolAplicacion: "ADMIN" },
    });
    const res = await put(valido);
    expect(res.status).toBe(403);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429 con clave por organización", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 9000, limit: 100 });
    const res = await put(valido);
    expect(res.status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("dte-config:org1");
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it.each([
    ["proveedor desconocido", { ...valido, proveedor: "otro" }],
    ["ambiente inválido", { ...valido, ambiente: "pruebas" }],
    ["sin ambiente", { proveedor: "openfactura" }],
    ["apiKey demasiado larga", { ...valido, apiKey: "k".repeat(201) }],
    ["cuerpo nulo", null],
  ])("entrada inválida (%s): 400 y no guarda", async (_n, cuerpo) => {
    const res = await put(cuerpo);
    expect(res.status).toBe(400);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("JSON ilegible: 400", async () => {
    const res = await put("{roto", true);
    expect(res.status).toBe(400);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("guarda con la organización y el usuario de la sesión, no del cuerpo", async () => {
    const res = await put({ ...valido, organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.guardar).toHaveBeenCalledWith("org1", "u1", {
      proveedor: "openfactura",
      ambiente: "sandbox",
      apiKey: KEY_SECRETA,
      codigoSucursalSII: "123",
    });
  });

  it("permite actualizar sin reenviar la apiKey", async () => {
    const res = await put({ proveedor: "openfactura", ambiente: "produccion" });
    expect(res.status).toBe(200);
    expect(m.guardar).toHaveBeenCalledWith("org1", "u1", { proveedor: "openfactura", ambiente: "produccion" });
  });

  it("la respuesta nunca incluye la API key enviada, solo el estado público", async () => {
    const res = await put(valido);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain(KEY_SECRETA);
    expect(texto).toContain("••••1234");
  });

  it("sin clave de cifrado en el servidor: 409 saneado, sin la key", async () => {
    m.guardar.mockRejectedValue(
      new ProveedorDTEError("CONFIGURACION", "El servidor no tiene configurada la clave de cifrado."),
    );
    const res = await put(valido);
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain(KEY_SECRETA);
  });

  it("falla interna: 500 genérico, sin filtrar el error ni la key", async () => {
    m.guardar.mockRejectedValue(new Error(`secreto-interno ${KEY_SECRETA}`));
    const res = await put(valido);
    expect(res.status).toBe(500);
    const texto = JSON.stringify(await res.json());
    expect(texto).not.toContain("secreto-interno");
    expect(texto).not.toContain(KEY_SECRETA);
  });
});

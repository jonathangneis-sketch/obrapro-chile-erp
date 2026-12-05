import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  DteConflictoError,
  DteNoDisponibleError,
  DtePersistenciaError,
  DteSolicitudInvalidaError,
  ProveedorDTEError,
} from "@/lib/services/sii/proveedores/errores";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  emitir: vi.fn(),
  modulo: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: m.limite,
  rateLimitHeaders: () => ({ "X-RateLimit-Limit": "5" }),
  EXPORT_RATE_LIMIT: { windowMs: 60_000, max: 5 },
  API_RATE_LIMIT: { windowMs: 60_000, max: 100 },
}));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));
vi.mock("@/lib/services/sii/dteProvider", () => ({ emitirDTEReal: m.emitir }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, crudo = false) =>
  POST(
    new NextRequest("http://localhost/api/integraciones/sii-dte", {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
    }),
  );

const facturaNueva = {
  documento: "factura",
  claveIdempotencia: "clave-1234",
  afecta: true,
  monto: 119000,
  entidad: "Cliente SpA",
  fechaVencimiento: "2026-12-31",
  receptor: { rut: "76.123.456-7", giro: "Construcción", direccion: "Calle 1", comuna: "Santiago" },
};

beforeEach(() => {
  vi.clearAllMocks();
  m.modulo.mockResolvedValue({ ok: true });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "CONTADOR" },
  });
  m.limite.mockResolvedValue({ allowed: true, remaining: 4, resetIn: 1000, limit: 5 });
  m.emitir.mockResolvedValue({ ok: true, folio: 77 });
});

describe("POST /api/integraciones/sii-dte", () => {
  it("exige rol de facturación (SUPER_ADMIN, ADMIN, CONTADOR) y no otros", async () => {
    await llamar(facturaNueva);
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "CONTADOR"]);
  });

  it("sin sesión o sin rol: responde con el estado de la sesión y no emite", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar(facturaNueva);
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Tu rol no tiene permiso.");
    expect(m.emitir).not.toHaveBeenCalled();
    expect(m.limite).not.toHaveBeenCalled();
  });

  it("miembro de solo lectura (lector): 403 y no emite", async () => {
    m.sesion.mockResolvedValue({
      ok: true,
      sesion: { uid: "u1", organizationId: "org1", role: "lector", rolAplicacion: "CONTADOR" },
    });
    const res = await llamar(facturaNueva);
    expect(res.status).toBe(403);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("límite de solicitudes: 429 por organización y no emite", async () => {
    m.limite.mockResolvedValue({ allowed: false, remaining: 0, resetIn: 30_000, limit: 5 });
    const res = await llamar(facturaNueva);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("30");
    expect(m.limite.mock.calls[0][0]).toBe("dte:org1");
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("plan sin módulo Finanzas: 402 y no emite", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Finanzas y Tesorería no está incluido en el plan." });
    const res = await llamar(facturaNueva);
    expect(res.status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "finanzas");
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("JSON inválido: 400", async () => {
    const res = await llamar("{no es json", true);
    expect(res.status).toBe(400);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it.each([
    ["sin documento", {}],
    ["documento desconocido", { documento: "boleta" }],
    ["cuerpo nulo", null],
  ])("tipo de documento no soportado (%s): 400", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("factura nueva: organización y usuario salen de la sesión, no del cuerpo", async () => {
    const res = await llamar({ ...facturaNueva, organizationId: "orgAjena", uid: "otro" });
    expect(res.status).toBe(200);
    expect(m.emitir).toHaveBeenCalledTimes(1);
    const sol = m.emitir.mock.calls[0][0];
    expect(sol).toMatchObject({
      organizationId: "org1",
      uid: "u1",
      documento: "factura",
      claveIdempotencia: "clave-1234",
    });
    expect(JSON.stringify(sol)).not.toContain("orgAjena");
    expect(res.headers.get("X-RateLimit-Limit")).toBe("5");
    expect(await res.json()).toEqual({ ok: true, folio: 77 });
  });

  it("factura nueva: el nombre del receptor es la entidad y el emisor no viene del cliente", async () => {
    await llamar({ ...facturaNueva, emisor: { rut: "1-9" } });
    const sol = m.emitir.mock.calls[0][0];
    expect(sol.datos.receptor).toMatchObject({ rut: "76.123.456-7", razonSocial: "Cliente SpA" });
    expect(sol.datos.monto).toBe(119000);
    expect(JSON.stringify(sol)).not.toContain('"emisor"');
  });

  it("factura nueva: afecta es verdadero por defecto", async () => {
    await llamar({ ...facturaNueva, afecta: undefined });
    expect(m.emitir.mock.calls[0][0].datos.afecta).toBe(true);
  });

  it.each([
    ["monto cero", { ...facturaNueva, monto: 0 }],
    ["monto negativo", { ...facturaNueva, monto: -5 }],
    ["monto decimal", { ...facturaNueva, monto: 100.5 }],
    ["monto sobre el máximo", { ...facturaNueva, monto: 10_000_000_000 }],
    ["clave de idempotencia corta", { ...facturaNueva, claveIdempotencia: "abc" }],
    ["clave de idempotencia con caracteres raros", { ...facturaNueva, claveIdempotencia: "clave con espacios" }],
    ["fecha de vencimiento inválida", { ...facturaNueva, fechaVencimiento: "31-12-2026" }],
    ["sin receptor", { ...facturaNueva, receptor: undefined }],
    ["entidad vacía", { ...facturaNueva, entidad: "" }],
    ["descripción demasiado larga", { ...facturaNueva, descripcion: "x".repeat(81) }],
  ])("factura nueva con datos inválidos (%s): 400 y no emite", async (_n, cuerpo) => {
    const res = await llamar(cuerpo);
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("BAD_REQUEST");
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("reintento de factura: solo pasa facturaId con la org de la sesión", async () => {
    const res = await llamar({ documento: "factura", facturaId: "f1", organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.emitir).toHaveBeenCalledWith({
      organizationId: "org1",
      uid: "u1",
      documento: "factura",
      facturaId: "f1",
    });
  });

  it("reintento con facturaId inválido: 400", async () => {
    const res = await llamar({ documento: "factura", facturaId: "" });
    expect(res.status).toBe(400);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  it("nota NC/ND: pasa notaId con la org de la sesión", async () => {
    const res = await llamar({ documento: "nota", notaId: "n1", organizationId: "orgAjena" });
    expect(res.status).toBe(200);
    expect(m.emitir).toHaveBeenCalledWith({
      organizationId: "org1",
      uid: "u1",
      documento: "nota",
      notaId: "n1",
    });
  });

  it("nota sin notaId: 400", async () => {
    const res = await llamar({ documento: "nota" });
    expect(res.status).toBe(400);
    expect(m.emitir).not.toHaveBeenCalled();
  });

  describe("errores de la capa DTE", () => {
    it("sin proveedor configurado: 409 con código SIN_PROVEEDOR", async () => {
      m.emitir.mockRejectedValue(new DteNoDisponibleError());
      const res = await llamar(facturaNueva);
      expect(res.status).toBe(409);
      expect((await res.json()).codigo).toBe("SIN_PROVEEDOR");
    });

    it("solicitud inválida del servicio: 400", async () => {
      m.emitir.mockRejectedValue(new DteSolicitudInvalidaError("Falta el giro."));
      const res = await llamar(facturaNueva);
      expect(res.status).toBe(400);
      expect((await res.json()).codigo).toBe("SOLICITUD_INVALIDA");
    });

    it("conflicto (ya emitida o en curso): 409", async () => {
      m.emitir.mockRejectedValue(new DteConflictoError("Ya emitida."));
      const res = await llamar(facturaNueva);
      expect(res.status).toBe(409);
      expect((await res.json()).codigo).toBe("CONFLICTO");
    });

    it("emitida pero no guardada: 500 con el folio y resultado incierto", async () => {
      m.emitir.mockRejectedValue(new DtePersistenciaError(321));
      const res = await llamar(facturaNueva);
      const body = await res.json();
      expect(res.status).toBe(500);
      expect(body).toMatchObject({ codigo: "EMITIDO_NO_GUARDADO", folio: 321, resultadoIncierto: true });
    });

    it.each([
      ["AUTENTICACION", 502],
      ["VALIDACION", 422],
      ["LIMITE", 429],
      ["TIEMPO_AGOTADO", 504],
      ["CONFIGURACION", 409],
    ] as const)("error del proveedor %s: HTTP %i con el mensaje saneado", async (codigo, status) => {
      m.emitir.mockRejectedValue(
        new ProveedorDTEError(codigo, "Mensaje seguro.", { resultadoIncierto: true, reintentable: true }),
      );
      const res = await llamar(facturaNueva);
      const body = await res.json();
      expect(res.status).toBe(status);
      expect(body).toMatchObject({
        error: "Mensaje seguro.",
        codigo,
        reintentable: true,
        resultadoIncierto: true,
      });
    });

    it("error inesperado: 500 genérico, sin filtrar el mensaje interno", async () => {
      m.emitir.mockRejectedValue(new Error("secreto-interno apiKey=abc123"));
      const res = await llamar(facturaNueva);
      expect(res.status).toBe(500);
      const texto = JSON.stringify(await res.json());
      expect(texto).not.toContain("secreto-interno");
      expect(texto).not.toContain("abc123");
    });

    it("la respuesta de error no incluye cabeceras, key ni cuerpo de la petición", async () => {
      m.emitir.mockRejectedValue(
        new ProveedorDTEError("PROVEEDOR", "El proveedor falló.", { status: 500, codigoProveedor: "OF-07" }),
      );
      const res = await llamar(facturaNueva);
      const body = await res.json();
      expect(Object.keys(body).sort()).toEqual(["codigo", "error", "reintentable", "resultadoIncierto"]);
    });
  });
});

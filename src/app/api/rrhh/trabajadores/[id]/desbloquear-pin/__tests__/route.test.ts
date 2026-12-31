import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  leer: vi.fn(),
  actualizar: vi.fn(),
  guardar: vi.fn(),
  auditar: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiSession")>()),
  verificarSesionStaff: m.sesion,
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: m.limite,
  getClientIp: () => "1.2.3.4",
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    // `pin_firmas` vacío: los contadores salen de la ficha (registro antiguo).
    collection: (col: string) => ({
      doc: () => ({ get: col === "trabajadores" ? m.leer : async () => ({ data: () => undefined }) }),
    }),
    runTransaction: async (fn: (tx: unknown) => Promise<void>) =>
      fn({
        get: (ref: { get: () => Promise<unknown> }) => ref.get(),
        set: (_ref: unknown, datos: unknown) => m.guardar(datos),
        update: (_ref: unknown, datos: unknown) => m.actualizar(datos),
      }),
  }),
}));
vi.mock("@/lib/services/auditLogService", () => ({
  AuditLogService: class {
    registrar = m.auditar;
  },
}));

import { POST } from "../route";

const llamar = (id = "t1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/desbloquear-pin`, {
      method: "POST",
      headers: { Authorization: "Bearer t" },
    }),
    { params: Promise.resolve({ id }) },
  );

const ficha = (extra: Record<string, unknown> = {}) => ({
  exists: true,
  data: () => ({
    organizationId: "org1",
    pinFirmaHash: "h",
    pinFirmaSalt: "s",
    pinIntentosFallidos: 0,
    pinBloqueadoHasta: Date.now() + 600_000,
    ...extra,
  }),
});

beforeEach(() => {
  vi.clearAllMocks();
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "rrhh1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.limite.mockResolvedValue({ allowed: true });
  m.leer.mockResolvedValue(ficha());
  m.actualizar.mockResolvedValue(undefined);
  m.auditar.mockResolvedValue(undefined);
  vi.mocked(verificarModuloDelPlan).mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/trabajadores/[id]/desbloquear-pin", () => {
  it("sin sesión de nómina: se rechaza y no toca nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Sin permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.leer).not.toHaveBeenCalled();
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("exige roles de nómina (no jefes de obra)", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["RRHH", "ADMIN"]));
    expect(roles).not.toContain("JEFE_TERRENO");
    expect(roles).not.toContain("GERENTE_PROYECTO");
  });

  it("módulo RRHH no contratado: se rechaza", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValue({ ok: false, status: 403, error: "Plan." } as never);
    expect((await llamar()).status).toBe(403);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("tope de solicitudes: 429", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    expect((await llamar()).status).toBe(429);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("trabajador de OTRA organización: 404 y no desbloquea", async () => {
    m.leer.mockResolvedValue(ficha({ organizationId: "otraOrg" }));
    const res = await llamar();
    expect(res.status).toBe(404);
    expect(m.auditar).not.toHaveBeenCalled();
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("trabajador inexistente: 404", async () => {
    m.leer.mockResolvedValue({ exists: false, data: () => undefined });
    expect((await llamar()).status).toBe(404);
  });

  it("bloqueado: audita (quién, rol, IP) y luego deja los contadores en cero", async () => {
    m.leer.mockResolvedValue(ficha({ pinIntentosFallidos: 0 }));
    const res = await llamar("t1");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, yaLibre: false });
    expect(m.auditar).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "trabajador",
        entidadId: "t1",
        accion: "pin_desbloqueado",
        realizadoPor: "rrhh1",
        rolUsuario: "RRHH",
        ipCliente: "1.2.3.4",
      }),
    );
    expect(m.guardar).toHaveBeenCalledWith(expect.objectContaining({ intentosFallidos: 0, bloqueadoHasta: 0, hash: "h" }));
    expect(m.auditar.mock.invocationCallOrder[0]).toBeLessThan(m.guardar.mock.invocationCallOrder[0]);
  });

  it("también limpia un contador de fallos aunque no esté bloqueado", async () => {
    m.leer.mockResolvedValue(ficha({ pinBloqueadoHasta: 0, pinIntentosFallidos: 3 }));
    expect((await llamar()).status).toBe(200);
    expect(m.guardar).toHaveBeenCalledWith(expect.objectContaining({ intentosFallidos: 0, bloqueadoHasta: 0 }));
  });

  it("ya libre: no escribe ni audita", async () => {
    m.leer.mockResolvedValue(ficha({ pinBloqueadoHasta: 0, pinIntentosFallidos: 0 }));
    const res = await llamar();
    expect(await res.json()).toEqual({ ok: true, yaLibre: true });
    expect(m.auditar).not.toHaveBeenCalled();
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("si la bitácora falla, NO desbloquea y no filtra el error", async () => {
    m.auditar.mockRejectedValue(new Error("detalle interno de firestore"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("detalle interno");
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  it("tope por trabajador: agotado => 429 sin auditar ni desbloquear, y la clave incluye organización y trabajador", async () => {
    m.limite.mockImplementation(async (clave: string) => ({ allowed: !clave.startsWith("desbloquear-pin-trab:") }));
    const res = await llamar("t1");
    expect(res.status).toBe(429);
    expect(m.auditar).not.toHaveBeenCalled();
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.actualizar).not.toHaveBeenCalled();
    const claves = m.limite.mock.calls.map((c) => c[0] as string);
    expect(claves).toContain("desbloquear-pin-trab:org1:t1");
  });

  it("el tope por trabajador no se gasta con un trabajador ajeno ni con uno ya libre", async () => {
    m.leer.mockResolvedValue(ficha({ organizationId: "otraOrg" }));
    await llamar();
    m.leer.mockResolvedValue(ficha({ pinBloqueadoHasta: 0, pinIntentosFallidos: 0 }));
    await llamar();
    const claves = m.limite.mock.calls.map((c) => c[0] as string);
    expect(claves.some((k) => k.startsWith("desbloquear-pin-trab:"))).toBe(false);
  });

  it("si el plan o el tope lanzan, responde 500 propio sin filtrar", async () => {
    vi.mocked(verificarModuloDelPlan).mockRejectedValue(new Error("detalle interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("detalle interno");
  });

  it("nunca devuelve el hash ni cambia el PIN: solo lo traslada y limpia el contador", async () => {
    m.leer.mockResolvedValue(ficha({ pinFirmaHash: "H", pinFirmaSalt: "S" }));
    const res = await llamar();
    expect(JSON.stringify(await res.json())).not.toMatch(/pinFirmaHash|pinFirmaSalt/);
    expect(m.guardar.mock.calls[0][0]).toMatchObject({ hash: "H", salt: "S", trabajadorId: "t1" });
  });
});

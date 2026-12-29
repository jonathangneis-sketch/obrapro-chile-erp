import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  limite: vi.fn(),
  get: vi.fn(),
  donde: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite }));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => {
    const consulta: { where: (...a: unknown[]) => unknown; get: typeof m.get } = {
      where: (...a: unknown[]) => {
        m.donde(...a);
        return consulta;
      },
      get: m.get,
    };
    return { collection: () => consulta };
  },
}));

import { GET } from "../route";

const FICHA = {
  organizationId: "org1",
  nombres: "Ana",
  apellidos: "Pérez",
  cargoId: "carpintero",
  rut: "12345678-5",
  proyectoId: "obra1",
  estado: "activo",
  sueldoBase: 900000,
  afp: "Modelo",
  datosBancarios: { banco: "BancoSecreto", numeroCuenta: "98765432" },
};

const llamar = (qs = "") =>
  GET(new NextRequest(`http://localhost/api/rrhh/dotacion${qs}`, { headers: { Authorization: "Bearer t" } }));

const conRol = (rolAplicacion: string) =>
  m.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  conRol("JEFE_TERRENO");
  m.limite.mockResolvedValue({ allowed: true });
  m.get.mockResolvedValue({ docs: [{ id: "12345678-5", data: () => FICHA }] });
});

describe("GET /api/rrhh/dotacion", () => {
  it("permite nómina, gerente de proyecto y jefe de terreno; nadie más", async () => {
    await llamar();
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(expect.arrayContaining(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR", "GERENTE_PROYECTO", "JEFE_TERRENO"]));
    expect(roles).not.toContain("BODEGUERO");
    expect(roles).not.toContain("CLIENTE");
  });

  it("plan sin el módulo RRHH: 402 y no procesa nada", async () => {
    vi.mocked(verificarModuloDelPlan).mockResolvedValueOnce({ ok: false, status: 402, error: "Tu plan no incluye RRHH." });
    const res = await llamar();
    expect(res.status).toBe(402);
    expect(await res.json()).toEqual({ error: "Tu plan no incluye RRHH." });
  });

  it("sin permiso: no lee nada", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso." });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("jefe de terreno recibe SOLO nombre, cargo, obra y estado", async () => {
    const res = await llamar();
    const body = await res.json();
    expect(body.fichaCompleta).toBe(false);
    expect(body.trabajadores).toEqual([
      { id: "12345678-5", proyectoId: "obra1", rut: "12345678-5", nombres: "Ana", apellidos: "Pérez", cargoId: "carpintero", estado: "activo" },
    ]);
    const texto = JSON.stringify(body);
    for (const prohibido of ["900000", "Modelo", "98765432", "BancoSecreto", "sueldoBase", "datosBancarios"]) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it("gerente de proyecto tampoco recibe sueldo ni banco", async () => {
    conRol("GERENTE_PROYECTO");
    const body = await (await llamar()).json();
    expect(body.fichaCompleta).toBe(false);
    expect(JSON.stringify(body)).not.toContain("900000");
  });

  it.each(["RRHH", "ADMIN", "SUPER_ADMIN", "CONTADOR"])("%s recibe la ficha completa", async (rol) => {
    conRol(rol);
    const body = await (await llamar()).json();
    expect(body.fichaCompleta).toBe(true);
    expect(body.trabajadores[0].sueldoBase).toBe(900000);
    expect(body.trabajadores[0].id).toBe("12345678-5");
  });

  it("filtra por la organización del token y solo activos", async () => {
    await llamar();
    expect(m.donde).toHaveBeenCalledWith("organizationId", "==", "org1");
    expect(m.donde).toHaveBeenCalledWith("estado", "==", "activo");
  });

  it("una organización enviada en la URL se ignora", async () => {
    await llamar("?organizationId=orgAjena");
    expect(m.donde).not.toHaveBeenCalledWith("organizationId", "==", "orgAjena");
  });

  it("proyectoId filtra por obra", async () => {
    await llamar("?proyectoId=obra7");
    expect(m.donde).toHaveBeenCalledWith("proyectoId", "==", "obra7");
  });

  it("límite de solicitudes: 429 sin leer", async () => {
    m.limite.mockResolvedValue({ allowed: false });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("falla interna: 500 sin filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });

  it("todos=1 trae también las fichas no activas, solo para nómina", async () => {
    conRol("RRHH");
    await llamar("?todos=1");
    expect(m.donde).not.toHaveBeenCalledWith("estado", "==", "activo");
    m.donde.mockClear();
    conRol("JEFE_TERRENO");
    await llamar("?todos=1");
    expect(m.donde).toHaveBeenCalledWith("estado", "==", "activo");
  });
});

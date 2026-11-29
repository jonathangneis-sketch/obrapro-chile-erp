import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const m = vi.hoisted(() => ({
  token: vi.fn(),
  modulo: vi.fn(),
  where: vi.fn(),
  get: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({}),
  adminDb: () => ({
    collection: (col: string) => ({
      where: (campo: string, op: string, valor: unknown) => {
        m.where(col, campo, op, valor);
        return { get: m.get };
      },
    }),
  }),
}));
// Sesión de staff REAL con el token decodificado simulado: prueba la lista de roles de verdad.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));

import { GET } from "../route";

const llamar = (auth: string | null = "Bearer t", query = "") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/ley-karin${query}`, {
      headers: auth ? { Authorization: auth } : {},
    }),
  );

const tokenStaff = (rolAplicacion = "RRHH", extra: Record<string, unknown> = {}) => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion,
  email_verified: true,
  firebase: { sign_in_provider: "password" },
  ...extra,
});

const fecha = (iso: string) => ({ toDate: () => new Date(iso) });
const doc = (id: string, datos: Record<string, unknown>) => ({ id, data: () => datos });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.token.mockResolvedValue(tokenStaff());
  m.modulo.mockResolvedValue({ ok: true });
  m.get.mockResolvedValue({ docs: [] });
});

describe("GET /api/rrhh/ley-karin", () => {
  it("sin token: 401", async () => {
    expect((await llamar(null)).status).toBe(401);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("token inválido: 401", async () => {
    m.token.mockRejectedValue(new Error("expirado"));
    expect((await llamar()).status).toBe(401);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await llamar()).status).toBe(403);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("confidencialidad: CONTADOR, JEFE_TERRENO o sin rol → 403", async () => {
    for (const rol of ["CONTADOR", "JEFE_TERRENO", "GERENTE_PROYECTO", ""]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(403);
    }
    expect(m.get).not.toHaveBeenCalled();
  });

  it("SUPER_ADMIN, ADMIN y RRHH sí acceden", async () => {
    for (const rol of ["SUPER_ADMIN", "ADMIN", "RRHH"]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(200);
    }
  });

  it("correo sin verificar: 403", async () => {
    m.token.mockResolvedValue(tokenStaff("RRHH", { email_verified: false }));
    expect((await llamar()).status).toBe(403);
  });

  it("módulo RRHH fuera del plan: responde el estado del guard", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(402);
    expect(m.modulo).toHaveBeenCalledWith("org1", "rrhh");
    expect(m.get).not.toHaveBeenCalled();
  });

  it("filtra por la organización del token (ignora parámetros del cliente)", async () => {
    await llamar("Bearer t", "?organizationId=org2&organizacionId=org2");
    expect(m.where).toHaveBeenCalledWith("denuncias_karin", "organizacionId", "==", "org1");
    expect(m.where).toHaveBeenCalledTimes(1);
  });

  it("denuncia anónima: nunca devuelve nombre ni RUT del denunciante", async () => {
    m.get.mockResolvedValue({
      docs: [
        doc("d1", {
          anonima: true,
          denuncianteNombre: "Secreta",
          denuncianteRut: "15000000-9",
          estado: "ingresada",
          fechaDenuncia: fecha("2026-11-20T12:00:00Z"),
        }),
        doc("d2", {
          anonima: false,
          denuncianteNombre: "Ana Pérez",
          denuncianteRut: "16000000-7",
          estado: "en_investigacion",
          fechaDenuncia: fecha("2026-11-20T12:00:00Z"),
        }),
      ],
    });
    const body = await (await llamar()).json();
    const d1 = body.denuncias.find((d: { id: string }) => d.id === "d1");
    const d2 = body.denuncias.find((d: { id: string }) => d.id === "d2");
    expect(d1.denuncianteNombre).toBeNull();
    expect(d1.denuncianteRut).toBeNull();
    expect(JSON.stringify(d1)).not.toContain("Secreta");
    expect(JSON.stringify(d1)).not.toContain("15000000-9");
    expect(d2.denuncianteNombre).toBe("Ana Pérez");
    expect(d2.denuncianteRut).toBe("16000000-7");
  });

  it("forma y orden: abiertas por urgencia primero, resueltas al final; estado desconocido → ingresada", async () => {
    const hoy = new Date().toISOString();
    m.get.mockResolvedValue({
      docs: [
        doc("resuelta", { estado: "resuelta", fechaDenuncia: fecha("2026-01-05T12:00:00Z") }),
        doc("reciente", { estado: "inventado", fechaDenuncia: fecha(hoy), tipo: "acoso_laboral" }),
        doc("vencida", { estado: "ingresada", fechaDenuncia: fecha("2026-01-05T12:00:00Z") }),
      ],
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.denuncias.map((d: { id: string }) => d.id)).toEqual(["vencida", "reciente", "resuelta"]);
    const reciente = body.denuncias[1];
    expect(reciente).toMatchObject({
      id: "reciente",
      estado: "ingresada",
      tipo: "acoso_laboral",
      anonima: false,
      testigos: [],
      plazo: { severidad: expect.any(String), cerrado: false, texto: expect.any(String) },
    });
    expect(body.denuncias[0].plazo.severidad).toBe("vencido");
    expect(body.denuncias[2].plazo.cerrado).toBe(true);
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

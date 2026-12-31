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
// Sesión de staff REAL con el token decodificado simulado.
vi.mock("@/lib/auth/verificacionRevocada", () => ({ verificarTokenConRevocacion: m.token }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: m.modulo }));

import { GET } from "../route";

const llamar = (auth: string | null = "Bearer t", query = "") =>
  GET(
    new NextRequest(`http://localhost/api/rrhh/derechos-arcop${query}`, {
      headers: auth ? { Authorization: auth } : {},
    }),
  );

const tokenStaff = (rolAplicacion = "RRHH") => ({
  uid: "u1",
  organizationId: "org1",
  role: "editor",
  rolAplicacion,
  email_verified: true,
  firebase: { sign_in_provider: "password" },
});

const haceDias = (dias: number) => ({ toDate: () => new Date(Date.now() - dias * 86_400_000) });
const doc = (id: string, datos: Record<string, unknown>) => ({ id, data: () => datos });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.token.mockResolvedValue(tokenStaff());
  m.modulo.mockResolvedValue({ ok: true });
  m.get.mockResolvedValue({ docs: [] });
});

describe("GET /api/rrhh/derechos-arcop", () => {
  it("sin token: 401", async () => {
    expect((await llamar(null)).status).toBe(401);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("token del portal: 403", async () => {
    m.token.mockResolvedValue({ uid: "p1", portal: true, portalOrgId: "org1", trabajadorId: "15000000-9" });
    expect((await llamar()).status).toBe(403);
    expect(m.get).not.toHaveBeenCalled();
  });

  it("CONTADOR queda fuera a propósito (y cualquier otro rol): 403", async () => {
    for (const rol of ["CONTADOR", "JEFE_TERRENO", "BODEGUERO"]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(403);
    }
    expect(m.get).not.toHaveBeenCalled();
  });

  it("SUPER_ADMIN, ADMIN y RRHH acceden", async () => {
    for (const rol of ["SUPER_ADMIN", "ADMIN", "RRHH"]) {
      m.token.mockResolvedValue(tokenStaff(rol));
      expect((await llamar()).status).toBe(200);
    }
  });

  it("sin RR.HH. en el plan igual se ven las solicitudes: el plazo legal sigue corriendo", async () => {
    m.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin RRHH." });
    expect((await llamar()).status).toBe(200);
  });

  it("filtra por la organización del token, no por parámetros del cliente", async () => {
    await llamar("Bearer t", "?organizationId=org2");
    expect(m.where).toHaveBeenCalledWith("solicitudes_arcop", "organizationId", "==", "org1");
    expect(m.where).toHaveBeenCalledTimes(1);
  });

  it("forma y orden por urgencia: vencido → por vencer → ok (menos días primero)", async () => {
    m.get.mockResolvedValue({
      docs: [
        doc("ok-holgado", { derecho: "rectificacion", estado: "pendiente", creadoEn: haceDias(1), trabajadorId: "15000000-9", detalle: "a" }),
        doc("vencida", { derecho: "cancelacion", estado: "pendiente", creadoEn: haceDias(40), trabajadorId: "16000000-7", detalle: "b" }),
        doc("por-vencer", { derecho: "oposicion", estado: "pendiente", creadoEn: haceDias(27), trabajadorId: "17000000-5", detalle: "c" }),
        doc("ok-menos", { derecho: "rectificacion", estado: "pendiente", creadoEn: haceDias(10), trabajadorId: "15000000-9", detalle: "d" }),
      ],
    });
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.solicitudes.map((s: { id: string }) => s.id)).toEqual(["vencida", "por-vencer", "ok-menos", "ok-holgado"]);
    expect(body.solicitudes[0]).toMatchObject({
      id: "vencida",
      trabajadorId: "16000000-7",
      derecho: "cancelacion",
      derechoLabel: expect.any(String),
      estado: "pendiente",
      severidad: "vencido",
      puedeProrrogarse: false,
      fechaSolicitud: expect.any(String),
      fechaLimite: expect.any(String),
      plazoTexto: expect.any(String),
    });
    expect(body.solicitudes[3].puedeProrrogarse).toBe(true);
  });

  it("falla interna: 500 genérico sin filtrar el error", async () => {
    m.get.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar();
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
  });
});

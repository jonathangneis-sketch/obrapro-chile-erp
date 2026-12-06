import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
}));

import { GET } from "../route";

const llamar = (id: string, qs: string) =>
  GET(new Request(`http://localhost/api/proyectos/${id}/partes-diarios${qs}`), {
    params: Promise.resolve({ id }),
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org-1", rolAplicacion: "JEFE_TERRENO" },
  });
  m.db = crearDbMemoria({
    "proyectos/p-1": { organizationId: "org-1", nombre: "Obra 1" },
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Obra Ajena" },
    "proyectos/p-1/partes_diarios/2026-12-01": {
      fecha: "2026-12-01",
      estado: "cerrado",
      numero: 12,
      cerradoPor: { nombre: "Juan Pérez" },
      observaciones: "Hormigonado losa piso 2",
    },
    "proyectos/p-ajeno/partes_diarios/2026-12-01": {
      fecha: "2026-12-01",
      estado: "cerrado",
      numero: 1,
      observaciones: "Secreto ajeno",
    },
  });
});

describe("GET /api/proyectos/[id]/partes-diarios", () => {
  it("401 sin sesión", async () => {
    m.verificarSesion.mockResolvedValue({ ok: false, status: 401, error: "No autorizado" });
    expect((await llamar("p-1", "?desde=2026-12-01&hasta=2026-12-05")).status).toBe(401);
  });

  it("400 con fechas inválidas o rango invertido", async () => {
    expect((await llamar("p-1", "?desde=2026-02-30&hasta=2026-03-01")).status).toBe(400);
    expect((await llamar("p-1", "?desde=2026-12-10&hasta=2026-12-01")).status).toBe(400);
  });

  it("413 cuando el rango supera 366 días", async () => {
    expect((await llamar("p-1", "?desde=2025-01-01&hasta=2026-12-01")).status).toBe(413);
  });

  it("404 aislamiento: un proyecto de otra organización no devuelve partes", async () => {
    const res = await llamar("p-ajeno", "?desde=2026-12-01&hasta=2026-12-05");
    expect(res.status).toBe(404);
  });

  it("200 devuelve el historial de la propia obra", async () => {
    const res = await llamar("p-1", "?desde=2026-12-01&hasta=2026-12-05");
    expect(res.status).toBe(200);
    const data = (await res.json()) as { partes: Array<{ fecha: string; numero: number; estado: string }> };
    expect(data.partes).toHaveLength(1);
    expect(data.partes[0]).toMatchObject({ fecha: "2026-12-01", numero: 12, estado: "cerrado" });
  });
});


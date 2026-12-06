import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificarSesion: vi.fn(),
  getUser: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: m.verificarSesion,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => m.db!.db,
  adminAuth: () => ({ getUser: m.getUser }),
}));

import { POST } from "../route";

const llamar = (id: string, fecha: string, rawBody: string) =>
  POST(
    new Request(`http://localhost/api/proyectos/${id}/partes-diarios/${fecha}/anotaciones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: rawBody,
    }),
    { params: Promise.resolve({ id, fecha }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.verificarSesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org-1", rolAplicacion: "ITO" },
  });
  m.getUser.mockResolvedValue({ displayName: "María González" });
  m.db = crearDbMemoria({
    "usuarios/u1": { nombre: "María González", rut: "12.345.678-5", cargo: "ITO" },
    "proyectos/p-1": { organizationId: "org-1", nombre: "Obra 1" },
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Obra Ajena" },
    "proyectos/p-1/partes_diarios/2026-12-01": { estado: "cerrado", numero: 10 },
    "proyectos/p-1/partes_diarios/2026-12-02": { estado: "borrador" },
    "proyectos/p-ajeno/partes_diarios/2026-12-01": { estado: "cerrado", numero: 1 },
  });
});

describe("POST /api/proyectos/[id]/partes-diarios/[fecha]/anotaciones", () => {
  it("401/403 si verificarSesionStaff rechaza la sesión o el rol", async () => {
    m.verificarSesion.mockResolvedValueOnce({ ok: false, status: 401, error: "No autorizado" });
    expect((await llamar("p-1", "2026-12-01", JSON.stringify({ texto: "Ok", motivo: "Aclaración" }))).status).toBe(401);

    m.verificarSesion.mockResolvedValueOnce({ ok: false, status: 403, error: "Sin permiso" });
    expect((await llamar("p-1", "2026-12-01", JSON.stringify({ texto: "Ok", motivo: "Aclaración" }))).status).toBe(403);
  });

  it("400 con body no JSON o texto/motivo vacío", async () => {
    expect((await llamar("p-1", "2026-12-01", "{roto")).status).toBe(400);
    expect((await llamar("p-1", "2026-12-01", JSON.stringify({ texto: "", motivo: "Motivo" }))).status).toBe(400);
  });

  it("404 aislamiento: no anota en proyecto de otra organización", async () => {
    const res = await llamar("p-ajeno", "2026-12-01", JSON.stringify({ texto: "Nota", motivo: "Aclaración" }));
    expect(res.status).toBe(404);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("409 si el parte todavía está en borrador", async () => {
    const res = await llamar("p-1", "2026-12-02", JSON.stringify({ texto: "Nota", motivo: "Aclaración" }));
    expect(res.status).toBe(409);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("422 si el perfil del firmante no tiene RUT válido", async () => {
    m.db!.docs.set("usuarios/u1", { nombre: "María", rut: "11.111.111-9", cargo: "ITO" });
    const res = await llamar("p-1", "2026-12-01", JSON.stringify({ texto: "Nota", motivo: "Aclaración" }));
    expect(res.status).toBe(422);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("201 camino feliz: guarda la anotación firmada en la subcolección del parte", async () => {
    const res = await llamar(
      "p-1",
      "2026-12-01",
      JSON.stringify({ texto: "Se recepciona acero sin observaciones", motivo: "Recepción en terreno" }),
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as { ok: boolean; id: string };
    expect(data.ok).toBe(true);
    expect(m.db!.escriturasEn("proyectos/p-1/partes_diarios/2026-12-01/anotaciones/")).toHaveLength(1);
  });
});

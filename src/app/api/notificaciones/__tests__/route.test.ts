import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ sesion: vi.fn(), listar: vi.fn(), marcar: vi.fn() }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: h.sesion }));
vi.mock("@/lib/services/notificaciones/bandeja", () => ({
  listarNotificaciones: h.listar,
  marcarLeidas: h.marcar,
}));

import { GET, POST } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "org-a", role: "owner", rolAplicacion: "ADMIN" } };
const post = (body: unknown) =>
  new Request("http://localhost/api/notificaciones", { method: "POST", body: JSON.stringify(body) }) as never;
const get = () => new Request("http://localhost/api/notificaciones") as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.sesion.mockResolvedValue(SESION);
  h.listar.mockResolvedValue([{ id: "a" }]);
  h.marcar.mockResolvedValue(1);
});

describe("/api/notificaciones", () => {
  it("sin sesión responde el rechazo y no toca la base", async () => {
    h.sesion.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await GET(get())).status).toBe(401);
    expect((await POST(post({ todas: true }))).status).toBe(401);
    expect(h.listar).not.toHaveBeenCalled();
    expect(h.marcar).not.toHaveBeenCalled();
  });

  it("GET lee con la organización y el rol de la sesión", async () => {
    const res = await GET(get());
    expect((await res.json()).notificaciones).toEqual([{ id: "a" }]);
    expect(h.listar).toHaveBeenCalledWith({ uid: "u1", organizationId: "org-a", rolAplicacion: "ADMIN" });
  });

  it("POST marca por ids o todas, y rechaza un cuerpo inválido", async () => {
    expect((await POST(post({ ids: ["a"] }))).status).toBe(200);
    expect(h.marcar).toHaveBeenLastCalledWith(expect.anything(), { ids: ["a"] });
    expect((await POST(post({ todas: true }))).status).toBe(200);
    expect(h.marcar).toHaveBeenLastCalledWith(expect.anything(), { todas: true });
    expect((await POST(post({ ids: [1] }))).status).toBe(400);
    expect((await POST(post({}))).status).toBe(400);
  });

  it("un fallo de la base responde 500 sin filtrar el detalle", async () => {
    h.listar.mockRejectedValueOnce(new Error("secreto interno"));
    const res = await GET(get());
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("secreto");
  });
});

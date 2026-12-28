import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  enCola: vi.fn(),
  abandonadas: vi.fn(),
  limpiarProyecto: vi.fn(),
  limpiarPaginas: vi.fn(),
}));
vi.mock("@/lib/services/offlineQueueService", () => ({
  getQueueLength: m.enCola,
  getAbandonedActions: m.abandonadas,
}));
vi.mock("@/lib/utils/storage", () => ({ clearActiveProject: m.limpiarProyecto }));
vi.mock("@/lib/pwa/registrarServiceWorker", () => ({ limpiarPaginasGuardadas: m.limpiarPaginas }));

import { cambiarEmpresaActiva } from "../cambiarEmpresaActiva";

const pedir = vi.fn();
const usuario = { getIdToken: vi.fn() };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", pedir);
  usuario.getIdToken.mockResolvedValue("tok");
  m.enCola.mockResolvedValue(0);
  m.abandonadas.mockResolvedValue([]);
  m.limpiarPaginas.mockResolvedValue(undefined);
  pedir.mockResolvedValue({ ok: true, status: 200 });
});
afterEach(() => vi.unstubAllGlobals());

describe("cambiarEmpresaActiva", () => {
  it("pide guardar la elección, refresca el token y limpia lo de la empresa anterior", async () => {
    expect(await cambiarEmpresaActiva(usuario, "org-b")).toEqual({ ok: true });
    expect(JSON.parse(pedir.mock.calls[0][1].body)).toEqual({
      idToken: "tok",
      organizationId: "org-b",
      cambiarEmpresa: true,
    });
    expect(usuario.getIdToken).toHaveBeenLastCalledWith(true);
    expect(m.limpiarProyecto).toHaveBeenCalledTimes(1);
    expect(m.limpiarPaginas).toHaveBeenCalledTimes(1);
  });

  it("con registros de terreno sin sincronizar no cambia", async () => {
    m.enCola.mockResolvedValue(2);
    const r = await cambiarEmpresaActiva(usuario, "org-b");
    expect(r).toMatchObject({ ok: false, motivo: expect.stringContaining("sin sincronizar") });
    expect(pedir).not.toHaveBeenCalled();
  });

  it("los registros ya abandonados no bloquean el cambio", async () => {
    m.enCola.mockResolvedValue(1);
    m.abandonadas.mockResolvedValue([{}]);
    expect(await cambiarEmpresaActiva(usuario, "org-b")).toEqual({ ok: true });
  });

  it("si el servidor lo rechaza, avisa y no limpia nada", async () => {
    pedir.mockResolvedValue({ ok: false, status: 403 });
    expect(await cambiarEmpresaActiva(usuario, "org-b")).toEqual({
      ok: false,
      motivo: "Ya no perteneces a esa empresa.",
    });
    expect(m.limpiarProyecto).not.toHaveBeenCalled();
  });
});

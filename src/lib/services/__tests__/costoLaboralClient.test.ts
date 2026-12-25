import { beforeEach, describe, expect, it, vi } from "vitest";

const { authFetch } = vi.hoisted(() => ({ authFetch: vi.fn() }));
vi.mock("@/lib/utils/authFetch", () => ({
  authFetch,
  mensajeDeError: async (res: Response, porDefecto: string) => {
    try {
      return ((await res.json()) as { error?: string }).error || porDefecto;
    } catch {
      return porDefecto;
    }
  },
}));

import { solicitarCostoLaboralServidor } from "../costoLaboralClient";

beforeEach(() => vi.clearAllMocks());

describe("solicitarCostoLaboralServidor", () => {
  it("llama a la ruta del servidor con el id de la liquidación", async () => {
    authFetch.mockResolvedValue(new Response(JSON.stringify({ ok: true, avisos: [], destinos: [] }), { status: 200 }));
    const r = await solicitarCostoLaboralServidor("t1_2026-11");
    expect(authFetch).toHaveBeenCalledWith("/api/rrhh/liquidaciones/t1_2026-11/costo", { method: "POST" });
    expect(r.ok).toBe(true);
  });

  it("si el servidor rechaza, devuelve su mensaje en español (no se pierde)", async () => {
    authFetch.mockResolvedValue(new Response(JSON.stringify({ error: "Tu plan no incluye RR.HH." }), { status: 402 }));
    expect(await solicitarCostoLaboralServidor("x")).toEqual({ ok: false, error: "Tu plan no incluye RR.HH." });
  });

  it("si no hay red, devuelve un mensaje entendible y no lanza", async () => {
    authFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    const r = await solicitarCostoLaboralServidor("x");
    expect(r).toMatchObject({ ok: false });
    expect(r.ok === false && r.error).toMatch(/conexión/i);
  });
});

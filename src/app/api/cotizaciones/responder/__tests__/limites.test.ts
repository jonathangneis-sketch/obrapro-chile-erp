import { describe, expect, it, vi } from "vitest";

const obtenerToken = vi.hoisted(() => vi.fn(async () => null));
vi.mock("@/lib/repositories/tokenCotizacionRepository", () => ({
  tokenCotizacionRepository: { obtenerToken, registrarIntento: vi.fn(), marcarRespondida: vi.fn() },
}));
vi.mock("@/lib/repositories/solicitudesRepository", () => ({ getCotizacion: vi.fn(), getSolicitud: vi.fn() }));
vi.mock("@/lib/services/solicitudesApplicationService", () => ({ solicitudesApplicationService: {} }));

import { POST } from "../route";

const post = (b: unknown) =>
  POST(new Request("http://x/api/cotizaciones/responder", { method: "POST", body: JSON.stringify(b) }) as never);
const base = { token: "t", items: [{ itemSolicitudId: "i", precioUnitario: 1 }] };

describe("POST /api/cotizaciones/responder — límites", () => {
  it("rechaza notas demasiado largas", async () => {
    expect((await post({ ...base, notas: "x".repeat(2001) })).status).toBe(400);
    expect(obtenerToken).not.toHaveBeenCalled();
  });
  it("rechaza plazos negativos o NaN", async () => {
    expect((await post({ ...base, plazoEntregaDias: -1 })).status).toBe(400);
    expect((await post({ ...base, validezOfertaDias: "abc" })).status).toBe(400);
  });
  it("rechaza demasiados ítems", async () => {
    expect((await post({ ...base, items: Array(501).fill(base.items[0]) })).status).toBe(400);
  });
  it("entrada normal avanza hasta validar el token", async () => {
    expect((await post({ ...base, notas: "ok", plazoEntregaDias: 5 })).status).toBe(404);
    expect(obtenerToken).toHaveBeenCalled();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

/** A3: un resultado con errores NO es éxito: avisa y responde con error. */
const h = vi.hoisted(() => ({
  sync: vi.fn(),
  avisarFalla: vi.fn(async () => ({})),
}));

vi.mock("@/lib/services/mercadoPublicoSyncService", () => ({ syncMercadoPublico: h.sync }));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.avisarFalla }));
vi.mock("@/lib/infrastructure/apiError", () => ({ verificarSecretoCron: () => true }));
vi.mock("@/lib/services/cronVigilado", () => ({
  presupuestoDeCron: () => 50_000,
  ejecutarCronVigilado: async (_o: unknown, fn: () => Promise<unknown>) => ({
    estado: "ok",
    valor: await fn(),
  }),
}));

import { GET } from "../route";

const base = { nuevas: 0, actualizadas: 0, sinCambios: 0, errores: [] as string[], deadLetters: [] as string[] };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("GET /api/cron/mercado-publico/licitaciones", () => {
  it("sin errores responde success:true y no avisa", async () => {
    h.sync.mockResolvedValue({ ...base, nuevas: 2 });
    const res = await GET({} as never);
    expect(res.status).toBe(200);
    expect((await res.json()).success).toBe(true);
    expect(h.avisarFalla).not.toHaveBeenCalled();
  });

  it("sin ticket (errores y nada guardado): 500, success:false y avisarFalla", async () => {
    h.sync.mockResolvedValue({ ...base, errores: ["Sin ticket de Mercado Público configurado."] });
    const res = await GET({} as never);
    const cuerpo = await res.json();
    expect(res.status).toBe(500);
    expect(cuerpo.success).toBe(false);
    expect(cuerpo.ok).toBe(false);
    expect(h.avisarFalla).toHaveBeenCalledWith(
      expect.objectContaining({ origen: "licitaciones", detalle: expect.arrayContaining([expect.stringContaining("Sin ticket")]) }),
    );
  });

  it("error parcial (se procesó algo pero falló un lote): 207, success:false y avisa", async () => {
    h.sync.mockResolvedValue({ ...base, nuevas: 3, errores: ["Batch commit error: x"] });
    const res = await GET({} as never);
    expect(res.status).toBe(207);
    expect((await res.json()).success).toBe(false);
    expect(h.avisarFalla).toHaveBeenCalledTimes(1);
  });
});

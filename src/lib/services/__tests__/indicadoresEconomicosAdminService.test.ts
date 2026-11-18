import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Lector de UF/UTM por período para rutas de servidor (Admin SDK). Alimenta las
 * liquidaciones y Previred: si no hay dato histórico NUNCA inventa una UF
 * (devuelve 0 para que el llamador bloquee el cálculo).
 */
const h = vi.hoisted(() => ({
  docs: new Map<string, unknown>(),
  lecturas: [] as string[],
  coleccion: [] as string[],
  fallar: null as ((id: string) => boolean) | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (nombre: string) => {
      h.coleccion.push(nombre);
      return {
        doc: (id: string) => ({
          get: async () => {
            h.lecturas.push(id);
            if (h.fallar?.(id)) throw new Error("permiso denegado");
            return { exists: h.docs.has(id), data: () => h.docs.get(id) };
          },
        }),
      };
    },
  }),
}));

import { indicadoresEconomicosAdminService } from "../indicadoresEconomicosAdminService";
import { UTM_VIGENTE } from "@/lib/domain/hr/previredIndicadores";

const ind = (fecha: string, uf: number, utm: number, fuente = "cron") => ({
  fecha,
  uf,
  utm,
  usd: 0,
  eur: 0,
  ipc: 0,
  fuente,
  actualizadoEn: "x",
});

beforeEach(() => {
  h.docs.clear();
  h.lecturas.length = 0;
  h.coleccion.length = 0;
  h.fallar = null;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getDelPeriodo", () => {
  it("lee el dato del ÚLTIMO día del mes del período (UF de cierre) en la colección de indicadores", async () => {
    h.docs.set("2026-10-31", ind("2026-10-31", 40_001.5, 69_123, "cron"));
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(r).toEqual({ uf: 40_001.5, utm: 69_123, fuente: "cron" });
    expect(h.lecturas).toEqual(["2026-10-31"]);
    expect(new Set(h.coleccion)).toEqual(new Set(["indicadores_economicos_chile"]));
  });

  it("calcula bien el último día de febrero, bisiesto o no", async () => {
    await indicadoresEconomicosAdminService.getDelPeriodo("2028-02");
    expect(h.lecturas[0]).toBe("2028-02-29");
    h.lecturas.length = 0;
    await indicadoresEconomicosAdminService.getDelPeriodo("2027-02");
    expect(h.lecturas[0]).toBe("2027-02-28");
  });

  it("diciembre cierra el 31 y no se corre al año siguiente", async () => {
    await indicadoresEconomicosAdminService.getDelPeriodo("2026-12");
    expect(h.lecturas[0]).toBe("2026-12-31");
  });

  it("si el día de corte no tiene dato retrocede día a día hasta el último conocido (feriado, fin de semana)", async () => {
    h.docs.set("2026-10-28", ind("2026-10-28", 39_900, 69_000));
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(r.uf).toBe(39_900);
    expect(h.lecturas).toEqual(["2026-10-31", "2026-10-30", "2026-10-29", "2026-10-28"]);
  });

  it("solo intenta 6 días hacia atrás; más allá es «sin dato» y NO inventa la UF", async () => {
    h.docs.set("2026-10-25", ind("2026-10-25", 39_000, 68_000)); // el día 7 hacia atrás: ya no se mira
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(h.lecturas).toHaveLength(6);
    expect(h.lecturas[5]).toBe("2026-10-26");
    expect(r).toEqual({ uf: 0, utm: UTM_VIGENTE, fuente: "sin-dato-historico" });
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect((console.warn as unknown as { mock: { calls: string[][] } }).mock.calls[0][0]).toContain("2026-10");
  });

  it("un error de lectura en un día no corta la búsqueda: sigue con el día anterior", async () => {
    h.fallar = (id) => id === "2026-10-31";
    h.docs.set("2026-10-30", ind("2026-10-30", 40_100, 69_100));
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(r.uf).toBe(40_100);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("si TODAS las lecturas fallan responde «sin dato» (fail-closed) en vez de lanzar", async () => {
    h.fallar = () => true;
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(r.uf).toBe(0);
    expect(r.fuente).toBe("sin-dato-historico");
    expect(console.error).toHaveBeenCalledTimes(6);
  });

  it("el resultado de un día anterior no se mezcla con otros campos del documento", async () => {
    h.docs.set("2026-10-31", { ...ind("2026-10-31", 40_000, 69_000, "respaldo-local"), usd: 950 });
    const r = await indicadoresEconomicosAdminService.getDelPeriodo("2026-10");
    expect(Object.keys(r).sort()).toEqual(["fuente", "uf", "utm"]);
    expect(r.fuente).toBe("respaldo-local");
  });
});

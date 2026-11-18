import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  apus: new Map<string, unknown>(),
  getById: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/repositories/APURepository", () => ({
  APURepository: class {
    // Como Firestore: cada lectura entrega una copia nueva y lo escrito queda guardado.
    getById = async (id: string) => {
      h.getById(id);
      return h.apus.has(id) ? structuredClone(h.apus.get(id)) : null;
    };
    update = async (id: string, cambios: unknown) => {
      await h.update(id, cambios);
      h.apus.set(id, structuredClone(cambios));
    };
  },
}));

import { WedgeSyncService } from "../wedge/WedgeSyncService";
import type { APU } from "@/types/apu";
import type { EnsayoSuelos, VinculoAPU } from "@/types/engineering/wedge";

type Detalle = APU["detalles"][number];

const detalle = (id: string, categoria: "MATERIAL" | "MANO_OBRA", over: Partial<Detalle> = {}): Detalle => ({
  id,
  recurso: { recursoId: `r-${id}`, codigo: id.toUpperCase(), descripcion: id, categoria, unidad: "un", precioSnapshot: 1000 },
  rendimiento: 1,
  factorAjuste: 1,
  subtotal: 1000,
  ...over,
});

const apu = (id: string, detalles: Detalle[], over: Partial<APU> = {}): APU =>
  ({
    id,
    organizationId: "org1",
    codigo: id,
    version: 1,
    estado: "VIGENTE",
    descripcion: `APU ${id}`,
    unidad: "m3",
    rendimientoDiario: 10,
    leyesSocialesPct: 0.5,
    detalles,
    recursosIds: [],
    costoDirecto: detalles.reduce((s, d) => s + d.subtotal, 0),
    ...over,
  }) as unknown as APU;

const ensayo = (esponjamiento: number): EnsayoSuelos => ({
  id: "e1",
  fecha: "2026-11-10",
  codigoEnsayo: "ENS-001",
  humedadOptima: 10,
  esponjamiento,
  densidadMaxima: 1800,
  clasificacionUSCS: "GW",
});

const vinculo = (over: Partial<VinculoAPU> = {}): VinculoAPU => ({
  apuId: "apu1",
  detalleId: "d1",
  parametroAfectado: "FACTOR_AJUSTE",
  descripcion: "Excavación",
  ...over,
});

const guardado = (n = 0) => h.update.mock.calls[n][1] as APU;

beforeEach(() => {
  vi.clearAllMocks();
  h.apus.clear();
  h.update.mockResolvedValue(undefined);
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-18T15:00:00Z"));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

describe("procesarEnsayoSuelos", () => {
  it("el esponjamiento (%) se convierte en factor 1 + e/100 y se aplica al detalle vinculado", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL", { rendimiento: 2 })]));
    const r = await new WedgeSyncService().procesarEnsayoSuelos(ensayo(25), [vinculo()], "p1");
    expect(r).toEqual(["apu1"]);
    const d = guardado().detalles[0];
    expect(d.factorAjuste).toBeCloseTo(1.25, 10);
    expect(d.subtotal).toBe(2500); // 2 × 1,25 × 1000
    expect(guardado().costoDirecto).toBe(2500);
  });

  it("un esponjamiento de 0 % deja el factor en 1 (y negativo reduce)", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL")]));
    await new WedgeSyncService().procesarEnsayoSuelos(ensayo(0), [vinculo()], "p1");
    expect(guardado(0).detalles[0].factorAjuste).toBe(1);
    await new WedgeSyncService().procesarEnsayoSuelos(ensayo(-10), [vinculo()], "p1");
    expect(guardado(1).detalles[0].factorAjuste).toBeCloseTo(0.9, 10);
    expect(guardado(1).detalles[0].subtotal).toBe(900);
  });

  // Sin `esponjamiento` finito (undefined, null, NaN, ±Infinity) no hay factor que
  // calcular. No se asume un valor por defecto: no se calcula ni se guarda nada
  // (antes se persistían `factorAjuste`, `subtotal` y `costoDirecto` NaN en el APU
  // maestro y quedaba corrupto el costo de todo presupuesto que lo use) y el
  // motivo queda en el log.
  it.each([undefined, null, Number.NaN, Infinity, -Infinity])(
    "nunca persiste un costo no finito aunque el ensayo no traiga esponjamiento (%s)",
    async (esponjamiento) => {
      const original = apu("apu1", [detalle("d1", "MATERIAL")]);
      h.apus.set("apu1", original);
      const r = await new WedgeSyncService().procesarEnsayoSuelos(
        { ...ensayo(0), esponjamiento: esponjamiento as unknown as number },
        [vinculo()],
        "p1",
      );
      expect(r).toEqual([]);
      expect(h.getById).not.toHaveBeenCalled();
      expect(h.update).not.toHaveBeenCalled();
      expect(h.apus.get("apu1")).toEqual(original); // el APU maestro queda intacto
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(vi.mocked(console.warn).mock.calls[0][0]).toContain("ENS-001"); // el motivo nombra el ensayo
    },
  );
});

describe("inyectarCubicacion", () => {
  const payload = (valor: number, vinculos: VinculoAPU[]) => ({
    id: "c1",
    especialidad: "SUELOS" as const,
    timestamp: "2026-11-18T12:00:00.000Z",
    projectId: "p1",
    valor,
    unidad: "FACTOR",
    vinculosAPU: vinculos,
    origenReferencia: "ENS-001",
    notas: "",
  });

  it("la mano de obra suma las leyes sociales del APU; el material no", async () => {
    h.apus.set(
      "apu1",
      apu("apu1", [detalle("mo", "MANO_OBRA", { rendimiento: 2 }), detalle("mat", "MATERIAL", { rendimiento: 2 })], { leyesSocialesPct: 0.5 }),
    );
    await new WedgeSyncService().inyectarCubicacion(payload(1.5, [vinculo({ detalleId: "mo" }), vinculo({ detalleId: "mat" })]));
    // Cada vínculo lee y guarda por separado: el último guardado ya trae ambos cambios.
    const final = guardado(1);
    const mo = final.detalles.find((d) => d.id === "mo")!;
    const mat = final.detalles.find((d) => d.id === "mat")!;
    expect(mo.subtotal).toBe(2 * 1.5 * 1000 * 1.5); // 4.500
    expect(mat.subtotal).toBe(2 * 1.5 * 1000); // 3.000
  });

  it("el parámetro RENDIMIENTO reemplaza el rendimiento del detalle y recalcula con su factor de ajuste", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL", { rendimiento: 9, factorAjuste: 1.1 })]));
    const r = await new WedgeSyncService().inyectarCubicacion(payload(4, [vinculo({ parametroAfectado: "RENDIMIENTO" })]));
    expect(r).toEqual(["apu1"]);
    const d = guardado().detalles[0];
    expect(d.rendimiento).toBe(4);
    expect(d.subtotal).toBe(4400); // 4 × 1,1 × 1000
  });

  it("el subtotal y el costo directo se redondean a 2 decimales", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL", { rendimiento: 1 / 3 }), detalle("d2", "MATERIAL", { subtotal: 100.005 })]));
    await new WedgeSyncService().inyectarCubicacion(payload(1, [vinculo({ detalleId: "d1" })]));
    const g = guardado();
    expect(g.detalles[0].subtotal).toBe(333.33);
    expect(g.costoDirecto).toBe(Number((333.33 + 100.005).toFixed(2)));
  });

  it("recalcula el costo directo con TODOS los detalles (los no tocados conservan su subtotal)", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL"), detalle("d2", "MATERIAL", { subtotal: 700 })]));
    await new WedgeSyncService().inyectarCubicacion(payload(2, [vinculo()]));
    expect(guardado().costoDirecto).toBe(2000 + 700);
  });

  it("sella la fecha de actualización con el momento de la inyección", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL")]));
    await new WedgeSyncService().inyectarCubicacion(payload(1.2, [vinculo()]));
    expect(guardado().actualizadoEn).toBe("2026-11-18T15:00:00.000Z");
  });

  it("un APU que no existe se avisa y se salta; los demás vínculos siguen", async () => {
    h.apus.set("apu2", apu("apu2", [detalle("d1", "MATERIAL")]));
    const r = await new WedgeSyncService().inyectarCubicacion(payload(1.2, [vinculo({ apuId: "fantasma" }), vinculo({ apuId: "apu2" })]));
    expect(r).toEqual(["apu2"]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(h.update).toHaveBeenCalledTimes(1);
  });

  it("no guarda nada si el vínculo no apunta a un detalle ni a un parámetro que sepa aplicar", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL")]));
    const r = await new WedgeSyncService().inyectarCubicacion(
      payload(1.2, [
        vinculo({ detalleId: undefined }), // sin detalle
        vinculo({ detalleId: "no-existe" }), // detalle inexistente
        vinculo({ parametroAfectado: "CANTIDAD_GLOBAL" }), // parámetro no soportado
      ]),
    );
    expect(r).toEqual([]);
    expect(h.update).not.toHaveBeenCalled();
  });

  it("si la escritura falla el error sube y no se da por actualizado ese APU", async () => {
    h.apus.set("apu1", apu("apu1", [detalle("d1", "MATERIAL")]));
    h.update.mockRejectedValue(new Error("permission-denied"));
    await expect(new WedgeSyncService().inyectarCubicacion(payload(1.2, [vinculo()]))).rejects.toThrow("permission-denied");
  });

  it("sin vínculos no lee ni escribe nada", async () => {
    expect(await new WedgeSyncService().inyectarCubicacion(payload(1.2, []))).toEqual([]);
    expect(h.getById).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
  });

  // El valor que se inyecta (factor de ajuste o rendimiento) nunca puede ser no
  // finito: contaminaría el subtotal y el costo directo del APU maestro.
  it.each([undefined, Number.NaN, Infinity, -Infinity])(
    "un valor no finito (%s) no se inyecta: no se lee ni se guarda ningún APU y se registra el motivo",
    async (valor) => {
      const original = apu("apu1", [detalle("d1", "MATERIAL")]);
      h.apus.set("apu1", original);
      const r = await new WedgeSyncService().inyectarCubicacion(
        payload(valor as unknown as number, [vinculo(), vinculo({ parametroAfectado: "RENDIMIENTO" })]),
      );
      expect(r).toEqual([]);
      expect(h.getById).not.toHaveBeenCalled();
      expect(h.update).not.toHaveBeenCalled();
      expect(h.apus.get("apu1")).toEqual(original);
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(vi.mocked(console.warn).mock.calls[0][0]).toContain("c1");
    },
  );
});

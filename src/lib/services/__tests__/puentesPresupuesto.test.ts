import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  cargar: vi.fn(),
  guardar: vi.fn(),
  savePartida: vi.fn(),
  listPartidas: vi.fn(),
  calcular: vi.fn(),
  uuid: 0,
}));

vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: m.cargar, guardar: m.guardar },
}));
vi.mock("../presupuestoMaestroService", () => ({
  presupuestoMaestroService: { savePartida: m.savePartida, listPartidas: m.listPartidas },
}));
vi.mock("@/lib/engines/apuEngine", () => ({
  APUEngine: {
    calcularAPUDetallado: m.calcular,
    getSiguienteCodigo: (cap: string, partidas: { codigo: string }[]) =>
      `${cap}.${partidas.filter((p) => p.codigo.startsWith(`${cap}.`)).length + 1}`,
  },
}));

import { enviarAPUAPresupuesto, importarBOMElectricoAPresupuesto } from "../presupuestoMaestroBridge";
import { enviarAPUAItemizado } from "../apuItemizadoBridge";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";

const apu = (over: Record<string, unknown> = {}) => ({ id: "apu1", ...over }) as never;
const calculado = (over: Record<string, unknown> = {}) => ({
  codigo: "1.2",
  descripcion: "Hormigón H25",
  unidad: "m3",
  cantidad: 10,
  precioUnitario: 120_000,
  totalNeto: 1_200_000,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.calcular.mockReturnValue(calculado());
  m.cargar.mockResolvedValue({ estado: null });
  m.guardar.mockResolvedValue(undefined);
  m.savePartida.mockResolvedValue(undefined);
  m.listPartidas.mockResolvedValue([]);
});

describe("enviarAPUAPresupuesto", () => {
  it("exige proyecto", async () => {
    await expect(enviarAPUAPresupuesto("", apu(), 0.3)).rejects.toThrow(/proyecto activo/);
    expect(m.calcular).not.toHaveBeenCalled();
  });

  it("recalcula siempre con el motor (no confía en costos de la pantalla) y pasa las leyes sociales", async () => {
    await enviarAPUAPresupuesto("p1", apu(), 0.31);
    expect(m.calcular).toHaveBeenCalledWith(expect.objectContaining({ id: "apu1" }), 0.31);
  });

  it("sin presupuesto previo parte de la base con todos los capítulos NCh 1156 y deja la partida en el capítulo de su código", async () => {
    const r = await enviarAPUAPresupuesto("p1", apu(), 0.3);
    expect(r.capituloId).toBe("1");
    expect(r.codigoAsignado).toBe("1.1");
    const [pid, herramienta, estado, razon] = m.guardar.mock.calls[0];
    expect([pid, herramienta]).toEqual(["p1", "presupuesto"]);
    expect(estado.capitulos).toHaveLength(CAPITULOS_NCH1156.length);
    expect(estado.capitulos.find((c: { id: string }) => c.id === "1").partidas).toHaveLength(1);
    expect(estado.cierre).toEqual({ gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 });
    expect(razon).toContain('Partida "Hormigón H25" enviada desde herramienta APU (1.1)');
  });

  it("el código no pisa partidas existentes del capítulo", async () => {
    m.cargar.mockResolvedValue({
      estado: {
        data: {
          capitulos: [{ id: "1", nombre: "Obra Gruesa", partidas: [{ codigo: "1.1" }, { codigo: "1.2" }] }],
          cierre: { gastosGeneralesPct: 10, utilidadPct: 5, imprevistosPct: 2 },
          mandante: "M",
          contratista: "C",
        },
      },
    });
    const r = await enviarAPUAPresupuesto("p1", apu(), 0.3);
    expect(r.codigoAsignado).toBe("1.3");
    const estado = m.guardar.mock.calls[0][2];
    expect(estado.capitulos[0].partidas).toHaveLength(3);
    expect(estado.cierre.gastosGeneralesPct).toBe(10); // conserva lo del usuario
  });

  it("código de un capítulo que no existe → cae al capítulo 4 (complementarias)", async () => {
    m.calcular.mockReturnValue(calculado({ codigo: "99.1" }));
    expect((await enviarAPUAPresupuesto("p1", apu(), 0.3)).capituloId).toBe("4");
  });

  it("estado guardado sin capítulos usa la base", async () => {
    m.cargar.mockResolvedValue({ estado: { data: { capitulos: [], cierre: {}, mandante: "M", contratista: "C" } } });
    const r = await enviarAPUAPresupuesto("p1", apu(), 0.3);
    expect(m.guardar.mock.calls[0][2].capitulos).toHaveLength(CAPITULOS_NCH1156.length);
    expect(r.capituloId).toBe("1");
  });

  it("escribe la partida también en la colección real del Presupuesto Maestro, con avance 0 y el APU de origen", async () => {
    const r = await enviarAPUAPresupuesto("p1", apu(), 0.3);
    expect(m.savePartida).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({
        id: r.partida.id,
        codigo: "1.1",
        descripcion: "Hormigón H25",
        unidad: "m3",
        cantidad: 10,
        precioUnitario: 120_000,
        subtotal: 1_200_000,
        itemId: "apu1",
        avancePct: 0,
      }),
    );
  });

  it("precio o total ausentes quedan en 0, sin NaN; sin descripción usa un texto genérico", async () => {
    m.calcular.mockReturnValue(calculado({ precioUnitario: undefined, totalNeto: undefined, descripcion: "" }));
    const r = await enviarAPUAPresupuesto("p1", apu(), 0.3);
    expect(r.partida).toMatchObject({ precioUnitario: 0, totalNeto: 0, descripcion: "Partida desde APU" });
  });
});

describe("importarBOMElectricoAPresupuesto", () => {
  const bom = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `b${i}`, description: `Item ${i}`, unit: "UN", quantity: 1.2345 + i })) as never;

  it("exige proyecto y no hace nada con un BOM vacío", async () => {
    await expect(importarBOMElectricoAPresupuesto("", bom(1))).rejects.toThrow("Proyecto requerido");
    await importarBOMElectricoAPresupuesto("p1", []);
    expect(m.listPartidas).not.toHaveBeenCalled();
    expect(m.savePartida).not.toHaveBeenCalled();
  });

  it("cada ítem queda como partida sin precio (la ingeniería saca cantidades; el precio lo pone el estudio), con cantidad a 2 decimales y referencia al ítem de origen", async () => {
    await importarBOMElectricoAPresupuesto("p1", bom(2));
    expect(m.savePartida).toHaveBeenCalledTimes(2);
    expect(m.savePartida.mock.calls[0][1]).toMatchObject({
      descripcion: "Item 0",
      unidad: "UN",
      cantidad: 1.23,
      precioUnitario: 0,
      subtotal: 0,
      itemId: "b0",
      avancePct: 0,
    });
    expect(m.savePartida.mock.calls[1][1].cantidad).toBe(2.23);
  });

  it("las partidas nuevas van a 3.1 Instalaciones Eléctricas (NCh 1156), correlativas tras el mayor código existente", async () => {
    m.listPartidas.mockResolvedValue([{ codigo: "3.1.1" }, { codigo: "3.1.4" }, { codigo: "3.1.2.9" }, { codigo: "1.9" }]);
    const r = await importarBOMElectricoAPresupuesto("p1", bom(3));
    const codigos = m.savePartida.mock.calls.map((c) => c[1].codigo);
    expect(codigos).toEqual(["3.1.5", "3.1.6", "3.1.7"]);
    expect(r).toEqual({ creadas: 3, actualizadas: 0, reubicadas: 0 });
  });

  it("es idempotente: reimportar actualiza la cantidad de la partida del mismo ítem, conserva su precio y no toca avance ni costos", async () => {
    m.listPartidas.mockResolvedValue([
      { id: "x", codigo: "3.1.1", itemId: "b0", precioUnitario: 1_000, avancePct: 40, costoIncurridoTotal: 9 },
    ]);
    const r = await importarBOMElectricoAPresupuesto("p1", bom(1));
    expect(r).toEqual({ creadas: 0, actualizadas: 1, reubicadas: 0 });
    const enviado = m.savePartida.mock.calls[0][1];
    expect(enviado).toMatchObject({ id: "x", codigo: "3.1.1", cantidad: 1.23, precioUnitario: 1_000, subtotal: 1_230, itemId: "b0" });
    expect(enviado).not.toHaveProperty("avancePct");
    expect(enviado).not.toHaveProperty("costoIncurridoTotal");
  });

  it("las partidas del BOM guardadas antes en «7.n» se trasladan a 3.1.n; el resto del capítulo 7 no se toca", async () => {
    m.listPartidas.mockResolvedValue([
      { id: "viejo", codigo: "7.3", itemId: "b0", precioUnitario: 0 },
      { id: "ajeno", codigo: "7.4", itemId: "puerta", precioUnitario: 5 },
    ]);
    const r = await importarBOMElectricoAPresupuesto("p1", bom(2));
    expect(r).toEqual({ creadas: 1, actualizadas: 0, reubicadas: 1 });
    const llamadas = m.savePartida.mock.calls.map((c) => c[1]);
    expect(llamadas[0]).toMatchObject({ id: "viejo", codigo: "3.1.1" });
    expect(llamadas[1]).toMatchObject({ codigo: "3.1.2", itemId: "b1" });
    expect(llamadas.some((p) => p.id === "ajeno")).toBe(false);
  });

  it("una partida con el mismo itemId pero de otro capítulo (no eléctrico) no se reutiliza", async () => {
    m.listPartidas.mockResolvedValue([{ id: "otro", codigo: "2.5", itemId: "b0", precioUnitario: 7 }]);
    const r = await importarBOMElectricoAPresupuesto("p1", bom(1));
    expect(r.creadas).toBe(1);
    expect(m.savePartida.mock.calls[0][1].id).not.toBe("otro");
  });
});

describe("enviarAPUAItemizado", () => {
  it("exige proyecto", async () => {
    await expect(enviarAPUAItemizado("", apu(), 0.3)).rejects.toThrow(/proyecto activo/);
  });

  it("el capítulo queda en el formato canónico «{id}. {nombre}» (si no, el ítem se pierde al enviar al presupuesto)", async () => {
    const r = await enviarAPUAItemizado("p1", apu(), 0.3);
    const cap = CAPITULOS_NCH1156.find((c) => c.id === "1")!;
    expect(r.item.capitulo).toBe(`1. ${cap.nombre}`);
    expect(r.item).toMatchObject({ filaId: "apu_apu1", descripcion: "Hormigón H25", unidad: "m3", cantidadTotal: 10, precioUnitario: 120_000, totalNeto: 1_200_000 });
    expect(r.totalItems).toBe(1);
  });

  it("capítulo desconocido → capítulo 4", async () => {
    m.calcular.mockReturnValue(calculado({ codigo: "99.9" }));
    const cap4 = CAPITULOS_NCH1156.find((c) => c.id === "4")!;
    expect((await enviarAPUAItemizado("p1", apu(), 0.3)).item.capitulo).toBe(`4. ${cap4.nombre}`);
  });

  it("agrega al final de lo que ya había y conserva el cierre del usuario", async () => {
    m.cargar.mockResolvedValue({
      estado: { data: { items: [{ id: "x" }], cierre: { gastosGeneralesPct: 9, utilidadPct: 7, imprevistosPct: 1 }, lastSync: "ayer" } },
    });
    const r = await enviarAPUAItemizado("p1", apu(), 0.3);
    expect(r.totalItems).toBe(2);
    const guardado = m.guardar.mock.calls[0];
    expect(guardado[1]).toBe("itemizado");
    expect(guardado[2].items.map((i: { id: string }) => i.id)[0]).toBe("x");
    expect(guardado[2].cierre.gastosGeneralesPct).toBe(9);
    expect(guardado[3]).toContain("enviada desde APU al Itemizado");
  });

  it("estado guardado sin lista de ítems no rompe", async () => {
    m.cargar.mockResolvedValue({ estado: { data: { cierre: {} } } });
    expect((await enviarAPUAItemizado("p1", apu(), 0.3)).totalItems).toBe(1);
  });

  it("cantidad ausente = 1; unidad ausente = gl; precio ausente = 0 (total sin NaN)", async () => {
    m.calcular.mockReturnValue({ codigo: "1.1", descripcion: "", unidad: undefined, cantidad: undefined, precioUnitario: undefined });
    const { item } = await enviarAPUAItemizado("p1", apu(), 0.3);
    expect(item).toMatchObject({ cantidadTotal: 1, unidad: "gl", precioUnitario: 0, totalNeto: 0, descripcion: "Partida desde APU" });
  });
});

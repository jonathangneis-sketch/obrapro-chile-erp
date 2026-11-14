import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  cargar: vi.fn(),
  guardar: vi.fn(),
  listPartidas: vi.fn(),
  savePartida: vi.fn(),
  calcular: vi.fn(),
}));

vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: m.cargar, guardar: m.guardar },
}));
vi.mock("../presupuestoMaestroService", () => ({
  presupuestoMaestroService: { listPartidas: m.listPartidas, savePartida: m.savePartida },
}));
vi.mock("@/lib/engines/cubicacion", () => ({
  CubicacionEngine: { calcular: m.calcular },
}));

import {
  PRECIO_REF_2024,
  construirItemsDesdeCubicaciones,
  cargarItemsDesdeCubicaciones,
  enviarItemizadoAPresupuesto,
  type ItemItemizado,
} from "../itemizadoService";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";

const fila = (id: string, tipo: string, extra: Record<string, unknown> = {}) =>
  ({ id, capitulo: "2. Obra Gruesa", params: { tipo }, ...extra }) as never;

const item = (id: string, capitulo: string, over: Partial<ItemItemizado> = {}): ItemItemizado => ({
  id: `it_${id}`,
  filaId: id,
  capitulo,
  descripcion: `Partida ${id}`,
  unidad: "m3",
  cantidadTotal: 10,
  precioUnitario: 1000,
  totalNeto: 10_000,
  ...over,
});

const cierre = { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 };
const enc = { nombreProyecto: "Edificio X", mandante: "Mandante SA" };

beforeEach(() => {
  vi.clearAllMocks();
  m.calcular.mockReturnValue({ descripcion: "Losa de hormigón", unidad: "m3", cantidadTotal: 12.6 });
  m.cargar.mockResolvedValue({ estado: null });
  m.guardar.mockResolvedValue(undefined);
  m.listPartidas.mockResolvedValue([]);
  m.savePartida.mockResolvedValue(undefined);
});

describe("construirItemsDesdeCubicaciones", () => {
  it("usa la cantidad con merma del motor y el precio referencial del tipo de elemento", () => {
    const [it] = construirItemsDesdeCubicaciones([fila("f1", "losa_hormigon")]);
    expect(it).toMatchObject({
      id: "it_f1",
      filaId: "f1",
      capitulo: "2. Obra Gruesa",
      descripcion: "Losa de hormigón",
      unidad: "m3",
      cantidadTotal: 12.6,
      precioUnitario: PRECIO_REF_2024.losa_hormigon,
    });
    expect(it.totalNeto).toBeCloseTo(12.6 * 185_000, 2);
  });

  it("respeta la descripción que puso el usuario", () => {
    const [it] = construirItemsDesdeCubicaciones([fila("f1", "losa_hormigon", { descripcionCustom: "Losa piso 2" })]);
    expect(it.descripcion).toBe("Losa piso 2");
  });

  it("un tipo sin precio referencial queda en 0 (no inventa precio)", () => {
    const [it] = construirItemsDesdeCubicaciones([fila("f1", "tipo_que_no_existe")]);
    expect(it.precioUnitario).toBe(0);
    expect(it.totalNeto).toBe(0);
  });

  it("lista vacía → lista vacía", () => {
    expect(construirItemsDesdeCubicaciones([])).toEqual([]);
  });
});

describe("cargarItemsDesdeCubicaciones", () => {
  it("sin datos guardados devuelve null", async () => {
    expect(await cargarItemsDesdeCubicaciones("p1")).toBeNull();
    m.cargar.mockResolvedValue({ estado: { data: { filas: [], items: [] } } });
    expect(await cargarItemsDesdeCubicaciones("p1")).toBeNull();
  });

  it("modelo geométrico (filas) tiene prioridad y recalcula con el motor", async () => {
    m.cargar.mockResolvedValue({
      estado: { data: { filas: [fila("f1", "radier")], items: [{ id: "x", cantidad: 1, precioUnit: 1 }] } },
    });
    const r = await cargarItemsDesdeCubicaciones("p1");
    expect(r).toHaveLength(1);
    expect(r![0].filaId).toBe("f1");
    expect(m.cargar).toHaveBeenCalledWith("p1", "cubicaciones");
  });

  it("planilla manual: respeta cantidad y precio del usuario, con valores por omisión seguros", async () => {
    m.cargar.mockResolvedValue({
      estado: {
        data: {
          items: [
            { id: "a", descripcion: "Muro", unidad: "m2", cantidad: "10", precioUnit: 5000, categoria: "Terminaciones" },
            { id: "b" },
            { id: "c", partida: "Pintura", cantidad: "abc", precioUnit: null },
          ],
        },
      },
    });
    const r = await cargarItemsDesdeCubicaciones("p1");
    expect(r![0]).toMatchObject({ id: "it_a", capitulo: "Terminaciones", cantidadTotal: 10, precioUnitario: 5000, totalNeto: 50_000 });
    expect(r![1]).toMatchObject({ capitulo: "Otros", descripcion: "Partida sin descripción", unidad: "un", totalNeto: 0 });
    expect(r![2]).toMatchObject({ descripcion: "Pintura", cantidadTotal: 0, precioUnitario: 0 });
  });
});

describe("enviarItemizadoAPresupuesto", () => {
  const cap2 = `${CAPITULOS_NCH1156[2].id}. ${CAPITULOS_NCH1156[2].nombre}`;

  it("arma todos los capítulos NCh 1156 y numera las partidas dentro de cada capítulo (X.001, X.002…)", async () => {
    const r = await enviarItemizadoAPresupuesto("p1", [item("a", cap2), item("b", cap2)], cierre, enc);
    expect(r.partidasEscritas).toBe(2);
    const guardado = m.guardar.mock.calls[0];
    expect(guardado[0]).toBe("p1");
    expect(guardado[1]).toBe("presupuesto");
    expect(guardado[3]).toBe("Envío de itemizado al Presupuesto Maestro");
    const { capitulos, cierre: c, nombreProyecto, mandante, contratista } = guardado[2];
    expect(capitulos).toHaveLength(CAPITULOS_NCH1156.length);
    const id2 = CAPITULOS_NCH1156[2].id;
    expect(capitulos[2].partidas.map((p: { codigo: string }) => p.codigo)).toEqual([`${id2}.001`, `${id2}.002`]);
    expect(c).toEqual(cierre);
    expect([nombreProyecto, mandante, contratista]).toEqual(["Edificio X", "Mandante SA", "Contratista"]);
  });

  it("ningún ítem del usuario se descarta: los capítulos no reconocidos se agregan después de los NCh 1156", async () => {
    const r = await enviarItemizadoAPresupuesto(
      "p1",
      [item("a", "Obras de Hormigón"), item("b", "Obras de Hormigón"), item("c", "Terminaciones")],
      cierre,
      enc,
    );
    expect(r.partidasEscritas).toBe(3);
    const caps = m.guardar.mock.calls[0][2].capitulos;
    const extras = caps.slice(CAPITULOS_NCH1156.length);
    expect(extras.map((c: { nombre: string }) => c.nombre)).toEqual(["Obras de Hormigón", "Terminaciones"]);
    expect(extras[0].id).toBe(String(CAPITULOS_NCH1156.length));
    expect(extras[0].partidas).toHaveLength(2);
    expect(extras[1].id).toBe(String(CAPITULOS_NCH1156.length + 1));
  });

  it("escribe cada partida en la colección real del Presupuesto Maestro con su subtotal", async () => {
    await enviarItemizadoAPresupuesto("p1", [item("a", cap2, { cantidadTotal: 3, precioUnitario: 200, totalNeto: 600 })], cierre, enc);
    expect(m.savePartida).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({ id: "it_a", descripcion: "Partida a", cantidad: 3, precioUnitario: 200, subtotal: 600, itemId: "", avancePct: 0 }),
    );
  });

  it("un reenvío NO pisa el avance físico de las partidas que ya existen", async () => {
    m.listPartidas.mockResolvedValue([{ id: "it_a" }]);
    await enviarItemizadoAPresupuesto("p1", [item("a", cap2), item("b", cap2)], cierre, enc);
    const porId = Object.fromEntries(m.savePartida.mock.calls.map((c) => [c[1].id, c[1]]));
    expect(porId.it_a).not.toHaveProperty("avancePct"); // existente: se omite el campo
    expect(porId.it_b.avancePct).toBe(0); // nueva: se inicializa
  });

  it("sin ítems escribe 0 partidas (el llamador debe tratarlo como fallo, no como éxito)", async () => {
    const r = await enviarItemizadoAPresupuesto("p1", [], cierre, enc);
    expect(r.partidasEscritas).toBe(0);
    expect(m.savePartida).not.toHaveBeenCalled();
  });

  it("el contratista informado se conserva", async () => {
    await enviarItemizadoAPresupuesto("p1", [item("a", cap2)], cierre, { ...enc, contratista: "Obras Sur" });
    expect(m.guardar.mock.calls[0][2].contratista).toBe("Obras Sur");
  });
});

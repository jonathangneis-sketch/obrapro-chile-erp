import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ cargar: vi.fn(), guardar: vi.fn() }));
vi.mock("../estadoHerramientaService", () => ({
  estadoHerramientaService: { cargar: m.cargar, guardar: m.guardar },
}));

import { BOMService } from "../bomService";

const item = (description: string, quantity: number, unit = "UN") =>
  ({ category: "Eléctrico", code: "X", unit, quantity, description }) as never;

beforeEach(() => {
  vi.clearAllMocks();
  m.cargar.mockResolvedValue({ estado: null });
  m.guardar.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("BOMService.syncToBudget", () => {
  it("sin proyecto no hace nada", async () => {
    await BOMService.syncToBudget("", [item("a", 1)]);
    expect(m.cargar).not.toHaveBeenCalled();
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("si no hay presupuesto lo crea con los capítulos NCh 1156 y deja las partidas en 3 Instalaciones con precio 0 y código correlativo", async () => {
    await BOMService.syncToBudget("p1", [item("Tablero", 1), item("Cable 4mm2", 120, "M")]);
    const [pid, herramienta, presupuesto, razon] = m.guardar.mock.calls[0];
    expect([pid, herramienta, razon]).toEqual(["p1", "presupuesto", "Integración desde Módulo BOM"]);
    expect(presupuesto.capitulos.map((c: { id: string; nombre: string }) => `${c.id} ${c.nombre}`)).toEqual([
      "0 Obras Previas",
      "1 Obra Gruesa",
      "2 Terminaciones",
      "3 Instalaciones",
      "4 Obras Complementarias",
    ]);
    const cap3 = presupuesto.capitulos.find((c: { id: string }) => c.id === "3");
    expect(cap3.partidas).toHaveLength(2);
    expect(cap3.partidas[1]).toMatchObject({
      descripcion: "Cable 4mm2",
      unidad: "M",
      cantidad: 120,
      precioUnitario: 0,
      totalNeto: 0,
    });
    expect(cap3.partidas.map((p: { codigo: string }) => p.codigo)).toEqual(["3.1", "3.2"]);
    expect(cap3.partidas[0].id).toMatch(/^bom_/);
  });

  it("no duplica: una partida con la misma descripción solo actualiza cantidad y recalcula el total con su precio", async () => {
    m.cargar.mockResolvedValue({
      estado: {
        data: {
          capitulos: [
            {
              id: "3",
              nombre: "Instalaciones",
              partidas: [{ id: "p", codigo: "3.1", descripcion: "Tablero", unidad: "UN", cantidad: 1, precioUnitario: 50_000, totalNeto: 50_000 }],
            },
          ],
          cierre: {},
          mandante: "M",
          contratista: "C",
        },
      },
    });
    await BOMService.syncToBudget("p1", [item("Tablero", 3)]);
    const cap3 = m.guardar.mock.calls[0][2].capitulos[0];
    expect(cap3.partidas).toHaveLength(1);
    expect(cap3.partidas[0]).toMatchObject({ cantidad: 3, precioUnitario: 50_000, totalNeto: 150_000 });
  });

  it("los códigos nuevos siguen al mayor número existente e ignoran los códigos aleatorios antiguos", async () => {
    m.cargar.mockResolvedValue({
      estado: {
        data: {
          capitulos: [
            {
              id: "3",
              nombre: "Instalaciones",
              partidas: [
                { id: "a", codigo: "3.1", descripcion: "A", unidad: "UN", cantidad: 1, precioUnitario: 0, totalNeto: 0 },
                { id: "b", codigo: "3.4", descripcion: "B", unidad: "UN", cantidad: 1, precioUnitario: 0, totalNeto: 0 },
                { id: "c", codigo: "3.A1F2", descripcion: "C", unidad: "UN", cantidad: 1, precioUnitario: 0, totalNeto: 0 },
              ],
            },
          ],
          cierre: {},
          mandante: "M",
          contratista: "C",
        },
      },
    });
    await BOMService.syncToBudget("p1", [item("Nuevo 1", 1), item("Nuevo 2", 1)]);
    const cap3 = m.guardar.mock.calls[0][2].capitulos[0];
    expect(cap3.partidas.slice(3).map((p: { codigo: string }) => p.codigo)).toEqual(["3.5", "3.6"]);
  });

  it("si el presupuesto existe sin capítulo 3 lo agrega", async () => {
    m.cargar.mockResolvedValue({
      estado: { data: { capitulos: [{ id: "1", nombre: "OP", partidas: [] }], cierre: {}, mandante: "M", contratista: "C" } },
    });
    await BOMService.syncToBudget("p1", [item("Tablero", 1)]);
    const caps = m.guardar.mock.calls[0][2].capitulos;
    expect(caps.map((c: { id: string }) => c.id)).toEqual(["1", "3"]);
  });

  it("un fallo al leer o guardar se informa con mensaje claro (sin filtrar el error técnico)", async () => {
    m.guardar.mockRejectedValue(new Error("PERMISSION_DENIED xyz"));
    await expect(BOMService.syncToBudget("p1", [item("a", 1)])).rejects.toThrow("No se pudo sincronizar con Firestore.");
  });
});

const tablero = (over: Record<string, unknown> = {}) =>
  ({
    computedTablero: {
      tipoEmpalme: "BT1",
      disyuntorGeneralAmp: 40,
      phases: 1,
      diferenciales: [{ capacidadAmp: 40, sensibilidadMa: 30 }],
      circuits: [
        { phases: 1, disyuntorAmp: 10, sectionMm2: 1.5, conductorTipo: "THHN", numConductores: 2, lengthMeters: 20, canalizacionId: "pvc_20" },
        { phases: 1, disyuntorAmp: 16, sectionMm2: 2.5, conductorTipo: "THHN", numConductores: 2, lengthMeters: 10, canalizacionId: "pvc_20" },
        { phases: 1, disyuntorAmp: 10, sectionMm2: 1.5, conductorTipo: "THHN", numConductores: 2, lengthMeters: 5, canalizacionId: "pvc_25" },
      ],
      ...over,
    },
  }) as never;

describe("BOMService.extractFromElectrical", () => {
  it("sin tablero calculado devuelve vacío", () => {
    expect(BOMService.extractFromElectrical({ computedTablero: null } as never)).toEqual([]);
  });

  it("incluye tablero, general, diferenciales y agrupa los disyuntores iguales", () => {
    const bom = BOMService.extractFromElectrical(tablero());
    expect(bom.find((b) => b.code === "TAB-01")?.description).toBe("Tablero de Distribución BT1 (In= 40A)");
    expect(bom.find((b) => b.code === "DIS-GEN")?.description).toContain("1x40A");
    expect(bom.find((b) => b.code === "DIF-01")?.description).toBe("Interruptor Diferencial 40A / 30mA");
    const circ = bom.filter((b) => b.code === "DIS-CIR");
    expect(circ.find((b) => b.description.endsWith("1x10A"))?.quantity).toBe(2);
    expect(circ.find((b) => b.description.endsWith("1x16A"))?.quantity).toBe(1);
  });

  it("conductores: (n+1) hilos por circuito (incluye tierra) más 10 % de pérdida, agrupados por sección", () => {
    const bom = BOMService.extractFromElectrical(tablero());
    const c15 = bom.find((b) => b.code === "CABLE" && b.description.includes("1.5mm2"));
    // (20 + 5) m × 3 hilos = 75 → ×1,1 = 82,5 → 83
    expect(c15).toMatchObject({ quantity: 83, unit: "M" });
    const c25 = bom.find((b) => b.code === "CABLE" && b.description.includes("2.5mm2"));
    expect(c25?.quantity).toBe(Math.ceil(10 * 3 * 1.1));
  });

  it("canalizaciones con 5 % de pérdida y nombre legible", () => {
    const bom = BOMService.extractFromElectrical(tablero());
    const d20 = bom.find((b) => b.code === "DUCTO" && b.description.includes("PVC 20"));
    expect(d20?.quantity).toBe(Math.ceil(30 * 1.05));
  });

  it("tierra de protección: sección mínima 4 mm² y largo total +10 %", () => {
    const pe = BOMService.extractFromElectrical(tablero()).find((b) => b.code === "CABLE-PE");
    expect(pe?.quantity).toBe(Math.ceil(35 * 1.1));
    expect(pe?.description).toContain("4mm²");
  });

  it("tierra: con fases mayores a 4 mm² usa la mayor sección", () => {
    const t = tablero({
      circuits: [{ phases: 3, disyuntorAmp: 63, sectionMm2: 16, conductorTipo: "THHN", numConductores: 4, lengthMeters: 10, canalizacionId: "pvc_32" }],
    });
    const pe = BOMService.extractFromElectrical(t).find((b) => b.code === "CABLE-PE");
    expect(pe?.description).toContain("16mm²");
  });

  it("gabinete: polos con 20 % de reserva y tamaño comercial inmediato superior", () => {
    // mono: general 2 + dif 2 + 3 circuitos × 1 = 7 → ×1,2 = 8,4 → 9 → 12 módulos
    const gab = BOMService.extractFromElectrical(tablero()).find((b) => b.code === "TAB-GAB");
    expect(gab?.description).toContain("12 Módulos");
  });

  it("gabinete: trifásico cuenta 4 polos de general/diferencial y 3 por circuito trifásico", () => {
    const t = tablero({
      phases: 3,
      circuits: Array.from({ length: 5 }, () => ({
        phases: 3, disyuntorAmp: 20, sectionMm2: 2.5, conductorTipo: "THHN", numConductores: 4, lengthMeters: 5, canalizacionId: "pvc_20",
      })),
    });
    // 4 + 4 + 15 = 23 → ×1,2 = 27,6 → 28 → 36
    expect(BOMService.extractFromElectrical(t).find((b) => b.code === "TAB-GAB")?.description).toContain("36 Módulos");
  });

  it("gabinete: si excede el mayor comercial sugiere el de 96", () => {
    const t = tablero({
      circuits: Array.from({ length: 120 }, () => ({
        phases: 1, disyuntorAmp: 10, sectionMm2: 1.5, conductorTipo: "THHN", numConductores: 2, lengthMeters: 1, canalizacionId: "pvc_20",
      })),
    });
    expect(BOMService.extractFromElectrical(t).find((b) => b.code === "TAB-GAB")?.description).toContain("96 Módulos");
  });

  it("sin circuitos no agrega tierra y tampoco rompe", () => {
    const bom = BOMService.extractFromElectrical(tablero({ circuits: [], diferenciales: undefined }));
    expect(bom.some((b) => b.code === "CABLE-PE")).toBe(false);
    expect(bom.some((b) => b.code === "TAB-GAB")).toBe(true);
  });
});

describe("BOMService.extractFromHydraulic", () => {
  const tramo = (material: string, d: string, longitudM: number, fittings?: Record<string, number>) =>
    ({ tramo: { material, diametroNominal: d, longitudM, fittings } }) as never;

  it("medidor solo si hay arranque; tubos agrupados por material y diámetro con 5 %", () => {
    const bom = BOMService.extractFromHydraulic(
      [tramo("Cobre", "20", 10), tramo("Cobre", "20", 5), tramo("PVC", "32", 8)],
      { nombreMedidor: "13 mm", diametroMedidorMm: 13 } as never,
    );
    expect(bom[0]).toMatchObject({ code: "MED-01", quantity: 1 });
    expect(bom[0].description).toContain("13 mm");
    expect(bom.find((b) => b.description.endsWith("Cobre - 20"))?.quantity).toBe(Math.ceil(15 * 1.05));
    expect(bom.find((b) => b.description.endsWith("PVC - 32"))?.quantity).toBe(Math.ceil(8 * 1.05));
    expect(BOMService.extractFromHydraulic([tramo("Cobre", "20", 1)]).some((b) => b.code === "MED-01")).toBe(false);
  });

  it("suma piezas especiales por tipo/diámetro/material y omite las de cantidad cero", () => {
    const bom = BOMService.extractFromHydraulic([
      tramo("Cobre", "20", 1, { codos90: 2, tees: 0 }),
      tramo("Cobre", "20", 1, { codos90: 3 }),
    ]);
    const fit = bom.filter((b) => b.code === "FIT");
    expect(fit).toHaveLength(1);
    expect(fit[0]).toMatchObject({ quantity: 5 });
    expect(fit[0].description).toContain("codos90 - 20 (Cobre)");
  });
});

describe("BOMService.extractFromGas / extractFromGasDDD", () => {
  const fit = (over: Record<string, number> = {}) => ({
    codos90: 0, codos45: 0, teesFlujoDirecto: 0, teesFlujoDerivado: 0, llavesPaso: 0, ...over,
  });

  it("legacy: tuberías por diámetro, accesorios sumados y medidor solo en gas natural", () => {
    const secciones = [
      { diameterMm: 15, lengthPhysicalMeters: 10, fittings: fit({ codos90: 2, teesFlujoDirecto: 1 }) },
      { diameterMm: 15, lengthPhysicalMeters: 4, fittings: fit({ teesFlujoDerivado: 2, llavesPaso: 1 }) },
    ] as never;
    const gn = BOMService.extractFromGas(secciones, "GN");
    expect(gn.find((b) => b.code === "TUB-GAS-15mm")?.quantity).toBe(Math.ceil(14 * 1.05));
    expect(gn.find((b) => b.description === "Codo 90° Cu L 15mm")?.quantity).toBe(2);
    expect(gn.find((b) => b.description === "Tee Cu L 15mm")?.quantity).toBe(3);
    expect(gn.some((b) => b.code === "MED-GN")).toBe(true);
    expect(BOMService.extractFromGas(secciones, "GLP").some((b) => b.code === "MED-GN")).toBe(false);
  });

  it("legacy: nunca estima cilindros desde la red (sin dimensionamiento DS 66 no se inventan)", () => {
    const bom = BOMService.extractFromGas([], "GLP");
    expect(bom).toEqual([]);
  });

  const tramosDDD = [
    { material: "Cobre", diametroInteriorMm: 13, longitudFisicaM: 6, fittings: fit({ codos90: 1, codos45: 2 }) },
    { material: "Cobre", diametroInteriorMm: 13, longitudFisicaM: 4, fittings: fit({ llavesPaso: 1 }) },
  ] as never;

  it("DDD: agrupa por material y diámetro", () => {
    const bom = BOMService.extractFromGasDDD(tramosDDD, "GN");
    expect(bom.find((b) => b.code === "TUB-GAS-13mm")?.quantity).toBe(Math.ceil(10 * 1.05));
    expect(bom.find((b) => b.description === "Codo 45° Cobre Ø13mm")?.quantity).toBe(2);
    expect(bom.find((b) => b.description === "Llave de Paso Gas Ø13mm")?.quantity).toBe(1);
    expect(bom.some((b) => b.code === "MED-GN")).toBe(true);
  });

  it("DDD: GLP con equipo dimensionado agrega cilindros, regulador y colector; si no está contrastado lo dice", () => {
    const ok = BOMService.extractFromGasDDD(tramosDDD, "GLP", { cilindrosTotales: 4, capacidadKg: 45, contrastado: true });
    expect(ok.find((b) => b.code === "CIL-45")).toMatchObject({ quantity: 4 });
    expect(ok.find((b) => b.code === "CIL-45")?.description).not.toContain("estimativo");
    expect(ok.some((b) => b.code === "REG-GLP")).toBe(true);
    expect(ok.some((b) => b.code === "COL-GLP")).toBe(true);

    const est = BOMService.extractFromGasDDD(tramosDDD, "GLP", { cilindrosTotales: 2, capacidadKg: 15, contrastado: false });
    expect(est.find((b) => b.code === "CIL-15")?.description).toContain("estimativo");
  });

  it("DDD: GLP sin equipo (o con 0 cilindros) no inventa cilindros ni medidor", () => {
    for (const eq of [undefined, null, { cilindrosTotales: 0, capacidadKg: 45, contrastado: true }]) {
      const bom = BOMService.extractFromGasDDD(tramosDDD, "GLP", eq as never);
      expect(bom.some((b) => b.code?.startsWith("CIL") || b.code === "MED-GN")).toBe(false);
    }
  });
});

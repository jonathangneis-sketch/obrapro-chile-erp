/**
 * Reportes de Abastecimiento — pruebas.
 *
 * Cubre las tres agregaciones (categoría, proveedor, mes), el filtro de
 * fecha/estado, y el caso "sin datos" — que debe devolver vacío, no ceros
 * que parezcan datos reales.
 */
import { describe, it, expect } from "vitest";
import type { ItemOC, OrdenCompra } from "@/types/abastecimiento";
import {
  categoriaDeItem,
  construirReporteAbastecimiento,
  filtrarOrdenesParaReporte,
  gastoMensual,
  gastoPorCategoria,
  gastoPorProveedor,
  particionarPorMoneda,
  SIN_CATEGORIZAR,
} from "@/lib/domain/abastecimiento/reportesAbastecimiento";

function item(overrides: Partial<ItemOC> = {}): ItemOC {
  return {
    id: overrides.id ?? "item-1",
    descripcion: overrides.descripcion ?? "Cemento",
    unidad: overrides.unidad ?? "sc",
    cantidad: overrides.cantidad ?? 10,
    precioUnitario: overrides.precioUnitario ?? 1000,
    descuento: overrides.descuento ?? 0,
    total: overrides.total ?? 10000,
    ...overrides,
  };
}

function oc(overrides: Partial<OrdenCompra> = {}): OrdenCompra {
  return {
    id: overrides.id ?? "oc-1",
    organizationId: "org-1",
    proyectoId: "proy-1",
    proveedorId: overrides.proveedorId ?? "prov-1",
    proveedorNombre: overrides.proveedorNombre ?? "Ferretería Central",
    numero: overrides.numero ?? "OC-2026-0001",
    estado: overrides.estado ?? "APROBADA",
    items: overrides.items ?? [item()],
    subtotal: overrides.subtotal ?? 10000,
    iva: overrides.iva ?? 1900,
    total: overrides.total ?? 11900,
    moneda: "CLP",
    condicionesPago: "30 días",
    fechaEntregaEsperada: null,
    observaciones: "",
    aprobadoPor: null,
    creadoPor: "uid-1",
    creadoEn: overrides.creadoEn ?? new Date("2026-08-05T12:00:00"),
    actualizadoEn: overrides.creadoEn ?? new Date("2026-08-05T12:00:00"),
    ...overrides,
  };
}

describe("categoriaDeItem", () => {
  it("deriva la categoría desde el prefijo de recursoCodigo", () => {
    expect(categoriaDeItem({ recursoCodigo: "MAT-0001" })).toBe("Materiales");
    expect(categoriaDeItem({ recursoCodigo: "MO-0012" })).toBe("Mano de Obra");
    expect(categoriaDeItem({ recursoCodigo: "EQ-0003" })).toBe("Equipos");
    expect(categoriaDeItem({ recursoCodigo: "SUB-0007" })).toBe("Subcontratos");
  });

  it("cae a 'Sin categorizar' cuando no hay recursoCodigo o el prefijo es desconocido", () => {
    expect(categoriaDeItem({})).toBe(SIN_CATEGORIZAR);
    expect(categoriaDeItem({ recursoCodigo: "" })).toBe(SIN_CATEGORIZAR);
    expect(categoriaDeItem({ recursoCodigo: "XYZ-0001" })).toBe(SIN_CATEGORIZAR);
  });
});

describe("gastoPorCategoria", () => {
  it("suma el total neto de los ítems agrupados por categoría", () => {
    const ordenes = [
      oc({
        id: "oc-1",
        items: [
          item({ id: "i1", recursoCodigo: "MAT-0001", total: 100_000 }),
          item({ id: "i2", recursoCodigo: "MAT-0002", total: 50_000 }),
        ],
      }),
      oc({
        id: "oc-2",
        items: [item({ id: "i3", recursoCodigo: "EQ-0001", total: 200_000 })],
      }),
    ];

    const resultado = gastoPorCategoria(ordenes);

    expect(resultado).toEqual([
      { categoria: "Equipos", monto: 200_000, cantidadItems: 1, cantidadOC: 1 },
      { categoria: "Materiales", monto: 150_000, cantidadItems: 2, cantidadOC: 1 },
    ]);
  });

  it("no fabrica categorías: ítems sin recursoCodigo van a 'Sin categorizar'", () => {
    const resultado = gastoPorCategoria([
      oc({ items: [item({ recursoCodigo: undefined, total: 5_000 })] }),
    ]);
    expect(resultado).toEqual([
      { categoria: SIN_CATEGORIZAR, monto: 5_000, cantidadItems: 1, cantidadOC: 1 },
    ]);
  });

  it("devuelve arreglo vacío si no hay órdenes", () => {
    expect(gastoPorCategoria([])).toEqual([]);
  });
});

describe("gastoPorProveedor", () => {
  it("agrupa por proveedorId sumando el total de cada OC (con IVA)", () => {
    const ordenes = [
      oc({ id: "oc-1", proveedorId: "p1", proveedorNombre: "Proveedor A", total: 100_000 }),
      oc({ id: "oc-2", proveedorId: "p1", proveedorNombre: "Proveedor A", total: 50_000 }),
      oc({ id: "oc-3", proveedorId: "p2", proveedorNombre: "Proveedor B", total: 300_000 }),
    ];

    const resultado = gastoPorProveedor(ordenes);

    expect(resultado).toEqual([
      {
        proveedorId: "p2",
        proveedorNombre: "Proveedor B",
        monto: 300_000,
        cantidadOC: 1,
        ticketPromedio: 300_000,
      },
      {
        proveedorId: "p1",
        proveedorNombre: "Proveedor A",
        monto: 150_000,
        cantidadOC: 2,
        ticketPromedio: 75_000,
      },
    ]);
  });

  it("usa el nombre desnormalizado de la OC más reciente si el proveedor cambió de razón social", () => {
    const resultado = gastoPorProveedor([
      oc({
        id: "oc-1",
        proveedorId: "p1",
        proveedorNombre: "Nombre Viejo SPA",
        total: 10_000,
        creadoEn: new Date("2026-01-01"),
      }),
      oc({
        id: "oc-2",
        proveedorId: "p1",
        proveedorNombre: "Nombre Nuevo SPA",
        total: 20_000,
        creadoEn: new Date("2026-06-01"),
      }),
    ]);
    expect(resultado[0].proveedorNombre).toBe("Nombre Nuevo SPA");
  });
});

describe("gastoMensual", () => {
  it("agrupa por mes de creadoEn y ordena cronológicamente", () => {
    const resultado = gastoMensual([
      oc({ id: "oc-1", creadoEn: new Date("2026-03-15"), total: 10_000 }),
      oc({ id: "oc-2", creadoEn: new Date("2026-01-05"), total: 5_000 }),
      oc({ id: "oc-3", creadoEn: new Date("2026-01-20"), total: 7_000 }),
    ]);

    expect(resultado.map((r) => r.mes)).toEqual(["2026-01", "2026-03"]);
    expect(resultado[0]).toMatchObject({ monto: 12_000, cantidadOC: 2, label: "ene 2026" });
    expect(resultado[1]).toMatchObject({ monto: 10_000, cantidadOC: 1, label: "mar 2026" });
  });

  it("no rellena meses vacíos con ceros — solo devuelve meses con OC real", () => {
    const resultado = gastoMensual([
      oc({ creadoEn: new Date("2026-01-10"), total: 1_000 }),
      oc({ creadoEn: new Date("2026-06-10"), total: 1_000 }),
    ]);
    // Si rellenara, habría 6 entradas (ene..jun); solo debe haber 2.
    expect(resultado).toHaveLength(2);
  });

  it("devuelve arreglo vacío si no hay órdenes", () => {
    expect(gastoMensual([])).toEqual([]);
  });
});

describe("filtrarOrdenesParaReporte", () => {
  const ordenes = [
    oc({ id: "oc-1", estado: "APROBADA", creadoEn: new Date("2026-02-10") }),
    oc({ id: "oc-2", estado: "BORRADOR", creadoEn: new Date("2026-03-10") }),
    oc({ id: "oc-3", estado: "RECEPCIONADA", creadoEn: new Date("2026-04-10") }),
    oc({ id: "oc-4", estado: "ANULADA", creadoEn: new Date("2026-05-10") }),
  ];

  it("sin filtro devuelve todas las órdenes (comportamiento explícito, no oculta nada)", () => {
    expect(filtrarOrdenesParaReporte(ordenes, {})).toHaveLength(4);
  });

  it("filtra por conjunto de estados", () => {
    const resultado = filtrarOrdenesParaReporte(ordenes, {
      estados: ["APROBADA", "RECEPCIONADA"],
    });
    expect(resultado.map((o) => o.id)).toEqual(["oc-1", "oc-3"]);
  });

  it("filtra por rango de fechas inclusivo en ambos extremos", () => {
    const resultado = filtrarOrdenesParaReporte(ordenes, {
      desde: new Date("2026-03-01"),
      hasta: new Date("2026-04-30"),
    });
    expect(resultado.map((o) => o.id)).toEqual(["oc-2", "oc-3"]);
  });

  it("combina fecha y estado", () => {
    const resultado = filtrarOrdenesParaReporte(ordenes, {
      desde: new Date("2026-01-01"),
      hasta: new Date("2026-12-31"),
      estados: ["ANULADA"],
    });
    expect(resultado.map((o) => o.id)).toEqual(["oc-4"]);
  });

  it("devuelve vacío si nada cae en el rango, sin lanzar error", () => {
    const resultado = filtrarOrdenesParaReporte(ordenes, {
      desde: new Date("2099-01-01"),
    });
    expect(resultado).toEqual([]);
  });
});

describe("particionarPorMoneda", () => {
  it("separa OC en CLP de OC en otras monedas sin sumarlas", () => {
    const clp1 = oc({ id: "oc-1", moneda: "CLP" });
    const usd1 = oc({ id: "oc-2", moneda: "USD" });
    const uf1 = oc({ id: "oc-3", moneda: "UF" });

    const { clp, otras } = particionarPorMoneda([clp1, usd1, uf1]);

    expect(clp.map((o) => o.id)).toEqual(["oc-1"]);
    expect(otras.map((o) => o.id)).toEqual(["oc-2", "oc-3"]);
  });

  it("con lista vacía devuelve ambas particiones vacías", () => {
    expect(particionarPorMoneda([])).toEqual({ clp: [], otras: [] });
  });
});

describe("construirReporteAbastecimiento", () => {
  it("combina totales y las tres agregaciones", () => {
    const ordenes = [
      oc({
        id: "oc-1",
        proveedorId: "p1",
        proveedorNombre: "Proveedor A",
        total: 100_000,
        creadoEn: new Date("2026-01-10"),
        items: [item({ recursoCodigo: "MAT-0001", total: 84_034 })],
      }),
      oc({
        id: "oc-2",
        proveedorId: "p2",
        proveedorNombre: "Proveedor B",
        total: 50_000,
        creadoEn: new Date("2026-02-10"),
        items: [item({ recursoCodigo: "EQ-0001", total: 42_017 })],
      }),
    ];

    const reporte = construirReporteAbastecimiento(ordenes);

    expect(reporte.totalOrdenes).toBe(2);
    expect(reporte.montoTotal).toBe(150_000);
    expect(reporte.ticketPromedio).toBe(75_000);
    expect(reporte.porCategoria.map((c) => c.categoria)).toEqual(["Materiales", "Equipos"]);
    expect(reporte.porProveedor).toHaveLength(2);
    expect(reporte.porMes).toHaveLength(2);
  });

  it("con lista vacía devuelve un reporte honestamente vacío, no ceros de un gráfico roto", () => {
    const reporte = construirReporteAbastecimiento([]);
    expect(reporte).toEqual({
      totalOrdenes: 0,
      montoTotal: 0,
      ticketPromedio: 0,
      porCategoria: [],
      porProveedor: [],
      porMes: [],
    });
  });
});

/**
 * Costeo de inventario (PPM) — pruebas.
 *
 * La propiedad crítica que se prueba aquí es que una compra chica y cara NO
 * revalorice todo el stock existente. Ese era el defecto del modelo anterior
 * (precio de la última compra), y es un fallo silencioso de los peores: no
 * lanza error, no rompe la pantalla, solo hace que el valor del inventario y
 * el costo imputado a las partidas queden mal para siempre.
 */
import { describe, it, expect } from "vitest";
import {
  recalcularCostoPromedio,
  costoDeSalida,
  valorizarInventario,
  type ItemValorizable,
} from "@/lib/domain/abastecimiento/costeoInventario";

describe("recalcularCostoPromedio", () => {
  it("promedia ponderando por cantidad, no por número de compras", () => {
    // 100 sacos a $4.000 + 100 sacos a $6.000 → promedio $5.000.
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 4_000,
      cantidadEntrante: 100,
      costoUnitarioEntrante: 6_000,
    });

    expect(r.costoPromedio).toBe(5_000);
    expect(r.stockResultante).toBe(200);
    expect(r.valorTotal).toBe(1_000_000);
  });

  it("una compra chica y cara NO revaloriza todo el stock existente", () => {
    // El defecto que este módulo existe para corregir: 1.000 sacos a $4.000 y
    // una compra de urgencia de 10 sacos a $6.000. Con "precio de la última
    // compra" el inventario saltaba a $6.060.000; con PPM sube a $4.059.600.
    const r = recalcularCostoPromedio({
      stockActual: 1_000,
      costoPromedioActual: 4_000,
      cantidadEntrante: 10,
      costoUnitarioEntrante: 6_000,
    });

    expect(r.costoPromedio).toBeCloseTo(4_019.8, 1);
    expect(r.valorTotal).toBeLessThan(4_100_000);
    // Con el modelo viejo el valor habría sido 1010 × 6000 = 6.060.000.
    expect(r.valorTotal).toBeLessThan(6_000_000);
  });

  it("reporta la variación porcentual del costo promedio", () => {
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 1_000,
      cantidadEntrante: 100,
      costoUnitarioEntrante: 3_000,
    });

    expect(r.costoPromedio).toBe(2_000);
    expect(r.variacionPorcentual).toBe(100);
  });

  it("distribuye los costos adicionales (flete) sobre el material recibido", () => {
    // 100 unidades a $1.000 + $50.000 de flete → $1.500 por unidad.
    const r = recalcularCostoPromedio({
      stockActual: 0,
      costoPromedioActual: 0,
      cantidadEntrante: 100,
      costoUnitarioEntrante: 1_000,
      costosAdicionales: 50_000,
    });

    expect(r.costoPromedio).toBe(1_500);
  });

  it("con stock previo 0 el promedio es el costo de la entrada", () => {
    const r = recalcularCostoPromedio({
      stockActual: 0,
      costoPromedioActual: 0,
      cantidadEntrante: 50,
      costoUnitarioEntrante: 2_500,
    });

    expect(r.costoPromedio).toBe(2_500);
    expect(r.stockResultante).toBe(50);
  });

  it("un stock previo negativo no arrastra valor negativo al promedio nuevo", () => {
    // Un stock negativo puede existir por un ajuste mal hecho. Si se ponderara,
    // el costo promedio saldría negativo o disparatado y contaminaría todas
    // las salidas siguientes.
    const r = recalcularCostoPromedio({
      stockActual: -20,
      costoPromedioActual: 1_000,
      cantidadEntrante: 100,
      costoUnitarioEntrante: 2_000,
    });

    expect(r.costoPromedio).toBe(2_000);
    expect(r.stockResultante).toBe(100);
  });

  it("material sin precio conocido (costo previo 0) baja el promedio, que es lo correcto", () => {
    // 100 unidades donadas (costo 0) + 100 compradas a $2.000 → $1.000.
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 0,
      cantidadEntrante: 100,
      costoUnitarioEntrante: 2_000,
    });

    expect(r.costoPromedio).toBe(1_000);
  });

  it("una entrada de cantidad 0 no cambia nada", () => {
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 4_000,
      cantidadEntrante: 0,
      costoUnitarioEntrante: 9_999,
    });

    expect(r.costoPromedio).toBe(4_000);
    expect(r.stockResultante).toBe(100);
    expect(r.variacionPorcentual).toBe(0);
  });

  it("una cantidad entrante negativa no se trata como entrada", () => {
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 4_000,
      cantidadEntrante: -50,
      costoUnitarioEntrante: 9_999,
    });

    expect(r.costoPromedio).toBe(4_000);
    expect(r.stockResultante).toBe(100);
  });

  it("nunca devuelve NaN aunque las entradas sean basura", () => {
    const r = recalcularCostoPromedio({
      stockActual: NaN,
      costoPromedioActual: Infinity,
      cantidadEntrante: 100,
      costoUnitarioEntrante: NaN,
    });

    expect(Number.isNaN(r.costoPromedio)).toBe(false);
    expect(Number.isNaN(r.valorTotal)).toBe(false);
    expect(r.costoPromedio).toBe(0);
  });

  it("un costo unitario negativo se trata como cero, no resta valor", () => {
    const r = recalcularCostoPromedio({
      stockActual: 100,
      costoPromedioActual: 1_000,
      cantidadEntrante: 100,
      costoUnitarioEntrante: -5_000,
    });

    expect(r.costoPromedio).toBe(500);
    expect(r.costoPromedio).toBeGreaterThanOrEqual(0);
  });

  it("es estable al aplicarse muchas veces (no acumula deriva)", () => {
    // 20 entradas iguales al mismo precio deben dejar el promedio en ese precio.
    let stock = 0;
    let costo = 0;
    for (let i = 0; i < 20; i++) {
      const r = recalcularCostoPromedio({
        stockActual: stock,
        costoPromedioActual: costo,
        cantidadEntrante: 33,
        costoUnitarioEntrante: 1_234,
      });
      stock = r.stockResultante;
      costo = r.costoPromedio;
    }

    expect(costo).toBeCloseTo(1_234, 2);
    expect(stock).toBe(660);
  });
});

describe("costoDeSalida", () => {
  it("imputa cantidad × costo promedio vigente", () => {
    expect(costoDeSalida(10, 4_500)).toBe(45_000);
  });

  it("redondea a peso entero (el CLP no tiene decimales)", () => {
    expect(costoDeSalida(3, 1_333.33)).toBe(4_000);
  });

  it("una salida no puede imputar costo negativo", () => {
    expect(costoDeSalida(-10, 4_500)).toBe(0);
    expect(costoDeSalida(10, -4_500)).toBe(0);
  });

  it("no propaga NaN a la partida", () => {
    expect(costoDeSalida(NaN, 4_500)).toBe(0);
  });
});

describe("valorizarInventario", () => {
  const items: ItemValorizable[] = [
    { id: "1", nombre: "Cemento", categoria: "Áridos y cementos", unidad: "sc", stockActual: 100, stockCritico: 20, costoPromedio: 4_000 },
    { id: "2", nombre: "Fierro 8mm", categoria: "Acero", unidad: "kg", stockActual: 10, stockCritico: 50, costoPromedio: 1_200 },
    { id: "3", nombre: "Clavos", categoria: "Acero", unidad: "kg", stockActual: 0, stockCritico: 5, costoPromedio: 2_000 },
  ];

  it("suma el valor total del inventario", () => {
    const r = valorizarInventario(items);
    expect(r.valorTotal).toBe(100 * 4_000 + 10 * 1_200);
  });

  it("el total cuadra exactamente con la suma de las líneas visibles", () => {
    // Un total que no cuadra con sus líneas por redondeo destruye la confianza
    // en todo el informe: se suma sobre los valores ya redondeados.
    const r = valorizarInventario([
      { id: "a", nombre: "X", unidad: "un", stockActual: 3, costoPromedio: 33.333 },
      { id: "b", nombre: "Y", unidad: "un", stockActual: 7, costoPromedio: 14.286 },
    ]);

    const sumaLineas = r.lineas.reduce((acc, l) => acc + l.valorTotal, 0);
    expect(r.valorTotal).toBe(sumaLineas);
  });

  it("cuenta ítems bajo mínimo y con stock", () => {
    const r = valorizarInventario(items);
    expect(r.itemsConStock).toBe(2);
    // Fierro (10 <= 50) y Clavos (0 <= 5) están bajo mínimo.
    expect(r.itemsBajoMinimo).toBe(2);
  });

  it("marca como estimado el costo que salió del precio de referencia, no de PPM", () => {
    const r = valorizarInventario([
      { id: "a", nombre: "Con PPM", unidad: "un", stockActual: 10, costoPromedio: 1_000 },
      { id: "b", nombre: "Sin PPM", unidad: "un", stockActual: 10, precioUnitarioRef: 900 },
    ]);

    expect(r.itemsConCostoEstimado).toBe(1);
    expect(r.lineas.find((l) => l.id === "b")?.costoEstimado).toBe(true);
    expect(r.lineas.find((l) => l.id === "a")?.costoEstimado).toBe(false);
  });

  it("prefiere el PPM sobre el precio de referencia cuando existen ambos", () => {
    const r = valorizarInventario([
      { id: "a", nombre: "X", unidad: "un", stockActual: 10, costoPromedio: 1_000, precioUnitarioRef: 5_000 },
    ]);

    expect(r.lineas[0].costoUnitario).toBe(1_000);
    expect(r.valorTotal).toBe(10_000);
  });

  it("agrupa el valor por categoría, de mayor a menor", () => {
    const r = valorizarInventario(items);
    expect(r.valorPorCategoria[0]).toEqual({ categoria: "Áridos y cementos", valor: 400_000 });
    expect(r.valorPorCategoria[1]).toEqual({ categoria: "Acero", valor: 12_000 });
  });

  it("agrupa bajo 'Sin categoría' los ítems sin categoría o con categoría vacía", () => {
    const r = valorizarInventario([
      { id: "a", nombre: "X", unidad: "un", stockActual: 1, costoPromedio: 100 },
      { id: "b", nombre: "Y", categoria: "   ", unidad: "un", stockActual: 1, costoPromedio: 100 },
    ]);

    expect(r.valorPorCategoria).toEqual([{ categoria: "Sin categoría", valor: 200 }]);
  });

  it("un ítem sin ningún costo conocido vale 0, no NaN", () => {
    const r = valorizarInventario([
      { id: "a", nombre: "Huérfano", unidad: "un", stockActual: 50 },
    ]);

    expect(r.valorTotal).toBe(0);
    expect(r.lineas[0].costoEstimado).toBe(false);
  });

  it("un inventario vacío devuelve totales en cero sin romper", () => {
    const r = valorizarInventario([]);
    expect(r.valorTotal).toBe(0);
    expect(r.lineas).toEqual([]);
    expect(r.valorPorCategoria).toEqual([]);
  });
});

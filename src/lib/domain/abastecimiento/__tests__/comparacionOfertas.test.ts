/**
 * Comparación de ofertas — pruebas del motor de adjudicación.
 *
 * Lo que se prueba aquí no es "que ordene una lista", sino las propiedades de
 * las que depende que la recomendación sea defendible ante una auditoría: que
 * el más barato no gane automáticamente cuando entrega tardísimo, que un
 * proveedor sin historial no quede eliminado de entrada, y sobre todo que el
 * sistema DETECTE cuándo la adjudicación se aparta de su propia
 * recomendación — porque ese es el control anti-compra-dirigida y, si falla,
 * falla en silencio.
 */
import { describe, it, expect } from "vitest";
import {
  compararOfertas,
  requiereJustificacion,
  calcularTotalOferta,
  hayCompetencia,
  PESOS_DEFAULT,
} from "@/lib/domain/abastecimiento/comparacionOfertas";
import type { OfertaProveedor } from "@/types/abastecimiento";

function oferta(
  proveedorId: string,
  total: number,
  plazoEntregaDias: number,
  evaluacionProveedor?: number,
  items: OfertaProveedor["items"] = [],
): OfertaProveedor {
  return {
    proveedorId,
    proveedorNombre: `Proveedor ${proveedorId}`,
    evaluacionProveedor,
    items,
    total,
    plazoEntregaDias,
    condicionesPago: "30 días",
    recibidaEn: new Date("2026-08-19T10:00:00Z"),
  };
}

describe("compararOfertas — criterio ponderado", () => {
  it("no adjudica al más barato cuando su plazo es desproporcionado", () => {
    // El caso que justifica todo el módulo: en obra, 45 días de espera por un
    // ahorro de 10% es una partida detenida mes y medio.
    const resultado = compararOfertas([
      oferta("barato-lento", 900_000, 45, 4),
      oferta("caro-rapido", 1_000_000, 3, 4),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("caro-rapido");
  });

  it("adjudica al más barato cuando el plazo es equivalente", () => {
    const resultado = compararOfertas([
      oferta("a", 1_000_000, 5, 4),
      oferta("b", 800_000, 5, 4),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("b");
  });

  it("desempata por evaluación histórica cuando precio y plazo son iguales", () => {
    const resultado = compararOfertas([
      oferta("malo", 1_000_000, 10, 2),
      oferta("bueno", 1_000_000, 10, 5),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("bueno");
  });

  it("da el punto medio a un proveedor sin evaluación previa, no cero", () => {
    // Si un proveedor nuevo puntuara 0 en evaluación, jamás podría ganar una
    // cotización aunque fuera el más barato y el más rápido — el sistema
    // quedaría cerrado a proveedores nuevos para siempre.
    const resultado = compararOfertas([
      oferta("nuevo", 900_000, 5, undefined),
      oferta("conocido", 1_200_000, 12, 4),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("nuevo");
    expect(resultado.ranking.find((r) => r.proveedorId === "nuevo")?.evaluacionProveedor).toBe(3);
    expect(resultado.ranking.map((r) => [r.proveedorId, r.sinCalificar])).toContainEqual(["nuevo", true]);
    expect(resultado.ranking.filter((r) => r.sinCalificar)).toHaveLength(1);
  });

  it("respeta pesos personalizados: con plazo dominante gana el más rápido", () => {
    // 30% más barato a cambio de 5 días más de espera.
    const ofertas = [
      oferta("barato-lento", 700_000, 15, 4),
      oferta("caro-rapido", 1_000_000, 10, 4),
    ];

    // Con los pesos por defecto (precio 0.5) el ahorro justifica la espera.
    expect(compararOfertas(ofertas).recomendada?.proveedorId).toBe("barato-lento");

    // Una obra con multa por atraso pesa el plazo por sobre el precio y se
    // invierte la recomendación, sin tocar el motor.
    const conPlazoDominante = compararOfertas(ofertas, "ponderado", {
      precio: 0.2,
      plazo: 0.7,
      evaluacion: 0.1,
    });
    expect(conPlazoDominante.recomendada?.proveedorId).toBe("caro-rapido");
  });

  it("no exagera una diferencia trivial de precio hasta invertir la recomendación", () => {
    // Regresión del defecto que tenía la normalización min-max: repartía
    // siempre el rango completo 0–100 entre las ofertas, así que un 3% de
    // diferencia de precio pesaba lo mismo que un 300% y aplastaba al plazo.
    // Aquí, ahorrar $30.000 NO debe justificar 27 días de atraso.
    const resultado = compararOfertas([
      oferta("barato-lento", 970_000, 30, 4),
      oferta("caro-rapido", 1_000_000, 3, 4),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("caro-rapido");

    // Y la diferencia de puntaje por precio debe ser proporcional al 3% real.
    const barato = resultado.ranking.find((r) => r.proveedorId === "barato-lento")!;
    const caro = resultado.ranking.find((r) => r.proveedorId === "caro-rapido")!;
    expect(barato.puntajePrecio - caro.puntajePrecio).toBeLessThan(10);
  });
});

describe("compararOfertas — criterios explícitos", () => {
  const ofertas = [
    oferta("a", 1_000_000, 2, 3),
    oferta("b", 800_000, 20, 5),
    oferta("c", 900_000, 10, 1),
  ];

  it("menor_precio elige el total más bajo aunque el plazo sea el peor", () => {
    expect(compararOfertas(ofertas, "menor_precio").recomendada?.proveedorId).toBe("b");
  });

  it("mejor_plazo elige el plazo más corto aunque sea el más caro", () => {
    expect(compararOfertas(ofertas, "mejor_plazo").recomendada?.proveedorId).toBe("a");
  });

  it("mejor_evaluacion elige el mejor evaluado", () => {
    expect(compararOfertas(ofertas, "mejor_evaluacion").recomendada?.proveedorId).toBe("b");
  });

  it("a igual precio, menor_precio desempata por plazo", () => {
    const empate = compararOfertas(
      [oferta("lento", 500_000, 30, 4), oferta("rapido", 500_000, 4, 4)],
      "menor_precio",
    );
    expect(empate.recomendada?.proveedorId).toBe("rapido");
  });
});

describe("compararOfertas — ofertas inválidas e incompletas", () => {
  it("descarta ofertas con total cero en vez de darles el primer lugar", () => {
    // Un proveedor que responde "no cotizo" (total 0) sería el más barato
    // según cualquier comparación ingenua de precios.
    const resultado = compararOfertas([
      oferta("no-cotiza", 0, 5, 5),
      oferta("real", 1_000_000, 10, 3),
    ]);

    expect(resultado.recomendada?.proveedorId).toBe("real");
    expect(resultado.ranking).toHaveLength(1);
  });

  it("devuelve resultado vacío y sin recomendación si no hay ofertas válidas", () => {
    const resultado = compararOfertas([]);
    expect(resultado.recomendada).toBeNull();
    expect(resultado.ranking).toEqual([]);
    expect(resultado.ahorroVsMasCara).toBe(0);
  });

  it("marca como incompleta la oferta que no cotizó todos los ítems", () => {
    const resultado = compararOfertas([
      oferta("parcial", 500_000, 5, 4, [
        { itemSolicitudId: "i1", descripcion: "Cemento", unidad: "sc", cantidadOfertada: 100, precioUnitario: 5000 },
        { itemSolicitudId: "i2", descripcion: "Fierro", unidad: "kg", cantidadOfertada: 0, precioUnitario: 0, noDisponible: true },
      ]),
    ]);

    const evaluada = resultado.ranking[0];
    expect(evaluada.completa).toBe(false);
    expect(evaluada.itemsNoDisponibles).toBe(1);
    expect(resultado.justificacion).toContain("compra aparte");
  });
});

describe("compararOfertas — métricas de ahorro y transparencia", () => {
  it("calcula la dispersión de precio y el ahorro contra la oferta más cara", () => {
    const resultado = compararOfertas([
      oferta("caro", 1_500_000, 5, 4),
      oferta("medio", 1_200_000, 5, 4),
      oferta("barato", 1_000_000, 5, 4),
    ]);

    expect(resultado.dispersionPrecio).toBe(500_000);
    expect(resultado.recomendada?.proveedorId).toBe("barato");
    expect(resultado.ahorroVsMasCara).toBe(500_000);
  });

  it("expone el sobrecosto y los días extra de cada oferta respecto de la mejor", () => {
    const resultado = compararOfertas([
      oferta("a", 1_000_000, 5, 4),
      oferta("b", 1_250_000, 12, 4),
    ]);

    const b = resultado.ranking.find((r) => r.proveedorId === "b")!;
    expect(b.sobrecostoVsMinimo).toBe(250_000);
    expect(b.diasExtraVsMinimo).toBe(7);
  });

  it("advierte explícitamente cuando hubo una sola oferta", () => {
    const resultado = compararOfertas([oferta("solo", 1_000_000, 5, 4)]);
    expect(resultado.justificacion).toContain("No hubo competencia");
  });

  it("los puntajes quedan acotados a 0–100", () => {
    const resultado = compararOfertas([
      oferta("a", 100, 1, 5),
      oferta("b", 10_000_000, 90, 1),
    ]);

    for (const r of resultado.ranking) {
      expect(r.puntajeTotal).toBeGreaterThanOrEqual(0);
      expect(r.puntajeTotal).toBeLessThanOrEqual(100);
      expect(r.puntajePrecio).toBeLessThanOrEqual(100);
      expect(r.puntajePlazo).toBeLessThanOrEqual(100);
    }
  });

  it("con ofertas idénticas nadie es penalizado en los ejes empatados", () => {
    // max === min en precio y plazo: dividir por (max-min) sería NaN/Infinity
    // y arruinaría el puntaje de todas.
    const resultado = compararOfertas([
      oferta("a", 1_000_000, 10, 4),
      oferta("b", 1_000_000, 10, 4),
    ]);

    expect(resultado.ranking[0].puntajePrecio).toBe(100);
    expect(resultado.ranking[0].puntajePlazo).toBe(100);
    expect(Number.isNaN(resultado.ranking[0].puntajeTotal)).toBe(false);
  });

  it("los pesos por defecto suman 1 (si no, el puntaje no sería sobre 100)", () => {
    const suma = PESOS_DEFAULT.precio + PESOS_DEFAULT.plazo + PESOS_DEFAULT.evaluacion;
    expect(suma).toBeCloseTo(1, 10);
  });
});

describe("requiereJustificacion — control anti-compra-dirigida", () => {
  const resultado = compararOfertas([
    oferta("recomendado", 800_000, 5, 4),
    oferta("otro", 1_500_000, 20, 2),
  ]);

  it("no exige justificación al adjudicar la oferta recomendada", () => {
    expect(requiereJustificacion(resultado, "recomendado")).toBe(false);
  });

  it("EXIGE justificación al adjudicar una oferta distinta a la recomendada", () => {
    expect(requiereJustificacion(resultado, "otro")).toBe(true);
  });

  it("no exige justificación cuando hubo una sola oferta (no había con qué comparar)", () => {
    const unica = compararOfertas([oferta("solo", 1_000_000, 5, 4)]);
    expect(requiereJustificacion(unica, "solo")).toBe(false);
  });
});

describe("hayCompetencia", () => {
  it("es falso con una sola oferta válida", () => {
    expect(hayCompetencia([oferta("a", 1_000_000, 5)])).toBe(false);
  });

  it("es falso si la segunda oferta es inválida (total 0)", () => {
    expect(hayCompetencia([oferta("a", 1_000_000, 5), oferta("b", 0, 5)])).toBe(false);
  });

  it("es verdadero con dos ofertas válidas", () => {
    expect(hayCompetencia([oferta("a", 1_000_000, 5), oferta("b", 900_000, 5)])).toBe(true);
  });
});

describe("calcularTotalOferta", () => {
  it("suma cantidad × precio de cada ítem", () => {
    const total = calcularTotalOferta([
      { itemSolicitudId: "i1", descripcion: "Cemento", unidad: "sc", cantidadOfertada: 100, precioUnitario: 5_000 },
      { itemSolicitudId: "i2", descripcion: "Arena", unidad: "m3", cantidadOfertada: 10, precioUnitario: 20_000 },
    ]);
    expect(total).toBe(700_000);
  });

  it("excluye del total los ítems marcados como no disponibles", () => {
    const total = calcularTotalOferta([
      { itemSolicitudId: "i1", descripcion: "Cemento", unidad: "sc", cantidadOfertada: 100, precioUnitario: 5_000 },
      { itemSolicitudId: "i2", descripcion: "Arena", unidad: "m3", cantidadOfertada: 10, precioUnitario: 20_000, noDisponible: true },
    ]);
    expect(total).toBe(500_000);
  });

  it("ignora valores no numéricos en vez de propagar NaN al total", () => {
    const total = calcularTotalOferta([
      { itemSolicitudId: "i1", descripcion: "X", unidad: "un", cantidadOfertada: NaN, precioUnitario: 1_000 },
      { itemSolicitudId: "i2", descripcion: "Y", unidad: "un", cantidadOfertada: 5, precioUnitario: 1_000 },
    ]);
    expect(total).toBe(5_000);
  });

  it("trata cantidades y precios negativos como cero", () => {
    const total = calcularTotalOferta([
      { itemSolicitudId: "i1", descripcion: "X", unidad: "un", cantidadOfertada: -10, precioUnitario: 1_000 },
    ]);
    expect(total).toBe(0);
  });
});

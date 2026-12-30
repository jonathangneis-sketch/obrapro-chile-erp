/**
 * Motor de importación de presupuesto — comportamiento requerido.
 *
 * Estos tests fijan las garantías que el importador anterior NO tenía y que
 * costaban datos reales: no perder el avance físico, no perder los costos
 * incurridos, no dejar huérfanos los docIds, no convertir typos en ceros
 * silenciosos, y parsear bien los números en formato chileno.
 */

import { describe, it, expect } from "vitest";
import {
  parseNumeroChileno,
  planearImportacion,
  camposActualizacionPartida,
  resumirPlan,
  type MapeoColumnas,
  type PartidaExistente,
} from "@/lib/import/planPresupuesto";

const MAPEO: MapeoColumnas = {
  codigo: "codigo",
  descripcion: "descripcion",
  unidad: "unidad",
  cantidad: "cantidad",
  precioUnitario: "precio",
};

const fila = (
  codigo: string,
  cantidad: unknown,
  precio: unknown,
  extra: Record<string, unknown> = {},
) => ({
  codigo,
  descripcion: `Partida ${codigo}`,
  unidad: "m2",
  cantidad,
  precio,
  ...extra,
});

describe("parseNumeroChileno", () => {
  it("lee el formato chileno: punto de miles, coma decimal", () => {
    expect(parseNumeroChileno("1.234,56")).toBe(1234.56);
    expect(parseNumeroChileno("12.345.678")).toBe(12345678);
    expect(parseNumeroChileno("850,5")).toBe(850.5);
  });

  it("lee el formato anglosajón sin romperse", () => {
    expect(parseNumeroChileno("1,234.56")).toBe(1234.56);
    expect(parseNumeroChileno("1234.56")).toBe(1234.56);
    expect(parseNumeroChileno("1,234,567")).toBe(1234567);
  });

  it("una sola coma es decimal, como escribe Excel en español", () => {
    // Regresión: "0,125 m3" se importaba como 125.
    expect(parseNumeroChileno("0,125")).toBe(0.125);
    expect(parseNumeroChileno("1,250")).toBe(1.25);
    expect(parseNumeroChileno("12,500")).toBe(12.5);
    expect(parseNumeroChileno("0.125")).toBe(0.125);
    expect(parseNumeroChileno("1.250")).toBe(1250);
  });

  it("ignora símbolos de moneda y espacios", () => {
    expect(parseNumeroChileno("$ 1.234")).toBe(1234);
    expect(parseNumeroChileno(" $45,90 ")).toBe(45.9);
  });

  it("NO convierte un precio de $50.000 en 50.000.000", () => {
    // Regresión: la regla ingenua de "3 dígitos detrás = miles" multiplicaba por
    // 1000 cualquier valor con tres decimales de relleno.
    expect(parseNumeroChileno("50000,000")).toBe(50000);
    expect(parseNumeroChileno("50000.000")).toBe(50000);
    expect(parseNumeroChileno("1500,000")).toBe(1500);
  });

  it("respeta el signo negativo", () => {
    expect(parseNumeroChileno("-1.234,56")).toBe(-1234.56);
  });

  it("devuelve null cuando NO hay número — para reportar el error, no guardar 0", () => {
    expect(parseNumeroChileno("")).toBeNull();
    expect(parseNumeroChileno("pendiente")).toBeNull();
    expect(parseNumeroChileno(null)).toBeNull();
    expect(parseNumeroChileno(undefined)).toBeNull();
    expect(parseNumeroChileno(NaN)).toBeNull();
  });
});

describe("planearImportacion", () => {
  const existentes: PartidaExistente[] = [
    {
      id: "doc_existente_A",
      codigo: "A-01",
      descripcion: "Cimiento viejo",
      unidad: "m3",
      cantidad: 10,
      precioUnitario: 50000,
      subtotal: 500000,
      avancePct: 63.5,
      costoIncurridoTotal: 315000,
      costoIncurridoMateriales: 200000,
      costoIncurridoManoObra: 115000,
      itemId: "item_A",
    },
  ];

  it("REPRODUCE EL BUG: al actualizar una partida NO debe tocar avance ni costos", () => {
    const plan = planearImportacion(
      [fila("A-01", 12, "60000")],
      MAPEO,
      existentes,
    );

    expect(plan.aActualizar).toHaveLength(1);
    expect(plan.aCrear).toHaveLength(0);

    const patch = camposActualizacionPartida(plan.aActualizar[0]);
    // El presupuesto cambió (metrado y precio), eso sí se escribe.
    expect(patch.cantidad).toBe(12);
    expect(patch.precioUnitario).toBe(60000);
    expect(patch.subtotal).toBe(720000);

    // Pero el avance físico y el dinero incurrido quedan como estaban.
    // Esto es exactamente lo que el importador anterior ponía en cero.
    expect(patch).not.toHaveProperty("avancePct");
    expect(patch).not.toHaveProperty("costoIncurridoTotal");
    expect(patch).not.toHaveProperty("costoIncurridoMateriales");
    expect(patch).not.toHaveProperty("costoIncurridoManoObra");
  });

  it("conserva el docId y el itemId: nada queda huérfano", () => {
    const plan = planearImportacion(
      [fila("A-01", 12, "60000")],
      MAPEO,
      existentes,
    );
    // El update se aplica sobre el doc existente, no sobre uno nuevo.
    expect(plan.aActualizar[0].existente.id).toBe("doc_existente_A");
    expect(camposActualizacionPartida(plan.aActualizar[0]).itemId).toBe(
      "item_A",
    );
  });

  it("no marca cambios cuando los números y la descripción son iguales", () => {
    const plan = planearImportacion(
      [{ ...fila("A-01", 10, "50000"), descripcion: "Cimiento viejo" }],
      MAPEO,
      existentes,
    );
    expect(plan.aActualizar).toHaveLength(0);
    expect(plan.sinCambios).toHaveLength(1);
  });

  it("tolera ruido de coma flotante y decimales de relleno", () => {
    const plan = planearImportacion(
      [
        {
          ...fila("A-01", "10,0000", "50000,000"),
          descripcion: "Cimiento viejo",
        },
      ],
      MAPEO,
      existentes,
    );
    expect(plan.aActualizar).toHaveLength(0);
    expect(plan.sinCambios).toHaveLength(1);
  });

  it("crea lo que es nuevo", () => {
    const plan = planearImportacion(
      [fila("B-02", 3, "1000")],
      MAPEO,
      existentes,
    );
    expect(plan.aCrear).toHaveLength(1);
    expect(plan.aCrear[0].subtotal).toBe(3000);
  });

  it("reporta como RETIRADA la partida que no viene en el archivo, sin borrarla por su cuenta", () => {
    const plan = planearImportacion(
      [fila("B-02", 3, "1000")],
      MAPEO,
      existentes,
    );
    expect(plan.aRetirar).toHaveLength(1);
    expect(plan.aRetirar[0].id).toBe("doc_existente_A");
  });

  it("un metrado ilegible es ERROR con número de fila, no un 0 silencioso", () => {
    const plan = planearImportacion(
      [fila("C-03", "45,5 m2", "1000")],
      MAPEO,
      [],
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores).toHaveLength(1);
    expect(plan.errores[0].campo).toBe("cantidad");
    expect(plan.errores[0].fila).toBe(2);
    expect(plan.errores[0].valorOriginal).toContain("m2");
  });

  it("un precio ilegible también es error, con su fila", () => {
    const plan = planearImportacion(
      [fila("C-03", "10", "a convenir")],
      MAPEO,
      [],
    );
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("precioUnitario");
  });

  it("rechaza negativos", () => {
    const plan = planearImportacion([fila("C-03", "-5", "1000")], MAPEO, []);
    expect(plan.aCrear).toHaveLength(0);
    expect(plan.errores[0].campo).toBe("cantidad");
  });

  it("avisa de códigos duplicados dentro del archivo", () => {
    const plan = planearImportacion(
      [fila("D-01", 1, "10"), fila("D-01", 2, "20")],
      MAPEO,
      [],
    );
    expect(plan.errores.some((e) => e.mensaje.includes("duplicado"))).toBe(
      true,
    );
  });

  it("ignora el código en mayúsculas/espacios al comparar", () => {
    const plan = planearImportacion(
      [{ ...fila("  a-01  ", 10, "50000"), descripcion: "Cimiento viejo" }],
      MAPEO,
      existentes,
    );
    expect(plan.aActualizar).toHaveLength(0);
    expect(plan.sinCambios).toHaveLength(1);
  });

  it("el resumen refleja lo que va a pasar", () => {
    const plan = planearImportacion(
      [
        { ...fila("A-01", 12, "60000"), descripcion: "Cimiento viejo" }, // actualiza
        fila("B-02", 3, "1000"), // crea
        fila("C-03", "45,5 m2", "1000"), // error de metrado
      ],
      MAPEO,
      existentes,
    );
    const resumen = resumirPlan(plan);
    expect(resumen).toContain("1 nuevas");
    expect(resumen).toContain("1 actualizadas");
    expect(resumen).toContain("1 filas con error");
  });
});

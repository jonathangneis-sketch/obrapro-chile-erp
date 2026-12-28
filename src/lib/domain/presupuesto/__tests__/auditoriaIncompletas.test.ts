import { describe, expect, it } from "vitest";
import { auditarPresupuesto } from "../auditoriaPresupuesto";
import type { PartidaPresupuesto } from "../tipos";

describe("auditarPresupuesto con partidas incompletas", () => {
  it("sin descripción, unidad ni código: informa lo que falta y no se cae", () => {
    const p = { id: "p1", cantidad: 10, precioUnitario: 100 } as unknown as PartidaPresupuesto;
    const r = auditarPresupuesto([p, { ...p, id: "p2", precioUnitario: 200 }]);
    expect(r.hallazgos.filter((h) => h.regla === "UNIDAD_VACIA")).toHaveLength(2);
    // Dos partidas sin descripción no son "la misma partida".
    expect(r.hallazgos.some((h) => h.regla === "MISMA_PARTIDA_PRECIOS_DISTINTOS")).toBe(false);
    expect(r.hallazgos.some((h) => h.regla === "CODIGO_DUPLICADO")).toBe(false);
  });
});

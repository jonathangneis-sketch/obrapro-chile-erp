import { expect, it } from "vitest";
import { terminadosSinLiquidar } from "../terminadosSinLiquidar";

it("avisa solo de quien terminó en el período y no tiene liquidación", () => {
  const trabajadores = [
    { id: "finiquitado", activo: false, fechaTerminoISO: "2026-11-12" },
    { id: "ya-liquidado", activo: false, fechaTerminoISO: "2026-11-20" },
    { id: "otro-mes", activo: false, fechaTerminoISO: "2026-10-31" },
    { id: "sin-fecha", activo: false },
    { id: "activo", activo: true, fechaTerminoISO: "2026-11-30" },
  ];
  expect(terminadosSinLiquidar(trabajadores, new Set(["ya-liquidado"]), "2026-11").map((t) => t.id)).toEqual([
    "finiquitado",
  ]);
});

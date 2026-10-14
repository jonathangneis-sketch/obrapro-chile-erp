import { describe, expect, it } from "vitest";
import { restriccionesParaAgenda } from "../restriccionesLookahead";
import type { ActividadEvaluada, Restriccion } from "@/lib/domain/asistentes/lookahead/tipos";

const r = (p: Partial<Restriccion>): Restriccion => ({
  id: "x", tipo: "material", fuente: "materiales", descripcion: "Hormigón sin OC", bloqueante: true,
  responsable: "Abastecimiento", fechaLiberacion: "2026-10-20", fechaVencida: null, enRiesgo: false, ...p,
}) as Restriccion;
const a = (nombre: string, restricciones: Restriccion[]) => ({ id: nombre, nombre, restricciones }) as unknown as ActividadEvaluada;

describe("restriccionesParaAgenda", () => {
  it("omite predecesoras y restricciones sin bloqueo ni riesgo", () => {
    const res = restriccionesParaAgenda({
      actividades: [a("Losa", [r({ id: "1", tipo: "predecesora" }), r({ id: "2", bloqueante: false, enRiesgo: false }), r({ id: "3" })])],
    });
    expect(res.map((x) => x.id)).toEqual(["3"]);
    expect(res[0]).toMatchObject({ origen: "lookahead", descripcion: "Losa: Hormigón sin OC", responsable: "Abastecimiento" });
  });

  it("pone primero las que están en riesgo y no repite ids", () => {
    const res = restriccionesParaAgenda({
      actividades: [
        a("A", [r({ id: "1", fechaLiberacion: "2026-10-18" }), r({ id: "2", enRiesgo: true, fechaLiberacion: null })]),
        a("B", [r({ id: "2", enRiesgo: true })]),
      ],
    });
    expect(res.map((x) => x.id)).toEqual(["2", "1"]);
  });

  it("sin actividades devuelve vacío", () => {
    expect(restriccionesParaAgenda({ actividades: [] })).toEqual([]);
  });
});

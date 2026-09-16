import { describe, it, expect } from "vitest";
import {
  hashTextoBases,
  validarAnalisisBasesIA,
} from "../licitacionBasesAiService";

describe("hashTextoBases", () => {
  it("es determinístico para el mismo texto", () => {
    const texto = "Bases administrativas de la licitación X.";
    expect(hashTextoBases(texto)).toBe(hashTextoBases(texto));
  });

  it("cambia si el texto cambia (detecta reanálisis necesario)", () => {
    expect(hashTextoBases("texto A")).not.toBe(hashTextoBases("texto B"));
  });
});

describe("validarAnalisisBasesIA", () => {
  it("acepta una respuesta bien formada de la IA", () => {
    const resultado = validarAnalisisBasesIA({
      resumenIA: "Resumen de prueba.",
      redFlags: ["Plazo corto"],
      habilitantes: [{ item: "F30-1", cumple: true }],
      criteriosEvaluacion: [
        { nombre: "Precio", ponderacion: 60, formula: "precio_minimo" },
      ],
    });
    expect(resultado.resumenIA).toBe("Resumen de prueba.");
    expect(resultado.redFlags).toEqual(["Plazo corto"]);
    expect(resultado.habilitantes).toEqual([{ item: "F30-1", cumple: true, nota: undefined }]);
    expect(resultado.criteriosEvaluacion[0].ponderacion).toBe(60);
  });

  it("rechaza una respuesta sin resumenIA — nunca persistir un análisis vacío", () => {
    expect(() =>
      validarAnalisisBasesIA({ redFlags: [], habilitantes: [], criteriosEvaluacion: [] }),
    ).toThrow();
  });

  it("rechaza algo que no es un objeto", () => {
    expect(() => validarAnalisisBasesIA(null)).toThrow();
    expect(() => validarAnalisisBasesIA("texto suelto")).toThrow();
  });

  it("filtra habilitantes malformados en vez de reventar todo el análisis", () => {
    const resultado = validarAnalisisBasesIA({
      resumenIA: "ok",
      redFlags: [],
      habilitantes: [
        { item: "Válido", cumple: false },
        { cumple: true }, // sin item — se descarta
        "no es un objeto", // se descarta
      ],
      criteriosEvaluacion: [],
    });
    expect(resultado.habilitantes).toHaveLength(1);
    expect(resultado.habilitantes[0].item).toBe("Válido");
  });

  it("usa cumple=null cuando la IA no puede determinarlo", () => {
    const resultado = validarAnalisisBasesIA({
      resumenIA: "ok",
      redFlags: [],
      habilitantes: [{ item: "Algo incierto", cumple: null }],
      criteriosEvaluacion: [],
    });
    expect(resultado.habilitantes[0].cumple).toBeNull();
  });

  it("acota la ponderación de criterios a [0, 100]", () => {
    const resultado = validarAnalisisBasesIA({
      resumenIA: "ok",
      redFlags: [],
      habilitantes: [],
      criteriosEvaluacion: [
        { nombre: "Fuera de rango alto", ponderacion: 250, formula: "manual" },
        { nombre: "Fuera de rango bajo", ponderacion: -10, formula: "manual" },
      ],
    });
    expect(resultado.criteriosEvaluacion[0].ponderacion).toBe(100);
    expect(resultado.criteriosEvaluacion[1].ponderacion).toBe(0);
  });

  it("degrada una fórmula desconocida a 'manual' en vez de fallar", () => {
    const resultado = validarAnalisisBasesIA({
      resumenIA: "ok",
      redFlags: [],
      habilitantes: [],
      criteriosEvaluacion: [
        { nombre: "Raro", ponderacion: 10, formula: "algo_inventado" },
      ],
    });
    expect(resultado.criteriosEvaluacion[0].formula).toBe("manual");
  });

  it("tolera arreglos ausentes devolviendo listas vacías", () => {
    const resultado = validarAnalisisBasesIA({ resumenIA: "solo resumen" });
    expect(resultado.redFlags).toEqual([]);
    expect(resultado.habilitantes).toEqual([]);
    expect(resultado.criteriosEvaluacion).toEqual([]);
  });
});

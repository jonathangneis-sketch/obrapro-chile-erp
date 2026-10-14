import { describe, expect, it } from "vitest";
import { esquemaGeminiDesdeZod } from "@/lib/ai/asistentes/gemini";
import {
  ComparacionModeloSchema,
  RespuestaModeloSchema,
  estadoAfirmacion,
  verificarComparacion,
  verificarRespuesta,
  type DocumentosVistos,
} from "../respuesta";
import type { AlcanceConsulta } from "../tipos";

const ALCANCE: AlcanceConsulta = { consultados: [], excluidos: [] };

const VISTOS: DocumentosVistos = new Map([
  [
    "doc_et",
    {
      documento: "ET Obra Gruesa",
      paginas: [
        { pagina: 1, texto: "El hormigón de fundaciones será de grado H25 con un máximo de 90 mm de asentamiento de cono." },
        { pagina: 2, texto: "No se permitirá la colocación de hormigón con temperatura ambiente inferior a 5 grados Celsius." },
      ],
    },
  ],
  [
    "doc_plano",
    {
      documento: "Plano E-01",
      paginas: [{ pagina: 1, texto: "Zapatas aisladas de hormigón grado H30 con enfierradura según cuadro de armaduras." }],
    },
  ],
]);

const cita = (documentoId: string, pagina: number, texto: string, documento = "inventado") => ({
  documentoId,
  documento,
  pagina,
  cita: texto,
});

describe("verificarRespuesta", () => {
  it("verifica citas reales, marca las inventadas y fija el nombre REAL del documento", () => {
    const r = verificarRespuesta(
      {
        afirmaciones: [
          {
            texto: "El hormigón de fundaciones es H25.",
            citas: [cita("doc_et", 1, "hormigón de fundaciones será de grado H25", "Nombre falso")],
          },
          {
            texto: "La fundación es H35.",
            citas: [cita("doc_et", 1, "el hormigón de fundaciones será de grado H35")],
          },
        ],
        noEncontrado: ["No encontré el espesor del radier."],
        seguimientoSugerido: "Consultar al proyectista por el espesor del radier.",
      },
      VISTOS,
      ALCANCE,
      "espesor radier",
    );
    expect(r.afirmaciones[0].estado).toBe("verificada");
    expect(r.afirmaciones[0].citas[0]).toMatchObject({ verificada: true, documento: "ET Obra Gruesa" });
    expect(r.afirmaciones[0].citas[0].extracto).toContain("grado H25");
    // cifra cambiada (H25 → H35): el verificador no la tolera
    expect(r.afirmaciones[1].estado).toBe("no_verificada");
    expect(r.afirmaciones[1].citas[0].verificada).toBe(false);
    expect(r.resumen).toEqual({ totalCitas: 2, verificadas: 1, noVerificadas: 1 });
    expect(r.noEncontrado).toEqual(["No encontré el espesor del radier."]);
    expect(r.seguimientoSugerido).toContain("proyectista");
  });

  it("una cita a un documento que el modelo no vio es no verificada", () => {
    const r = verificarRespuesta(
      { afirmaciones: [{ texto: "x", citas: [cita("doc_fantasma", 1, "hormigón de fundaciones será de grado H25")] }], noEncontrado: [], seguimientoSugerido: null },
      VISTOS,
      ALCANCE,
      "q",
    );
    expect(r.afirmaciones[0].citas[0]).toMatchObject({ verificada: false, motivo: "documento_inexistente" });
  });

  it("una cita real pero en OTRA página no se da por buena", () => {
    const r = verificarRespuesta(
      { afirmaciones: [{ texto: "x", citas: [cita("doc_et", 2, "hormigón de fundaciones será de grado H25")] }], noEncontrado: [], seguimientoSugerido: null },
      VISTOS,
      ALCANCE,
      "q",
    );
    expect(r.afirmaciones[0].citas[0]).toMatchObject({ verificada: false, motivo: "otra_pagina", paginaEncontrada: 1 });
  });

  it("una negación omitida o una cita trivial no se verifican", () => {
    const r = verificarRespuesta(
      {
        afirmaciones: [
          { texto: "Se permite hormigonar con frío.", citas: [cita("doc_et", 2, "se permitirá la colocación de hormigón con temperatura")] },
          { texto: "corta", citas: [cita("doc_et", 1, "hormigón de fundaciones")] },
        ],
        noEncontrado: [],
        seguimientoSugerido: null,
      },
      VISTOS,
      ALCANCE,
      "q",
    );
    expect(r.afirmaciones.map((a) => a.estado)).toEqual(["no_verificada", "no_verificada"]);
  });

  it("afirmación con una cita buena y una mala queda «parcial»", () => {
    const r = verificarRespuesta(
      {
        afirmaciones: [
          {
            texto: "H25 en la ET y H30 en el plano.",
            citas: [cita("doc_et", 1, "hormigón de fundaciones será de grado H25"), cita("doc_plano", 1, "zapatas aisladas de hormigón grado H99")],
          },
        ],
        noEncontrado: [],
        seguimientoSugerido: null,
      },
      VISTOS,
      ALCANCE,
      "q",
    );
    expect(r.afirmaciones[0].estado).toBe("parcial");
  });

  it("sin afirmaciones ni «no encontrado», declara que no se halló (no muestra una respuesta vacía)", () => {
    const r = verificarRespuesta({ afirmaciones: [], noEncontrado: [], seguimientoSugerido: "  " }, VISTOS, ALCANCE, "¿cuántos ascensores?");
    expect(r.noEncontrado[0]).toContain("No encontré esto en el expediente");
    expect(r.noEncontrado[0]).toContain("ascensores");
    expect(r.seguimientoSugerido).toBeNull();
    expect(r.resumen.totalCitas).toBe(0);
  });

  it("limpia duplicados de «no encontrado» y recorta citas larguísimas", () => {
    const r = verificarRespuesta(
      { afirmaciones: [{ texto: "x", citas: [cita("doc_et", 1, "palabra ".repeat(200))] }], noEncontrado: ["Falta X", " falta x ", ""], seguimientoSugerido: null },
      VISTOS,
      ALCANCE,
      "q",
    );
    expect(r.noEncontrado).toEqual(["Falta X"]);
    expect(r.afirmaciones[0].citas[0].cita.length).toBeLessThanOrEqual(601);
  });

  it("conserva el alcance recibido", () => {
    const alcance: AlcanceConsulta = {
      consultados: [{ id: "doc_et", titulo: "ET", version: "1", paginasUsadas: [1] }],
      excluidos: [{ id: "doc_x", titulo: "Escaneado", version: "1", motivo: "sin_texto" }],
    };
    expect(verificarRespuesta({ afirmaciones: [], noEncontrado: ["a"], seguimientoSugerido: null }, VISTOS, alcance, "q").alcance).toEqual(alcance);
  });
});

describe("verificarComparacion", () => {
  const contradiccion = (ladoB: ReturnType<typeof cita>, severidad: "alta" | "media" | "baja" = "alta") => ({
    tema: "Grado del hormigón de fundaciones",
    ladoA: cita("doc_et", 1, "hormigón de fundaciones será de grado H25"),
    ladoB,
    explicacion: "La ET pide H25 y el plano H30.",
    severidad,
  });

  it("verifica ambos lados; solo es «verificada» si los dos lo son", () => {
    const r = verificarComparacion(
      {
        contradicciones: [
          contradiccion(cita("doc_plano", 1, "zapatas aisladas de hormigón grado H30")),
          contradiccion(cita("doc_plano", 1, "zapatas aisladas de hormigón grado H45"), "baja"),
        ],
        noEncontrado: [],
        seguimientoSugerido: null,
      },
      VISTOS,
      ALCANCE,
    );
    expect(r.contradicciones[0]).toMatchObject({ verificada: true, mismoDocumento: false, severidad: "alta" });
    expect(r.contradicciones[1].verificada).toBe(false);
    expect(r.resumen).toEqual({ totalCitas: 4, verificadas: 3, noVerificadas: 1 });
  });

  it("ordena por severidad y marca lados del mismo documento", () => {
    const r = verificarComparacion(
      {
        contradicciones: [
          contradiccion(cita("doc_plano", 1, "zapatas aisladas de hormigón grado H30"), "baja"),
          { ...contradiccion(cita("doc_et", 2, "no se permitirá la colocación de hormigón con temperatura")), severidad: "alta" },
          contradiccion(cita("doc_plano", 1, "zapatas aisladas de hormigón grado H30"), "media"),
        ],
        noEncontrado: ["Los planos no tratan el curado."],
        seguimientoSugerido: "Aclarar con el calculista.",
      },
      VISTOS,
      ALCANCE,
    );
    expect(r.contradicciones.map((c) => c.severidad)).toEqual(["alta", "media", "baja"]);
    expect(r.contradicciones[0].mismoDocumento).toBe(true);
    expect(r.noEncontrado).toEqual(["Los planos no tratan el curado."]);
  });

  it("sin contradicciones es una respuesta válida", () => {
    const r = verificarComparacion({ contradicciones: [], noEncontrado: [], seguimientoSugerido: null }, VISTOS, ALCANCE);
    expect(r.contradicciones).toEqual([]);
    expect(r.resumen.totalCitas).toBe(0);
  });
});

describe("estadoAfirmacion", () => {
  it("cubre los tres estados y el caso sin citas", () => {
    expect(estadoAfirmacion([{ verificada: true }, { verificada: true }])).toBe("verificada");
    expect(estadoAfirmacion([{ verificada: true }, { verificada: false }])).toBe("parcial");
    expect(estadoAfirmacion([{ verificada: false }])).toBe("no_verificada");
    expect(estadoAfirmacion([])).toBe("no_verificada");
  });
});

describe("esquemas del modelo", () => {
  it("exigen al menos una cita por afirmación", () => {
    const sinCita = { afirmaciones: [{ texto: "x", citas: [] }], noEncontrado: [], seguimientoSugerido: null };
    expect(RespuestaModeloSchema.safeParse(sinCita).success).toBe(false);
  });
  it("exigen seguimientoSugerido (nullable) y ambos lados de la contradicción", () => {
    expect(RespuestaModeloSchema.safeParse({ afirmaciones: [], noEncontrado: [] }).success).toBe(false);
    const incompleta = {
      contradicciones: [{ tema: "t", ladoA: cita("a", 1, "una dos tres cuatro"), explicacion: "e", severidad: "alta" }],
      noEncontrado: [],
      seguimientoSugerido: null,
    };
    expect(ComparacionModeloSchema.safeParse(incompleta).success).toBe(false);
  });
  it("rechaza severidades fuera del vocabulario", () => {
    const mala = {
      contradicciones: [
        { tema: "t", ladoA: cita("a", 1, "uno dos tres cuatro"), ladoB: cita("b", 1, "uno dos tres cuatro"), explicacion: "e", severidad: "crítica" },
      ],
      noEncontrado: [],
      seguimientoSugerido: null,
    };
    expect(ComparacionModeloSchema.safeParse(mala).success).toBe(false);
  });
  it("se convierten a responseSchema de Gemini sin lanzar", () => {
    const r = esquemaGeminiDesdeZod(RespuestaModeloSchema) as unknown as { properties: Record<string, { nullable?: boolean }> };
    expect(Object.keys(r.properties)).toEqual(["afirmaciones", "noEncontrado", "seguimientoSugerido"]);
    expect(r.properties.seguimientoSugerido.nullable).toBe(true);
    const c = esquemaGeminiDesdeZod(ComparacionModeloSchema) as unknown as { properties: Record<string, unknown> };
    expect(Object.keys(c.properties)).toContain("contradicciones");
  });
});

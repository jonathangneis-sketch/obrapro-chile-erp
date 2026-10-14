import { describe, expect, it } from "vitest";
import {
  CitaSchema,
  contarPalabras,
  crearVerificador,
  normalizarTexto,
  resumirVerificacion,
  toleranciaPalabras,
  verificarCita,
  verificarCitas,
  type Cita,
} from "../citas";
import type { PaginaTexto } from "../tipos";

const PAGINAS: PaginaTexto[] = [
  {
    pagina: 1,
    texto:
      "BASES ADMINISTRATIVAS\nLicitación pública N° 1234-56-LP26\nObra: Construcción de Sede Social.",
  },
  {
    pagina: 2,
    texto:
      "ARTÍCULO 8. PLAZO DE EJECUCIÓN\nEl plazo máximo de ejecución de las obras será de 120 días corridos,\n" +
      "contados desde la fecha del acta de entrega de terreno. La cons-\ntrucción no podrá iniciarse sin la aprobación previa del ITO.",
  },
  {
    pagina: 3,
    texto:
      "ARTÍCULO 9. MULTAS\nPor cada día de atraso en el plazo de entrega se aplicará una multa diaria de 5 UF.\n" +
      "El contratista no podrá subcontratar más del 30% del monto del contrato sin autorización escrita.",
  },
  {
    pagina: 4,
    texto:
      "ARTÍCULO 10. GARANTÍAS\nLa garantía de fiel cumplimiento del contrato será equivalente al 5% del monto total\n" +
      "y deberá mantenerse vigente hasta 60 días hábiles después de la recepción provisoria.\nSe exige un espesor de 3,5 cm en la losa.",
  },
  { pagina: 5, texto: "El contratista deberá entregar el informe mensual de avance con fotografías." },
];

const cita = (pagina: number, texto: string, documentoId = "d1"): Cita => ({
  documentoId,
  documento: "Bases.pdf",
  pagina,
  cita: texto,
});

describe("normalizarTexto", () => {
  it("baja a minúsculas, quita tildes y colapsa espacios y puntuación", () => {
    expect(normalizarTexto("  El  PLAZO,\n\tde EJECUCIÓN: 120 días. ")).toBe(
      "el plazo de ejecucion 120 dias",
    );
  });
  it("une las palabras cortadas con guion al final de línea", () => {
    expect(normalizarTexto("La cons-\ntrucción y la cons-\r\n  trucción")).toBe(
      "la construccion y la construccion",
    );
  });
  it("conserva la ñ (año ≠ ano) y quita la diéresis (pingüino)", () => {
    expect(normalizarTexto("AÑO pingüino")).toBe("año pinguino");
    expect(normalizarTexto("año")).not.toBe(normalizarTexto("ano"));
  });
  it("no une guiones normales dentro de una línea ni con espacio previo", () => {
    expect(normalizarTexto("socio-económico")).toBe("socio economico");
    expect(normalizarTexto("Artículo 5 -\nPlazos")).toBe("articulo 5 plazos");
  });
  it("maneja ligaduras y guion blando de PDF", () => {
    expect(normalizarTexto("o\uFB01cina con\u00ADstrucción")).toBe("oficina construccion");
  });
  it("vacío y solo símbolos → cadena vacía", () => {
    expect(normalizarTexto("")).toBe("");
    expect(normalizarTexto(" ... --- ")).toBe("");
  });
});

describe("toleranciaPalabras / contarPalabras", () => {
  it("0 bajo 8 palabras, 1 entre 8 y 14, 2 desde 15", () => {
    expect([3, 4, 7, 8, 14, 15, 40].map(toleranciaPalabras)).toEqual([0, 0, 0, 1, 1, 2, 2]);
  });
  it("cuenta palabras con la misma definición del verificador", () => {
    expect(contarPalabras("cons-\ntrucción de la obra")).toBe(4);
  });
});

describe("verificarCita — citas legítimas", () => {
  it("cita literal: verificada, exacta, con extracto real", () => {
    const r = verificarCita(
      cita(3, "multa diaria de 5 UF"),
      PAGINAS,
    );
    expect(r.verificada).toBe(true);
    expect(r.coincidencia).toBe("exacta");
    expect(r.diferencias).toBe(0);
    expect(r.extracto).toBe("multa diaria de 5 UF");
  });

  it("ignora mayúsculas, tildes, espacios múltiples y puntuación", () => {
    const r = verificarCita(
      cita(2, "EL   PLAZO máximo de EJECUCION de las obras, será de 120 dias corridos"),
      PAGINAS,
    );
    expect(r).toMatchObject({ verificada: true, coincidencia: "exacta" });
  });

  it("cita con salto de línea en el original (texto de PDF)", () => {
    const r = verificarCita(
      cita(2, "será de 120 días corridos, contados desde la fecha del acta de entrega de terreno"),
      PAGINAS,
    );
    expect(r.verificada).toBe(true);
    expect(r.extracto).toContain("contados desde la fecha");
  });

  it("palabra cortada con guion y salto de línea: ‘construcción’ une las dos mitades", () => {
    const r = verificarCita(cita(2, "La construcción no podrá iniciarse sin la aprobación previa"), PAGINAS);
    expect(r.verificada).toBe(true);
    expect(r.extracto).toBe("La construcción no podrá iniciarse sin la aprobación previa");
  });

  it("también acepta que la cita traiga el guion de corte copiado del PDF", () => {
    const r = verificarCita(cita(2, "La cons-\ntrucción no podrá iniciarse sin la aprobación"), PAGINAS);
    expect(r.verificada).toBe(true);
  });

  it("una cita larga con 1 palabra distinta se acepta como aproximada", () => {
    // Original: "El plazo máximo de ejecución de las obras será de 120 días corridos"
    const r = verificarCita(
      cita(2, "El plazo máximo de ejecución de las obras será de 120 días calendario"),
      PAGINAS,
    );
    expect(r.verificada).toBe(true);
    expect(r.coincidencia).toBe("aproximada");
    expect(r.diferencias).toBe(1);
  });

  it("una cita de ≥15 palabras tolera 2 palabras de diferencia", () => {
    const r = verificarCita(
      cita(
        2,
        "El plazo máximo de ejecución de las obras será de 120 días calendario, contados desde la fecha del acta de entrega del terreno",
      ),
      PAGINAS,
    );
    expect(r.verificada).toBe(true);
    expect(r.diferencias).toBeLessThanOrEqual(2);
  });

  it("palabra de más o de menos en una cita larga cuenta como 1 diferencia", () => {
    const sobra = verificarCita(
      cita(2, "El plazo máximo total de ejecución de las obras será de 120 días corridos"),
      PAGINAS,
    );
    const falta = verificarCita(
      cita(2, "El plazo máximo de ejecución de obras será de 120 días corridos"),
      PAGINAS,
    );
    expect(sobra).toMatchObject({ verificada: true, diferencias: 1 });
    expect(falta).toMatchObject({ verificada: true, diferencias: 1 });
  });

  it("cita con elipsis: cada fragmento debe aparecer en la página", () => {
    const r = verificarCita(
      cita(3, "Por cada día de atraso ... se aplicará una multa diaria de 5 UF"),
      PAGINAS,
    );
    expect(r.verificada).toBe(true);
    expect(r.extracto).toContain(" … ");
    expect(verificarCita(cita(3, "[...] se aplicará una multa diaria de 5 UF"), PAGINAS).verificada).toBe(true);
  });

  it("una cita exacta que cruza el salto de página p → p+1 se verifica en p", () => {
    const cruzan: PaginaTexto[] = [
      { pagina: 1, texto: "…el contratista deberá presentar la garantía de fiel" },
      { pagina: 2, texto: "cumplimiento dentro de diez días hábiles contados desde la firma." },
    ];
    const r = verificarCita(
      cita(1, "presentar la garantía de fiel cumplimiento dentro de diez días hábiles"),
      cruzan,
    );
    expect(r.verificada).toBe(true);
    expect(r.extracto).toContain("pág. 2");
    // pero no si se dice que está en la 2 (empieza en la 1)
    const r2 = verificarCita(
      cita(2, "presentar la garantía de fiel cumplimiento dentro de diez días hábiles"),
      cruzan,
    );
    expect(r2.verificada).toBe(false);
  });

  it("sufijo/prefijo en límite de palabra: no acepta fragmentos que empiezan a media palabra", () => {
    const r = verificarCita(cita(5, "ontratista deberá entregar el informe mensual"), PAGINAS);
    expect(r.verificada).toBe(false);
  });
});

describe("verificarCita — adversarial: rechazos", () => {
  it("cita INVENTADA (no aparece en ninguna página)", () => {
    const r = verificarCita(
      cita(3, "el contratista podrá subcontratar libremente cualquier partida de la obra"),
      PAGINAS,
    );
    expect(r).toMatchObject({ verificada: false, motivo: "no_aparece" });
    expect(r.extracto).toBeUndefined();
  });

  it("cita REAL pero atribuida a OTRA PÁGINA: no verificada y se informa dónde está", () => {
    const r = verificarCita(cita(3, "garantía de fiel cumplimiento del contrato será equivalente al 5% del monto total"), PAGINAS);
    expect(r.verificada).toBe(false);
    expect(r.motivo).toBe("otra_pagina");
    expect(r.paginaEncontrada).toBe(4);
  });

  it("cita PARAFRASEADA (mismo sentido, otras palabras)", () => {
    const r = verificarCita(
      cita(2, "Las obras deben quedar terminadas dentro de ciento veinte días desde la entrega del terreno"),
      PAGINAS,
    );
    expect(r).toMatchObject({ verificada: false, motivo: "no_aparece" });
  });

  it("cita parafraseada con orden de palabras alterado", () => {
    const r = verificarCita(cita(3, "multa de 5 UF diaria por cada día de atraso aplicará se"), PAGINAS);
    expect(r.verificada).toBe(false);
  });

  it("citas triviales (< 4 palabras) se rechazan aunque aparezcan", () => {
    for (const t of ["el plazo", "multa diaria", "5 UF", "garantía de fiel"]) {
      expect(verificarCita(cita(3, t), PAGINAS)).toMatchObject({
        verificada: false,
        motivo: "trivial",
      });
    }
    // 4 palabras exactas sí son verificables
    expect(verificarCita(cita(3, "multa diaria de 5"), PAGINAS).verificada).toBe(true);
  });

  it("cita vacía o solo símbolos", () => {
    expect(verificarCita(cita(3, ""), PAGINAS)).toMatchObject({ verificada: false, motivo: "vacia" });
    expect(verificarCita(cita(3, "  ... — "), PAGINAS)).toMatchObject({ verificada: false, motivo: "vacia" });
  });

  it("elipsis que esconde fragmentos triviales no es verificable", () => {
    const r = verificarCita(cita(3, "el contratista ... 30% del monto del contrato"), PAGINAS);
    expect(r).toMatchObject({ verificada: false, motivo: "trivial" });
  });

  it("página inexistente o no entera", () => {
    expect(verificarCita(cita(99, "multa diaria de 5 UF"), PAGINAS)).toMatchObject({
      verificada: false,
      motivo: "pagina_inexistente",
    });
    expect(verificarCita(cita(2.5, "multa diaria de 5 UF"), PAGINAS).motivo).toBe("pagina_inexistente");
    expect(verificarCita(cita(Number.NaN, "multa diaria de 5 UF"), PAGINAS).motivo).toBe("pagina_inexistente");
  });

  it("una cifra cambiada NO se tolera, ni en citas largas (60 ≠ 30)", () => {
    const r = verificarCita(
      cita(3, "El contratista no podrá subcontratar más del 60% del monto del contrato sin autorización escrita"),
      PAGINAS,
    );
    expect(r.verificada).toBe(false);
  });

  it("una cifra eliminada o agregada tampoco", () => {
    expect(
      verificarCita(cita(3, "El contratista no podrá subcontratar más del monto del contrato sin autorización escrita"), PAGINAS)
        .verificada,
    ).toBe(false);
    expect(
      verificarCita(cita(3, "Por cada día de atraso en el plazo de entrega se aplicará una multa diaria de 5 UF más 2"), PAGINAS)
        .verificada,
    ).toBe(false);
  });

  it("‘3,5’ no equivale a ‘35’ (separador decimal)", () => {
    expect(verificarCita(cita(4, "Se exige un espesor de 3,5 cm en la losa"), PAGINAS).verificada).toBe(true);
    expect(verificarCita(cita(4, "Se exige un espesor de 35 cm en la losa"), PAGINAS).verificada).toBe(false);
    expect(verificarCita(cita(4, "Se exige un espesor de 3.5 cm en la losa"), PAGINAS).verificada).toBe(true);
  });

  it("quitar una negación del medio de una cita larga no se tolera", () => {
    const r = verificarCita(
      cita(2, "La construcción podrá iniciarse sin la aprobación previa del ITO"),
      PAGINAS,
    );
    // "no podrá" → "podrá": se borra la negación crítica
    expect(r.verificada).toBe(false);
  });

  it("recortar la negación del inicio también se rechaza", () => {
    const r = verificarCita(cita(3, "podrá subcontratar más del 30% del monto del contrato"), PAGINAS);
    expect(r).toMatchObject({ verificada: false, motivo: "negacion_omitida" });
    expect(r.extracto).toContain("30%");
  });

  it("la cita que SÍ incluye la negación se verifica", () => {
    expect(
      verificarCita(cita(3, "no podrá subcontratar más del 30% del monto del contrato"), PAGINAS).verificada,
    ).toBe(true);
  });

  it("documento inexistente en verificarCitas", () => {
    const [r] = verificarCitas([cita(3, "multa diaria de 5 UF", "otro")], { d1: PAGINAS });
    expect(r).toMatchObject({ verificada: false, motivo: "documento_inexistente" });
  });

  it("la cita de un documento no se valida contra las páginas de OTRO documento", () => {
    const otro: PaginaTexto[] = [{ pagina: 3, texto: "Texto totalmente distinto sin relación alguna con multas." }];
    const items = [cita(3, "multa diaria de 5 UF", "d1"), cita(3, "multa diaria de 5 UF", "d2")];
    const [a, b] = verificarCitas(items, new Map([["d1", PAGINAS], ["d2", otro]]));
    expect(a.verificada).toBe(true);
    expect(b.verificada).toBe(false);
  });

  it("un ‘documentoId’ como __proto__ no rompe ni verifica", () => {
    const [r] = verificarCitas([cita(3, "multa diaria de 5 UF", "__proto__")], { d1: PAGINAS });
    expect(r.verificada).toBe(false);
    expect(r.motivo).toBe("documento_inexistente");
  });
});

describe("verificarCitas / resumirVerificacion", () => {
  it("conserva los campos extra de cada item y no muta la entrada", () => {
    const entrada = [{ ...cita(3, "multa diaria de 5 UF"), severidad: "alta", id: 7 }];
    const salida = verificarCitas(entrada, { d1: PAGINAS });
    expect(salida[0]).toMatchObject({ severidad: "alta", id: 7, verificada: true });
    expect("verificada" in entrada[0]).toBe(false);
  });

  it("resume conteos", () => {
    const res = verificarCitas(
      [cita(3, "multa diaria de 5 UF"), cita(3, "esto no existe en el documento jamas"), cita(2, "x")],
      { d1: PAGINAS },
    );
    expect(resumirVerificacion(res)).toEqual({
      total: 3,
      verificadas: 1,
      noVerificadas: 2,
      todasVerificadas: false,
    });
    expect(resumirVerificacion([]).todasVerificadas).toBe(false);
  });

  it("crearVerificador reutiliza páginas ya tokenizadas (mismos resultados)", () => {
    const v = crearVerificador({ d1: PAGINAS });
    const a = v.verificar(cita(3, "multa diaria de 5 UF"));
    const b = v.verificar(cita(3, "multa diaria de 5 UF"));
    expect(a).toEqual(b);
  });
});

describe("CitaSchema", () => {
  it("valida la forma {documentoId, documento, pagina, cita} y rechaza páginas inválidas", () => {
    expect(CitaSchema.safeParse(cita(3, "multa diaria de 5 UF")).success).toBe(true);
    expect(CitaSchema.safeParse({ ...cita(3, "x"), pagina: 0 }).success).toBe(false);
    expect(CitaSchema.safeParse({ ...cita(3, "x"), pagina: 1.5 }).success).toBe(false);
    expect(CitaSchema.safeParse({ documentoId: "d1", pagina: 1, cita: "x" }).success).toBe(false);
  });
});

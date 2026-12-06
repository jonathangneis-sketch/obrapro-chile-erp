import { SchemaType } from "@google/generative-ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// El SDK real se reemplaza SIEMPRE: ningún test llama a Gemini.
const sdk = vi.hoisted(() => ({
  constructor: vi.fn(),
  getGenerativeModel: vi.fn(),
  generateContent: vi.fn(),
}));
vi.mock("@google/generative-ai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@google/generative-ai")>()),
  GoogleGenerativeAI: class {
    constructor(apiKey: string) {
      sdk.constructor(apiKey);
    }
    getGenerativeModel(cfg: unknown) {
      sdk.getGenerativeModel(cfg);
      return { generateContent: sdk.generateContent };
    }
  },
}));
import { z } from "zod";
import {
  debeProbarOtroModelo,
  esquemaGeminiDesdeZod,
  generarJSON,
  MODELO_POR_DEFECTO,
  MODELOS_FALLBACK,
  modeloActual,
  modelosCandidatos,
  normalizarEsquemaGemini,
  setClienteParaTests,
  type ClienteLLM,
  type SolicitudLLM,
} from "../gemini";
import { ErrorAsistente } from "../tipos";

const zodSchema = z.object({
  resumen: z.string().min(5),
  riesgos: z.array(z.object({ clausula: z.string(), severidad: z.enum(["alta", "media", "baja"]) })),
  noEncontrado: z.array(z.string()),
});
const esquemaGemini = {
  type: SchemaType.OBJECT,
  properties: {
    resumen: { type: SchemaType.STRING },
    riesgos: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: { clausula: { type: SchemaType.STRING }, severidad: { type: SchemaType.STRING } },
      },
    },
    noEncontrado: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
  },
} as never;

const VALIDO = JSON.stringify({
  resumen: "Resumen válido del contrato",
  riesgos: [{ clausula: "Art. 8", severidad: "alta" }],
  noEncontrado: [],
});

function cliente(respuestas: Array<string | Error | (() => Promise<string>)>) {
  const llamadas: SolicitudLLM[] = [];
  let i = 0;
  const c: ClienteLLM = {
    async generar(s) {
      llamadas.push(s);
      const r = respuestas[Math.min(i++, respuestas.length - 1)];
      if (r instanceof Error) throw r;
      const texto = typeof r === "function" ? await r() : r;
      return { texto, tokensEntrada: 10, tokensSalida: 5 };
    },
  };
  return { c, llamadas };
}

const base = {
  sistema: "SISTEMA",
  usuario: "USUARIO",
  esquemaGemini,
  zodSchema,
  retry: { retries: 2, baseDelayMs: 1, maxDelayMs: 2 },
};

beforeEach(() => {
  delete process.env.GEMINI_MODEL;
});
afterEach(() => {
  setClienteParaTests(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("generarJSON — camino feliz", () => {
  it("devuelve datos tipados, modelo, intentos y tokens, sin llamadas reales", async () => {
    const { c, llamadas } = cliente([VALIDO]);
    setClienteParaTests(c);
    const r = await generarJSON(base);
    expect(r.datos.riesgos[0].severidad).toBe("alta");
    expect(r).toMatchObject({ intentos: 1, modelo: MODELO_POR_DEFECTO, tokensEntrada: 10, tokensSalida: 5 });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]).toMatchObject({ sistema: "SISTEMA", usuario: "USUARIO", timeoutMs: 60_000 });
    expect(llamadas[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("acepta JSON dentro de un bloque ```json", async () => {
    setClienteParaTests(cliente(["```json\n" + VALIDO + "\n```"]).c);
    expect((await generarJSON(base)).datos.resumen).toMatch(/Resumen/);
  });

  it("el modelo viene de GEMINI_MODEL si existe; si no, el default del repo", async () => {
    expect(modeloActual()).toBe("gemini-3.8-flash");
    process.env.GEMINI_MODEL = "  gemini-test-x ";
    expect(modeloActual()).toBe("gemini-test-x");
    const { c, llamadas } = cliente([VALIDO]);
    setClienteParaTests(c);
    expect((await generarJSON(base)).modelo).toBe("gemini-test-x");
    expect(llamadas[0].modelo).toBe("gemini-test-x");
    await generarJSON({ ...base, modelo: "otro" });
    expect(llamadas[1].modelo).toBe("otro");
  });

  it("la temperatura se acota a ≤ 0.2 y ≥ 0", async () => {
    const { c, llamadas } = cliente([VALIDO]);
    setClienteParaTests(c);
    await generarJSON({ ...base, temperatura: 1.5 });
    await generarJSON({ ...base, temperatura: -1 });
    await generarJSON(base);
    expect(llamadas.map((l) => l.temperatura)).toEqual([0.2, 0, 0.1]);
  });
});

describe("generarJSON — validación y reintento con el error", () => {
  it("si no valida, reintenta UNA vez enviando el error de validación y la respuesta previa", async () => {
    const malo = JSON.stringify({ resumen: "x", riesgos: [{ clausula: "A", severidad: "gravísima" }] });
    const { c, llamadas } = cliente([malo, VALIDO]);
    setClienteParaTests(c);
    const r = await generarJSON(base);
    expect(r.intentos).toBe(2);
    expect(llamadas).toHaveLength(2);
    expect(llamadas[1].usuario.startsWith("USUARIO")).toBe(true);
    expect(llamadas[1].usuario).toContain("NO cumplió el formato");
    expect(llamadas[1].usuario).toContain("resumen"); // campo que falló
    expect(llamadas[1].usuario).toContain("noEncontrado"); // campo faltante
    expect(llamadas[1].usuario).toContain(malo);
    expect(r.tokensEntrada).toBe(20); // suma de ambos intentos
  });

  it("JSON roto también reintenta; el prompt del reintento NO se acumula sobre el anterior", async () => {
    const { c, llamadas } = cliente(["{no es json", VALIDO]);
    setClienteParaTests(c);
    const r = await generarJSON(base);
    expect(r.intentos).toBe(2);
    expect(llamadas[1].usuario).toContain("no es JSON válido");
    expect(llamadas[1].usuario.match(/NO cumplió/g)).toHaveLength(1);
  });

  it("si falla de nuevo → salida_invalida (502) con mensaje claro y sin filtrar detalles", async () => {
    const { c, llamadas } = cliente(["{}", "[]"]);
    setClienteParaTests(c);
    const err = (await generarJSON(base).catch((e: unknown) => e)) as ErrorAsistente;
    expect(err).toBeInstanceOf(ErrorAsistente);
    expect(err).toMatchObject({ codigo: "salida_invalida", status: 502, reembolsaCuota: true });
    expect(err.message).not.toMatch(/zod|resumen|json|gemini/i);
    expect(err.detalleInterno).toContain("Validación fallida tras 2 intentos");
    expect(llamadas).toHaveLength(2);
  });

  it("reintentosValidacion = 0 no reintenta; el máximo es 2", async () => {
    const a = cliente(["{}"]);
    setClienteParaTests(a.c);
    await expect(generarJSON({ ...base, reintentosValidacion: 0 })).rejects.toMatchObject({ codigo: "salida_invalida" });
    expect(a.llamadas).toHaveLength(1);
    const b = cliente(["{}"]);
    setClienteParaTests(b.c);
    await expect(generarJSON({ ...base, reintentosValidacion: 10 })).rejects.toMatchObject({ codigo: "salida_invalida" });
    expect(b.llamadas).toHaveLength(3);
  });
});

describe("generarJSON — fallas del proveedor", () => {
  it("reintenta fallas transitorias (503) y luego tiene éxito", async () => {
    const { c, llamadas } = cliente([new Error("503 Service Unavailable: overloaded"), VALIDO]);
    setClienteParaTests(c);
    const r = await generarJSON(base);
    expect(r.intentos).toBe(1); // los reintentos de red no cuentan como intentos de validación
    expect(llamadas).toHaveLength(2);
  });

  it("falla permanente → ia_no_disponible sin exponer el mensaje del proveedor", async () => {
    setClienteParaTests(cliente([new Error("400 API key not valid: AIzaSy-SECRETO")]).c);
    const err = (await generarJSON(base).catch((e: unknown) => e)) as ErrorAsistente;
    expect(err).toMatchObject({ codigo: "ia_no_disponible", status: 502 });
    expect(err.message).not.toContain("AIza");
    expect(err.detalleInterno).toContain("API key");
  });

  it("timeout → ia_timeout (504), aborta la señal y no reintenta", async () => {
    vi.useFakeTimers();
    let senal: AbortSignal | undefined;
    const c: ClienteLLM = {
      generar: (s) => {
        senal = s.signal;
        return new Promise(() => {}); // nunca responde
      },
    };
    setClienteParaTests(c);
    const p = generarJSON({ ...base, timeoutMs: 5_000 }).catch((e) => e as ErrorAsistente);
    await vi.advanceTimersByTimeAsync(5_001);
    const err = await p;
    expect(err).toMatchObject({ codigo: "ia_timeout", status: 504, reembolsaCuota: true });
    expect(senal?.aborted).toBe(true);
  });

  it("sin GEMINI_API_KEY (y sin cliente inyectado) → ia_no_configurada, sin red", async () => {
    const previa = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const err = (await generarJSON(base).catch((e: unknown) => e)) as ErrorAsistente;
      expect(err).toMatchObject({ codigo: "ia_no_configurada", status: 503 });
      expect(err.message).not.toMatch(/GEMINI_API_KEY/);
    } finally {
      if (previa !== undefined) process.env.GEMINI_API_KEY = previa;
    }
  });
});

describe("cliente real (SDK simulado, sin red)", () => {
  it("configura modelo, systemInstruction, responseSchema JSON, temperatura, timeout y señal", async () => {
    process.env.GEMINI_API_KEY = "clave-de-prueba";
    process.env.GEMINI_MODEL = "gemini-modelo-x";
    sdk.generateContent.mockResolvedValue({
      response: {
        text: () => VALIDO,
        usageMetadata: { promptTokenCount: 111, candidatesTokenCount: 22 },
      },
    });
    try {
      const r = await generarJSON({ ...base, temperatura: 0.9, timeoutMs: 12_345 });
      expect(r).toMatchObject({ modelo: "gemini-modelo-x", tokensEntrada: 111, tokensSalida: 22 });
      expect(sdk.constructor).toHaveBeenCalledWith("clave-de-prueba");
      expect(sdk.getGenerativeModel).toHaveBeenCalledWith({
        model: "gemini-modelo-x",
        systemInstruction: "SISTEMA",
        generationConfig: { responseMimeType: "application/json", responseSchema: esquemaGemini, temperature: 0.2 },
      });
      const [prompt, opciones] = sdk.generateContent.mock.calls[0];
      expect(prompt).toBe("USUARIO");
      expect(opciones).toMatchObject({ timeout: 12_345 });
      expect(opciones.signal).toBeInstanceOf(AbortSignal);
    } finally {
      delete process.env.GEMINI_API_KEY;
    }
  });
});

describe("fallback entre modelos", () => {
  it("empieza por el modelo efectivo y agrega la cadena sin duplicados", () => {
    expect(modelosCandidatos()[0]).toBe(MODELO_POR_DEFECTO);
    expect(modelosCandidatos()).toEqual([MODELO_POR_DEFECTO, ...MODELOS_FALLBACK]);

    const preferido = modelosCandidatos(MODELOS_FALLBACK[0]);
    expect(preferido[0]).toBe(MODELOS_FALLBACK[0]);
    expect(preferido.filter((m) => m === MODELOS_FALLBACK[0])).toHaveLength(1);
  });

  it("clasifica solo fallas del modelo/proveedor como motivo para cambiar", () => {
    const conStatus = (status: number) =>
      Object.assign(new Error(`falla ${status}`), { status });

    for (const status of [404, 429, 500, 502, 503]) {
      expect(debeProbarOtroModelo(conStatus(status)), String(status)).toBe(true);
    }
    for (const status of [400, 401, 403]) {
      expect(debeProbarOtroModelo(conStatus(status)), String(status)).toBe(false);
    }

    expect(debeProbarOtroModelo(new Error("503 Service Unavailable"))).toBe(true);
    expect(debeProbarOtroModelo(new Error("404 model not found"))).toBe(true);
    expect(debeProbarOtroModelo(new Error("400 API key not valid"))).toBe(false);
    expect(
      debeProbarOtroModelo(
        new ErrorAsistente("ia_no_disponible", "msg", {
          detalleInterno: "503 Service Unavailable",
        }),
      ),
    ).toBe(true);
    expect(
      debeProbarOtroModelo(
        new ErrorAsistente("ia_no_disponible", "msg", {
          detalleInterno: "400 API key not valid",
        }),
      ),
    ).toBe(false);
    expect(debeProbarOtroModelo(new ErrorAsistente("ia_timeout", "msg"))).toBe(false);
    expect(debeProbarOtroModelo(new ErrorAsistente("salida_invalida", "msg"))).toBe(false);
  });

  it("si el principal devuelve 503, responde el siguiente y reporta el modelo real", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const llamadas: string[] = [];
    setClienteParaTests({
      async generar(s) {
        llamadas.push(s.modelo);
        if (s.modelo === MODELO_POR_DEFECTO) {
          throw new Error("503 Service Unavailable: high demand");
        }
        return { texto: VALIDO };
      },
    });

    const r = await generarJSON({ ...base, retry: { retries: 0 } });

    expect(r.modelo).toBe(MODELOS_FALLBACK[0]);
    expect(llamadas).toEqual([MODELO_POR_DEFECTO, MODELOS_FALLBACK[0]]);
  });

  it("no cambia de modelo ante un 400 de credencial: no es un problema de capacidad", async () => {
    let llamadas = 0;
    setClienteParaTests({
      async generar() {
        llamadas++;
        throw new Error("400 API key not valid");
      },
    });

    await expect(
      generarJSON({ ...base, retry: { retries: 0 } }),
    ).rejects.toMatchObject({ codigo: "ia_no_disponible" });
    expect(llamadas).toBe(1);
  });

  it("si toda la cadena falla con 503, termina en ia_no_disponible", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const modelos: string[] = [];
    setClienteParaTests({
      async generar(s) {
        modelos.push(s.modelo);
        throw new Error("503 Service Unavailable: high demand");
      },
    });

    await expect(
      generarJSON({ ...base, retry: { retries: 0 } }),
    ).rejects.toMatchObject({ codigo: "ia_no_disponible" });
    expect(modelos).toEqual(modelosCandidatos());
  });
});

describe("esquemaGeminiDesdeZod", () => {
  const derivado = esquemaGeminiDesdeZod(
    z.object({
      titulo: z.string().min(1).describe("Título corto"),
      monto: z.number().int().min(0).max(100).nullable(),
      severidad: z.enum(["alta", "baja"]),
      tipo: z.literal("contrato"),
      notas: z.string().optional(),
      items: z.array(z.object({ ok: z.boolean(), cita: z.string().nullish() })).max(5),
    }),
  ) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

  it("conserva tipos, required, descripciones y límites", () => {
    expect(derivado.type).toBe("object");
    expect(derivado.required).toEqual(["titulo", "monto", "severidad", "tipo", "items"]);
    expect(derivado.properties.titulo).toEqual({ type: "string", description: "Título corto" });
    expect(derivado.properties.items).toMatchObject({ type: "array", maxItems: 5 });
    expect(derivado.properties.items.items.required).toEqual(["ok"]);
  });
  it("convierte ‘| null’ en nullable y enum/literal en enum de strings", () => {
    expect(derivado.properties.monto).toEqual({ type: "integer", minimum: 0, maximum: 100, nullable: true });
    expect(derivado.properties.items.items.properties.cita).toEqual({ type: "string", nullable: true });
    expect(derivado.properties.severidad).toEqual({ type: "string", enum: ["alta", "baja"] });
    expect(derivado.properties.tipo).toEqual({ type: "string", enum: ["contrato"] });
  });
  it("elimina palabras clave que Gemini no admite", () => {
    const json = JSON.stringify(derivado);
    for (const prohibido of ["$schema", "minLength", "additionalProperties", "pattern", "const", "\"format\""]) {
      expect(json).not.toContain(prohibido);
    }
  });

  it("maneja objetos anidados, arrays y campos opcionales/nullable desde Zod actual", () => {
    const anidado = esquemaGeminiDesdeZod(
      z.object({
        responsable: z
          .object({
            nombre: z.string().describe("Nombre completo"),
            observacion: z.string().nullable().optional(),
          })
          .nullable(),
        adjuntos: z.array(z.string().nullable()).nullable(),
      }),
    );

    expect(anidado).toEqual({
      type: "object",
      required: ["responsable", "adjuntos"],
      properties: {
        responsable: {
          type: "object",
          required: ["nombre"],
          nullable: true,
          properties: {
            nombre: { type: "string", description: "Nombre completo" },
            observacion: { type: "string", nullable: true },
          },
        },
        adjuntos: {
          type: "array",
          nullable: true,
          items: { type: "string", nullable: true },
        },
      },
    });
  });

  it("normaliza ambos formatos nullable (anyOf de Zod 4.4 y type:[T,'null'] de Zod 4.6+) al mismo esquema Gemini", () => {
    const formatoZod44 = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      additionalProperties: false,
      required: ["resumen", "monto", "detalle", "items"],
      properties: {
        resumen: {
          anyOf: [{ type: "string", minLength: 1, pattern: "^.+$" }, { type: "null" }],
          description: "Resumen breve",
        },
        monto: {
          anyOf: [{ type: "integer", minimum: 0, maximum: 1000 }, { type: "null" }],
        },
        notaOpcional: {
          anyOf: [{ type: "string", format: "email" }, { type: "null" }],
        },
        detalle: {
          anyOf: [
            {
              type: "object",
              additionalProperties: false,
              required: ["codigo"],
              properties: {
                codigo: { type: "string" },
                comentario: { anyOf: [{ type: "string" }, { type: "null" }] },
              },
            },
            { type: "null" },
          ],
        },
        items: {
          anyOf: [
            {
              type: "array",
              maxItems: 10,
              items: {
                type: "object",
                required: ["ok"],
                properties: {
                  ok: { type: "boolean" },
                  cita: { anyOf: [{ type: "string" }, { type: "null" }] },
                },
              },
            },
            { type: "null" },
          ],
        },
      },
    };

    const formatoZod46 = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      additionalProperties: false,
      required: ["resumen", "monto", "detalle", "items"],
      properties: {
        resumen: {
          type: ["string", "null"],
          minLength: 1,
          pattern: "^.+$",
          description: "Resumen breve",
        },
        monto: {
          type: ["integer", "null"],
          minimum: 0,
          maximum: 1000,
        },
        notaOpcional: {
          type: ["string", "null"],
          format: "email",
        },
        detalle: {
          type: ["object", "null"],
          additionalProperties: false,
          required: ["codigo"],
          properties: {
            codigo: { type: "string" },
            comentario: { type: ["string", "null"] },
          },
        },
        items: {
          type: ["array", "null"],
          maxItems: 10,
          items: {
            type: "object",
            required: ["ok"],
            properties: {
              ok: { type: "boolean" },
              cita: { type: ["string", "null"] },
            },
          },
        },
      },
    };

    const esperado = {
      type: "object",
      required: ["resumen", "monto", "detalle", "items"],
      properties: {
        resumen: { type: "string", description: "Resumen breve", nullable: true },
        monto: { type: "integer", minimum: 0, maximum: 1000, nullable: true },
        notaOpcional: { type: "string", nullable: true },
        detalle: {
          type: "object",
          required: ["codigo"],
          nullable: true,
          properties: {
            codigo: { type: "string" },
            comentario: { type: "string", nullable: true },
          },
        },
        items: {
          type: "array",
          maxItems: 10,
          nullable: true,
          items: {
            type: "object",
            required: ["ok"],
            properties: {
              ok: { type: "boolean" },
              cita: { type: "string", nullable: true },
            },
          },
        },
      },
    };

    expect(normalizarEsquemaGemini(formatoZod44)).toEqual(esperado);
    expect(normalizarEsquemaGemini(formatoZod46)).toEqual(esperado);
  });

  it("normaliza enums nullable y uniones multi-tipo con type en arreglo (Zod 4.6+)", () => {
    const normalizado = normalizarEsquemaGemini({
      type: "object",
      required: ["severidad", "valor"],
      properties: {
        severidad: {
          type: ["string", "null"],
          enum: ["alta", "media", null],
          description: "Nivel de riesgo",
        },
        valor: {
          type: ["string", "number", "null"],
          description: "Valor flexible",
        },
      },
    });

    expect(normalizado).toEqual({
      type: "object",
      required: ["severidad", "valor"],
      properties: {
        severidad: {
          type: "string",
          enum: ["alta", "media"],
          description: "Nivel de riesgo",
          nullable: true,
        },
        valor: {
          anyOf: [{ type: "string" }, { type: "number" }],
          nullable: true,
          description: "Valor flexible",
        },
      },
    });
  });
});

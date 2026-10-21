/**
 * ObraPro Chile — Cliente Gemini de los asistentes (server-only).
 *
 * Una sola función de entrada, `generarJSON`, que cumple el principio 3:
 *  - salida estructurada: `responseSchema` de Gemini + validación `zod` v4;
 *  - si no valida, UN reintento devolviéndole al modelo el error de
 *    validación; si falla de nuevo, `ErrorAsistente("salida_invalida")`;
 *  - temperatura baja (tope 0.2), timeout, reintentos ante fallas
 *    transitorias del proveedor (`withRetry`);
 *  - el proveedor jamás se nombra en mensajes al usuario (CLAUDE.md).
 *
 * Los tests NUNCA llaman a Gemini: inyectan un `ClienteLLM` con
 * `setClienteParaTests`.
 */

import {
  GoogleGenerativeAI,
  type Schema,
  type SingleRequestOptions,
} from "@google/generative-ai";
import { z } from "zod";
import { withRetry, type RetryOptions } from "@/lib/infrastructure/retry";
import { ErrorAsistente } from "./tipos";

/**
 * Modelo por defecto de TODO el producto (asistentes, copiloto, /api/ai,
 * academia, análisis de bases). Se sobrescribe con `GEMINI_MODEL` en Vercel:
 * cuando Google retire un modelo se cambia ahí, sin tocar código.
 * Oct-2026: `gemini-2.5-flash` y la familia 1.5 responden 404 para proyectos
 * nuevos; Google recomienda `gemini-3.8-flash`. Ninguna ruta debe escribir el
 * nombre del modelo a mano: todas usan `modeloActual()`.
 */
export const MODELO_POR_DEFECTO = "gemini-3.8-flash";
export const TEMPERATURA_MAXIMA = 0.2;
export const TIMEOUT_POR_DEFECTO_MS = 60_000;

/** Modelo efectivo (env `GEMINI_MODEL` o el default). */
export function modeloActual(): string {
  return process.env.GEMINI_MODEL?.trim() || MODELO_POR_DEFECTO;
}

// ── Cliente inyectable ───────────────────────────────────────────────────────

export interface SolicitudLLM {
  modelo: string;
  sistema: string;
  usuario: string;
  esquemaGemini: Schema;
  temperatura: number;
  timeoutMs: number;
  signal: AbortSignal;
}

export interface RespuestaLLM {
  /** Texto crudo devuelto por el modelo (se espera JSON). */
  texto: string;
  tokensEntrada?: number;
  tokensSalida?: number;
}

/** Contrato mínimo del proveedor. Los tests lo implementan con un doble. */
export interface ClienteLLM {
  generar(solicitud: SolicitudLLM): Promise<RespuestaLLM>;
}

let clienteInyectado: ClienteLLM | null = null;

/** Solo tests: reemplaza el cliente real. `null` restaura el real. */
export function setClienteParaTests(cliente: ClienteLLM | null): void {
  clienteInyectado = cliente;
}

function crearClienteGemini(): ClienteLLM {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ErrorAsistente(
      "ia_no_configurada",
      "El asistente no está disponible en este momento. Contacta al administrador.",
      { detalleInterno: "GEMINI_API_KEY no configurada en el servidor." },
    );
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  return {
    async generar(s) {
      const model = genAI.getGenerativeModel({
        model: s.modelo,
        systemInstruction: s.sistema,
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: s.esquemaGemini,
          temperature: s.temperatura,
        },
      });
      const opciones: SingleRequestOptions = { signal: s.signal, timeout: s.timeoutMs };
      const r = await model.generateContent(s.usuario, opciones);
      return {
        texto: r.response.text(),
        tokensEntrada: r.response.usageMetadata?.promptTokenCount,
        tokensSalida: r.response.usageMetadata?.candidatesTokenCount,
      };
    },
  };
}

// ── generarJSON ───────────────────────────────────────────────────────────────

export interface OpcionesGenerarJSON<T> {
  /** Prompt de sistema (usa `construirSistema` de seguridad.ts). */
  sistema: string;
  /** Mensaje de usuario con documentos ya envueltos (`armarMensajeUsuario`). */
  usuario: string;
  /** `responseSchema` de Gemini (o `esquemaGeminiDesdeZod(zodSchema)`). */
  esquemaGemini: Schema;
  /** Validación autoritativa de la salida. */
  zodSchema: z.ZodType<T>;
  /** Se recorta a ≤ 0.2. Por defecto 0.1. */
  temperatura?: number;
  /** Por llamada al proveedor (no del total). Por defecto 60 s. */
  timeoutMs?: number;
  /** Reintentos si la salida no valida. Por defecto 1 (y no más de 2). */
  reintentosValidacion?: number;
  /** Sobrescribe el modelo (por defecto `modeloActual()`). */
  modelo?: string;
  /** Reintentos ante fallas transitorias del proveedor (429/503/red). */
  retry?: RetryOptions;
}

export interface ResultadoGenerarJSON<T> {
  datos: T;
  modelo: string;
  /** Llamadas hechas al modelo para validar (1 = a la primera). */
  intentos: number;
  tokensEntrada?: number;
  tokensSalida?: number;
}

/** Quita ```json … ``` si el modelo lo agrega pese al mimeType. */
function extraerJSON(texto: string): unknown {
  let t = texto.trim();
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (m) t = m[1];
  return JSON.parse(t);
}

function resumirErroresZod(error: z.ZodError): string {
  return error.issues
    .slice(0, 10)
    .map((i) => `- ${i.path.length ? i.path.join(".") : "(raíz)"}: ${i.message}`)
    .join("\n");
}

async function llamarConTimeout(
  cliente: ClienteLLM,
  base: Omit<SolicitudLLM, "signal">,
  retry?: RetryOptions,
): Promise<RespuestaLLM> {
  return withRetry(async () => {
    const control = new AbortController();
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const vencido = new Promise<never>((_, reject) => {
      temporizador = setTimeout(() => {
        control.abort();
        reject(new ErrorAsistente(
          "ia_timeout",
          "El asistente tardó demasiado en responder. Intenta de nuevo.",
          { detalleInterno: `timeout ${base.timeoutMs} ms` },
        ));
      }, base.timeoutMs);
    });
    try {
      return await Promise.race([
        cliente.generar({ ...base, signal: control.signal }),
        vencido,
      ]);
    } finally {
      if (temporizador) clearTimeout(temporizador);
    }
  }, retry);
}

/**
 * Pide al modelo una salida JSON, la valida con zod y la devuelve tipada.
 *
 * Errores (todos `ErrorAsistente`, mensaje apto para el usuario):
 *  - `ia_no_configurada` (503): falta la API key;
 *  - `ia_timeout` (504);
 *  - `ia_no_disponible` (502): el proveedor falló tras los reintentos;
 *  - `salida_invalida` (502): no validó ni tras el reintento con el error.
 */
export async function generarJSON<T>(
  opciones: OpcionesGenerarJSON<T>,
): Promise<ResultadoGenerarJSON<T>> {
  const cliente = clienteInyectado ?? crearClienteGemini();
  const modelo = opciones.modelo ?? modeloActual();
  const temperatura = Math.min(
    Math.max(opciones.temperatura ?? 0.1, 0),
    TEMPERATURA_MAXIMA,
  );
  const timeoutMs = opciones.timeoutMs ?? TIMEOUT_POR_DEFECTO_MS;
  const maxIntentos = 1 + Math.min(Math.max(opciones.reintentosValidacion ?? 1, 0), 2);

  let usuario = opciones.usuario;
  let ultimoError = "";
  let tokensEntrada: number | undefined;
  let tokensSalida: number | undefined;

  for (let intento = 1; intento <= maxIntentos; intento++) {
    let respuesta: RespuestaLLM;
    try {
      respuesta = await llamarConTimeout(
        cliente,
        {
          modelo,
          sistema: opciones.sistema,
          usuario,
          esquemaGemini: opciones.esquemaGemini,
          temperatura,
          timeoutMs,
        },
        opciones.retry,
      );
    } catch (err) {
      if (err instanceof ErrorAsistente) throw err;
      throw new ErrorAsistente(
        "ia_no_disponible",
        "El asistente no está disponible en este momento. Intenta de nuevo en unos minutos.",
        { detalleInterno: err instanceof Error ? err.message : String(err) },
      );
    }
    tokensEntrada = (tokensEntrada ?? 0) + (respuesta.tokensEntrada ?? 0);
    tokensSalida = (tokensSalida ?? 0) + (respuesta.tokensSalida ?? 0);

    let crudo: unknown;
    try {
      crudo = extraerJSON(respuesta.texto);
    } catch {
      ultimoError = "La respuesta no es JSON válido.";
      usuario = reintento(opciones.usuario, respuesta.texto, ultimoError);
      continue;
    }

    const validado = opciones.zodSchema.safeParse(crudo);
    if (validado.success) {
      return {
        datos: validado.data,
        modelo,
        intentos: intento,
        tokensEntrada: tokensEntrada || undefined,
        tokensSalida: tokensSalida || undefined,
      };
    }
    ultimoError = resumirErroresZod(validado.error);
    usuario = reintento(opciones.usuario, respuesta.texto, ultimoError);
  }

  throw new ErrorAsistente(
    "salida_invalida",
    "El asistente no pudo generar un resultado válido. Intenta de nuevo; si persiste, reduce el tamaño del documento.",
    { detalleInterno: `Validación fallida tras ${maxIntentos} intentos:\n${ultimoError}` },
  );
}

function reintento(usuarioOriginal: string, respuestaPrevia: string, error: string): string {
  const previa = respuestaPrevia.length > 4_000
    ? `${respuestaPrevia.slice(0, 4_000)}…`
    : respuestaPrevia;
  return (
    `${usuarioOriginal}\n\n` +
    "Tu respuesta anterior NO cumplió el formato exigido.\n" +
    `Error de validación:\n${error}\n\n` +
    `Respuesta anterior (corrígela):\n${previa}\n\n` +
    "Responde de nuevo SOLO con el JSON corregido, siguiendo el esquema."
  );
}

// ── zod → esquema Gemini ──────────────────────────────────────────────────────

type JsonSchema = Record<string, unknown>;

const CLAVES_GEMINI = new Set([
  "type",
  "description",
  "enum",
  "items",
  "properties",
  "required",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "nullable",
  "anyOf",
]);

function convertir(nodo: JsonSchema): JsonSchema {
  // Nullable: anyOf [X, {type:null}] → X + nullable.
  if (Array.isArray(nodo.anyOf)) {
    const ramas = nodo.anyOf as JsonSchema[];
    const noNulas = ramas.filter((r) => r.type !== "null");
    const hayNula = noNulas.length !== ramas.length;
    if (noNulas.length === 1) {
      const base = convertir({ ...noNulas[0], ...(nodo.description ? { description: nodo.description } : {}) });
      return hayNula ? { ...base, nullable: true } : base;
    }
    return {
      anyOf: noNulas.map(convertir),
      ...(hayNula ? { nullable: true } : {}),
      ...(nodo.description ? { description: nodo.description } : {}),
    };
  }

  const salida: JsonSchema = {};
  for (const [k, v] of Object.entries(nodo)) {
    if (k === "const") {
      salida.enum = [v];
      salida.type ??= typeof v === "number" ? "number" : "string";
    } else if (k === "properties") {
      salida.properties = Object.fromEntries(
        Object.entries(v as Record<string, JsonSchema>).map(([n, s]) => [n, convertir(s)]),
      );
    } else if (k === "items") {
      salida.items = convertir(v as JsonSchema);
    } else if (CLAVES_GEMINI.has(k)) {
      salida[k] = v;
    }
  }
  // Gemini exige enum de strings.
  if (Array.isArray(salida.enum)) {
    salida.enum = (salida.enum as unknown[]).map(String);
    salida.type = "string";
  }
  return salida;
}

/**
 * Deriva el `responseSchema` de Gemini desde un esquema zod, para no
 * mantener dos descripciones de la misma forma. Gemini acepta un subconjunto
 * de JSON Schema: se conservan tipo, descripción, enum, items, properties,
 * required, min/max y nullable; se descartan `minLength`, `pattern`, `format`,
 * `additionalProperties`, etc. (la validación estricta la hace zod igual).
 * Agrega `.describe("…")` a los campos: llega al modelo como `description`.
 */
export function esquemaGeminiDesdeZod(esquema: z.ZodType): Schema {
  const js = z.toJSONSchema(esquema, {
    io: "input",
    unrepresentable: "any",
    reused: "inline",
  }) as JsonSchema;
  return convertir(js) as unknown as Schema;
}

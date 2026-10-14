/**
 * ObraPro Chile — Esquemas de salida del modelo y verificación de citas (puro).
 *
 * Dos formas de salida, ambas con CITA OBLIGATORIA por afirmación:
 *  - Respuesta a una pregunta: `{ afirmaciones[], noEncontrado[], seguimientoSugerido }`.
 *  - Comparación / contradicciones: `{ contradicciones[], noEncontrado[], seguimientoSugerido }`,
 *    donde cada contradicción cita AMBOS lados.
 *
 * El esquema zod es el contrato con el modelo (`esquemaGeminiDesdeZod` lo
 * convierte al `responseSchema`). Lo que el modelo devuelve es una PROPUESTA:
 * `verificarRespuesta` / `verificarComparacion` comprueban en el servidor que
 * cada cita exista en la página citada, contra el texto EXACTO que se le
 * entregó al modelo, y completan el extracto real. Una cita que no aparece se
 * marca `verificada:false` y la UI la muestra como «No verificada»: nunca se
 * oculta ni se presenta como cierta.
 */

import { z } from "zod";
import { CitaSchema, crearVerificador, type Cita, type CitaVerificada } from "@/lib/ai/asistentes/citas";
import type { PaginaTexto } from "@/lib/ai/asistentes/tipos";
import type {
  AfirmacionVerificada,
  AlcanceConsulta,
  ComparacionExpediente,
  ContradiccionVerificada,
  RespuestaExpediente,
} from "./tipos";

// ── Esquemas del modelo ──────────────────────────────────────────────────────

export const AfirmacionModeloSchema = z.object({
  texto: z
    .string()
    .min(1)
    .max(1200)
    .describe("Una afirmación concreta y breve (1-3 frases) que responde la pregunta, sustentada SOLO por sus citas."),
  citas: z
    .array(CitaSchema)
    .min(1)
    .max(4)
    .describe("De 1 a 4 citas textuales que respaldan esta afirmación. Obligatorio: sin cita no hay afirmación."),
});

export const RespuestaModeloSchema = z.object({
  afirmaciones: z
    .array(AfirmacionModeloSchema)
    .max(20)
    .describe("Lo que los documentos SÍ dicen sobre la pregunta. Vacío si no dicen nada."),
  noEncontrado: z
    .array(z.string().max(500))
    .max(10)
    .describe("Aspectos de la pregunta que los documentos entregados NO dicen (por ejemplo: «No encontré en el expediente el espesor del radier»)."),
  seguimientoSugerido: z
    .string()
    .max(500)
    .nullable()
    .describe("Si corresponde, qué conviene hacer a continuación (p. ej. formular una consulta/RFI al proyectista sobre lo que falta). null si no aplica."),
});
export type RespuestaModelo = z.infer<typeof RespuestaModeloSchema>;

export const SeveridadSchema = z.enum(["alta", "media", "baja"]);

export const ContradiccionModeloSchema = z.object({
  tema: z.string().min(1).max(200).describe("Tema o elemento en conflicto (p. ej. «Resistencia del hormigón de fundaciones»)."),
  ladoA: CitaSchema.describe("Cita del primer documento que fija una condición."),
  ladoB: CitaSchema.describe("Cita del segundo documento que dice algo distinto o incompatible."),
  explicacion: z
    .string()
    .min(1)
    .max(1200)
    .describe("Por qué ambas citas no son compatibles, describiendo solo lo que dicen los textos (sin añadir valores)."),
  severidad: SeveridadSchema.describe(
    "alta: afecta seguridad, normativa o costo importante; media: afecta ejecución o calidad; baja: diferencia menor o de forma.",
  ),
});

export const ComparacionModeloSchema = z.object({
  contradicciones: z
    .array(ContradiccionModeloSchema)
    .max(15)
    .describe("Contradicciones o incompatibilidades REALES entre los documentos, cada una con la cita de ambos lados. Vacío si no hay."),
  noEncontrado: z
    .array(z.string().max(500))
    .max(10)
    .describe("Aspectos pedidos que no se pudieron comparar porque uno o ambos documentos no los tratan."),
  seguimientoSugerido: z
    .string()
    .max(500)
    .nullable()
    .describe("Qué conviene aclarar (p. ej. consulta al proyectista) para resolver lo hallado. null si no aplica."),
});
export type ComparacionModelo = z.infer<typeof ComparacionModeloSchema>;

// ── Verificación ─────────────────────────────────────────────────────────────

/** Lo que vio el modelo: id → nombre real y páginas con el texto exacto entregado. */
export type DocumentosVistos = ReadonlyMap<string, { documento: string; paginas: readonly PaginaTexto[] }>;

const MAX_CHARS_CITA = 600;

function crearVerificadorDe(vistos: DocumentosVistos) {
  const porId: Record<string, PaginaTexto[]> = {};
  for (const [id, d] of vistos) porId[id] = [...d.paginas];
  return crearVerificador(porId);
}

/** Verifica una cita y fija el nombre REAL del documento (el modelo no puede rotularlo). */
function verificarUna(
  cita: Cita,
  vistos: DocumentosVistos,
  verificador: ReturnType<typeof crearVerificador>,
): CitaVerificada {
  const base: Cita = {
    documentoId: cita.documentoId,
    documento: vistos.get(cita.documentoId)?.documento ?? cita.documento,
    pagina: cita.pagina,
    cita: cita.cita.length > MAX_CHARS_CITA ? `${cita.cita.slice(0, MAX_CHARS_CITA)}…` : cita.cita,
  };
  return { ...base, ...verificador.verificar(cita) };
}

export function contarCitas(citas: ReadonlyArray<{ verificada: boolean }>): {
  totalCitas: number;
  verificadas: number;
  noVerificadas: number;
} {
  const verificadas = citas.filter((c) => c.verificada).length;
  return { totalCitas: citas.length, verificadas, noVerificadas: citas.length - verificadas };
}

export function estadoAfirmacion(citas: ReadonlyArray<{ verificada: boolean }>): AfirmacionVerificada["estado"] {
  const v = citas.filter((c) => c.verificada).length;
  if (citas.length > 0 && v === citas.length) return "verificada";
  if (v > 0) return "parcial";
  return "no_verificada";
}

function limpiarLista(items: readonly string[]): string[] {
  const vistos = new Set<string>();
  const salida: string[] = [];
  for (const i of items) {
    const t = i.replace(/\s+/g, " ").trim();
    if (!t || vistos.has(t.toLowerCase())) continue;
    vistos.add(t.toLowerCase());
    salida.push(t);
  }
  return salida;
}

/**
 * Construye la respuesta final: verifica TODAS las citas. Si el modelo no
 * devolvió ni afirmaciones ni «no encontrado», se declara que no hay
 * resultado (en vez de mostrar una respuesta vacía como si fuera una).
 */
export function verificarRespuesta(
  modelo: RespuestaModelo,
  vistos: DocumentosVistos,
  alcance: AlcanceConsulta,
  preguntaOriginal: string,
): RespuestaExpediente {
  const verificador = crearVerificadorDe(vistos);
  const afirmaciones: AfirmacionVerificada[] = modelo.afirmaciones.map((a) => {
    const citas = a.citas.map((c) => verificarUna(c, vistos, verificador));
    return { texto: a.texto.trim(), citas, estado: estadoAfirmacion(citas) };
  });
  const noEncontrado = limpiarLista(modelo.noEncontrado);
  if (afirmaciones.length === 0 && noEncontrado.length === 0) {
    noEncontrado.push(`No encontré esto en el expediente: ${preguntaOriginal.slice(0, 300)}`);
  }
  return {
    afirmaciones,
    noEncontrado,
    seguimientoSugerido: modelo.seguimientoSugerido?.trim() || null,
    resumen: contarCitas(afirmaciones.flatMap((a) => a.citas)),
    alcance,
  };
}

/** Verifica ambos lados de cada contradicción. */
export function verificarComparacion(
  modelo: ComparacionModelo,
  vistos: DocumentosVistos,
  alcance: AlcanceConsulta,
): ComparacionExpediente {
  const verificador = crearVerificadorDe(vistos);
  const contradicciones: ContradiccionVerificada[] = modelo.contradicciones.map((c) => {
    const ladoA = verificarUna(c.ladoA, vistos, verificador);
    const ladoB = verificarUna(c.ladoB, vistos, verificador);
    return {
      tema: c.tema.trim(),
      ladoA,
      ladoB,
      explicacion: c.explicacion.trim(),
      severidad: c.severidad,
      verificada: ladoA.verificada && ladoB.verificada,
      mismoDocumento: ladoA.documentoId === ladoB.documentoId,
    };
  });
  const orden = { alta: 0, media: 1, baja: 2 } as const;
  contradicciones.sort((a, b) => orden[a.severidad] - orden[b.severidad]);
  return {
    contradicciones,
    noEncontrado: limpiarLista(modelo.noEncontrado),
    seguimientoSugerido: modelo.seguimientoSugerido?.trim() || null,
    resumen: contarCitas(contradicciones.flatMap((c) => [c.ladoA, c.ladoB])),
    alcance,
  };
}

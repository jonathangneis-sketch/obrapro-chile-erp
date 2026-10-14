/**
 * Acta estructurada: esquema de salida del modelo (zod), verificación de las
 * citas contra los segmentos de la transcripción, y esquema de edición.
 *
 * Reparto de trabajo (principio 1):
 *  - la IA clasifica y redacta (acuerdos, compromisos, riesgos, causas);
 *  - el CÓDIGO resuelve las fechas (`resolverPlazo`), asigna ids, verifica
 *    cada cita y descarta lo que no cuadra con los datos reales (una causa
 *    «de una tarjeta» solo vale si esa tarjeta existe y está incumplida).
 */

import { z } from "zod";
import { crearVerificador, normalizarTexto, resumirVerificacion } from "@/lib/ai/asistentes/citas";
import { resolverPlazo } from "./plazos";
import {
  CAUSAS_INCUMPLIMIENTO,
  SEVERIDADES,
  esCausaValida,
  type Acta,
  type ActaAcuerdo,
  type ActaAsistente,
  type ActaCompromiso,
  type ActaRiesgo,
  type CausaPropuesta,
  type CitaSegmento,
  type Segmento,
} from "./tipos";
import { esFechaISO } from "./fechas";

export const ID_DOCUMENTO_TRANSCRIPCION = "transcripcion";
export const NOMBRE_DOCUMENTO_TRANSCRIPCION = "Transcripción de la reunión";

/** Versión del prompt + esquema: súbela al cambiarlos (invalida la caché). */
export const VERSION_PROMPT_ACTA = "reuniones-acta@v1";

// ── Esquema de salida del modelo ─────────────────────────────────────────────

const CitaIA = z.object({
  segmento: z
    .number()
    .int()
    .min(1)
    .describe("Número de la marca [[PÁGINA n]] (segmento de la transcripción) donde está el extracto."),
  cita: z
    .string()
    .describe(
      "Extracto TEXTUAL de lo dicho (4 palabras o más, copiado literalmente, sin parafrasear) que respalda este ítem.",
    ),
});

export const SalidaActaIA = z.object({
  asistentes: z
    .array(
      z.object({
        nombre: z.string().describe("Nombre de una persona que interviene en la reunión."),
        rol: z.string().nullable().describe("Cargo o empresa SOLO si la transcripción lo dice; si no, null."),
        cita: CitaIA,
      }),
    )
    .describe("Personas que participan, según la transcripción."),
  acuerdos: z
    .array(z.object({ descripcion: z.string().describe("Acuerdo o decisión tomada, en una frase."), cita: CitaIA }))
    .describe("Acuerdos y decisiones. No incluyas lo que solo se propuso o se discutió sin acuerdo."),
  compromisos: z
    .array(
      z.object({
        descripcion: z.string().describe("Qué debe hacerse, en una frase accionable."),
        responsable: z
          .string()
          .describe("Quién se compromete, tal como lo nombra la transcripción. Si no se dice, escribe «Sin asignar»."),
        plazoTexto: z
          .string()
          .nullable()
          .describe("El plazo TAL COMO SE DIJO («para el viernes», «el 15 de noviembre»). Si no se dijo, null. NO lo conviertas a fecha."),
        cita: CitaIA,
      }),
    )
    .describe("Compromisos con responsable. No inventes responsables ni plazos."),
  riesgos: z
    .array(
      z.object({
        descripcion: z.string().describe("Riesgo, problema o preocupación planteada."),
        severidad: z.enum(SEVERIDADES).describe("alta / media / baja según la gravedad con que se planteó."),
        cita: CitaIA,
      }),
    )
    .describe("Riesgos o problemas mencionados."),
  causasIncumplimiento: z
    .array(
      z.object({
        tarjetaId: z
          .string()
          .nullable()
          .describe("Id EXACTO de una tarjeta incumplida de la lista entregada; null si la causa es general de la semana."),
        causa: z.enum(CAUSAS_INCUMPLIMIENTO).describe("Categoría de la taxonomía estándar."),
        justificacion: z.string().nullable().describe("Una frase que explica por qué, o null."),
        cita: CitaIA,
      }),
    )
    .describe("Causas de incumplimiento SOLO si la transcripción las menciona. Si no, lista vacía."),
  noEncontrado: z
    .array(z.string())
    .describe(
      "Lo que normalmente tiene un acta y NO aparece en la transcripción (p. ej. «no se acordó fecha de la próxima reunión»).",
    ),
});

export type SalidaActaIAT = z.infer<typeof SalidaActaIA>;

/** Instrucciones propias del asistente (se suman a `SISTEMA_BASE`). */
export const INSTRUCCIONES_ACTA = [
  "Eres el secretario de una reunión de obra. Recibes la transcripción dividida en segmentos con marcas [[PÁGINA n]] (n es el número de segmento) y, antes de cada texto, una línea «Hablante / hora» que NO es parte de lo dicho: nunca la cites.",
  "Elabora un acta estructurada: asistentes, acuerdos, compromisos, riesgos y, si corresponde, causas de incumplimiento del plan semanal.",
  "Cada ítem lleva una cita: el número de segmento y un extracto textual de lo dicho (mínimo 4 palabras, copiado literal). Si no puedes citar con certeza, NO incluyas el ítem.",
  "Un compromiso exige alguien que se compromete a hacer algo. Si el responsable no se menciona, escribe «Sin asignar». No conviertas plazos a fechas: copia el plazo tal como se dijo en plazoTexto (o null).",
  "Las causas de incumplimiento solo pueden referirse a tarjetas de la lista entregada en los datos calculados (usa su id exacto) o ser generales de la semana (tarjetaId null). No calcules ni menciones porcentajes de cumplimiento: el sistema ya los calculó.",
  "Lo que la transcripción no dice va en noEncontrado. No rellenes con suposiciones.",
].join("\n");

// ── Verificación de citas contra segmentos ───────────────────────────────────

export function segmentosAPaginas(segmentos: readonly Segmento[]): { pagina: number; texto: string }[] {
  return segmentos.map((s) => ({ pagina: s.n, texto: s.texto }));
}

export type VerificadorSegmentos = (segmento: number, cita: string) => CitaSegmento;

export function crearVerificadorSegmentos(segmentos: readonly Segmento[]): VerificadorSegmentos {
  const v = crearVerificador({ [ID_DOCUMENTO_TRANSCRIPCION]: segmentosAPaginas(segmentos) });
  return (segmento, cita) => {
    const r = v.verificar({
      documentoId: ID_DOCUMENTO_TRANSCRIPCION,
      documento: NOMBRE_DOCUMENTO_TRANSCRIPCION,
      pagina: segmento,
      cita,
    });
    return {
      segmento,
      cita,
      verificada: r.verificada,
      ...(r.motivo ? { motivo: r.motivo } : {}),
      ...(r.extracto ? { extracto: r.extracto } : {}),
      ...(r.paginaEncontrada ? { segmentoEncontrado: r.paginaEncontrada } : {}),
    };
  };
}

/** Contexto de la transcripción para el modelo: cada segmento con su hablante y hora fuera del texto citable. */
export function armarContextoTranscripcion(segmentos: readonly Segmento[]): string {
  const neutralizar = (t: string) => t.replace(/\[\[/g, "[ [").replace(/\]\]/g, "] ]");
  const bloques = [
    `[[DOCUMENTO ${ID_DOCUMENTO_TRANSCRIPCION} · ${NOMBRE_DOCUMENTO_TRANSCRIPCION}]]`,
  ];
  for (const s of segmentos) {
    const meta = [s.hablante ? `Hablante: ${neutralizar(s.hablante)}` : null, s.inicio ? `Hora: ${s.inicio}` : null]
      .filter(Boolean)
      .join(" · ");
    bloques.push(`[[PÁGINA ${s.n}]]\n${meta ? `(${meta})\n` : ""}${neutralizar(s.texto)}`);
  }
  return bloques.join("\n\n");
}

// ── Salida del modelo → Acta ─────────────────────────────────────────────────

const clip = (t: string, max: number) => {
  const l = t.replace(/\s+/g, " ").trim();
  return l.length > max ? `${l.slice(0, max - 1)}…` : l;
};

export const SIN_ASIGNAR = "Sin asignar";

export interface ContextoMapeo {
  segmentos: readonly Segmento[];
  /** `YYYY-MM-DD` de la reunión: base para resolver plazos relativos. */
  fechaReunion: string;
  /** Ids de las tarjetas incumplidas de la semana (únicas que pueden recibir causa). */
  tarjetasIncumplidas: ReadonlySet<string>;
}

export function mapearSalidaIA(salida: SalidaActaIAT, ctx: ContextoMapeo): Acta {
  const verificar = crearVerificadorSegmentos(ctx.segmentos);
  const cita = (c: { segmento: number; cita: string }) => verificar(c.segmento, clip(c.cita, 600));

  const asistentes: ActaAsistente[] = [];
  const nombres = new Set<string>();
  for (const a of salida.asistentes) {
    const nombre = clip(a.nombre, 120);
    const k = normalizarTexto(nombre);
    if (!nombre || nombres.has(k)) continue;
    nombres.add(k);
    asistentes.push({ id: `as${asistentes.length + 1}`, nombre, rol: a.rol ? clip(a.rol, 120) : null, cita: cita(a.cita) });
  }

  const acuerdos: ActaAcuerdo[] = salida.acuerdos
    .filter((a) => a.descripcion.trim())
    .map((a, i) => ({ id: `ac${i + 1}`, descripcion: clip(a.descripcion, 1000), cita: cita(a.cita) }));

  const vistos = new Set<string>();
  const compromisos: ActaCompromiso[] = [];
  for (const c of salida.compromisos) {
    const descripcion = clip(c.descripcion, 1000);
    const k = normalizarTexto(descripcion);
    if (!descripcion || vistos.has(k)) continue;
    vistos.add(k);
    const plazoTexto = c.plazoTexto?.trim() ? clip(c.plazoTexto, 120) : null;
    compromisos.push({
      id: `c${compromisos.length + 1}`,
      descripcion,
      responsable: clip(c.responsable, 120) || SIN_ASIGNAR,
      plazoTexto,
      fechaCompromiso: resolverPlazo(plazoTexto, ctx.fechaReunion),
      cita: cita(c.cita),
    });
  }

  const riesgos: ActaRiesgo[] = salida.riesgos
    .filter((r) => r.descripcion.trim())
    .map((r, i) => ({ id: `r${i + 1}`, descripcion: clip(r.descripcion, 1000), severidad: r.severidad, cita: cita(r.cita) }));

  const causasPropuestas: CausaPropuesta[] = [];
  const porTarjeta = new Set<string>();
  for (const c of salida.causasIncumplimiento) {
    if (!esCausaValida(c.causa)) continue;
    // Una tarjeta que el modelo inventó o que no está incumplida no recibe causa.
    const tarjetaId = c.tarjetaId && ctx.tarjetasIncumplidas.has(c.tarjetaId) ? c.tarjetaId : null;
    if (c.tarjetaId && !tarjetaId) continue;
    if (tarjetaId) {
      if (porTarjeta.has(tarjetaId)) continue;
      porTarjeta.add(tarjetaId);
    }
    causasPropuestas.push({
      id: `k${causasPropuestas.length + 1}`,
      tarjetaId,
      causa: c.causa,
      justificacion: c.justificacion ? clip(c.justificacion, 400) : null,
      cita: cita(c.cita),
    });
  }

  return {
    asistentes,
    acuerdos,
    compromisos,
    riesgos,
    causasPropuestas,
    noEncontrado: salida.noEncontrado.map((n) => clip(n, 300)).filter(Boolean).slice(0, 20),
    generadaConIA: true,
    editadaPorPersona: false,
  };
}

// ── Edición por la persona ───────────────────────────────────────────────────

const CitaEdicion = z
  .object({ segmento: z.number().int().min(1).max(100_000), cita: z.string().max(800) })
  .nullable();

const fechaOpcional = z
  .string()
  .nullable()
  .refine((v) => v === null || esFechaISO(v), "Fecha inválida (use AAAA-MM-DD).");

/** Cuerpo de PUT .../acta: el acta completa tal como la dejó la persona. */
export const ActaEdicionSchema = z.object({
  asistentes: z
    .array(z.object({ id: z.string().max(20).optional(), nombre: z.string().min(1).max(120), rol: z.string().max(120).nullable(), cita: CitaEdicion }))
    .max(60),
  acuerdos: z
    .array(z.object({ id: z.string().max(20).optional(), descripcion: z.string().min(1).max(1000), cita: CitaEdicion }))
    .max(80),
  compromisos: z
    .array(
      z.object({
        id: z.string().max(20).optional(),
        descripcion: z.string().min(1).max(1000),
        responsable: z.string().min(1).max(120),
        plazoTexto: z.string().max(120).nullable(),
        fechaCompromiso: fechaOpcional,
        cita: CitaEdicion,
      }),
    )
    .max(80),
  riesgos: z
    .array(
      z.object({
        id: z.string().max(20).optional(),
        descripcion: z.string().min(1).max(1000),
        severidad: z.enum(SEVERIDADES),
        cita: CitaEdicion,
      }),
    )
    .max(60),
  causasPropuestas: z
    .array(
      z.object({
        id: z.string().max(20).optional(),
        tarjetaId: z.string().max(80).nullable(),
        causa: z.enum(CAUSAS_INCUMPLIMIENTO),
        justificacion: z.string().max(400).nullable(),
        cita: CitaEdicion,
      }),
    )
    .max(60),
  noEncontrado: z.array(z.string().max(300)).max(20),
});
export type ActaEdicion = z.infer<typeof ActaEdicionSchema>;

/**
 * Ids estables de los ítems de una lista: se respetan los válidos y no
 * repetidos (un compromiso conserva su id, y con él su seguimiento) y los
 * demás reciben el siguiente libre.
 */
function asignarIds(prefijo: string, lista: readonly { id?: string }[]): string[] {
  const valido = (id?: string): id is string => !!id && /^[A-Za-z]{1,3}\d{1,4}$/.test(id);
  const usados = new Set<string>();
  const parciales = lista.map((x) => {
    if (valido(x.id) && !usados.has(x.id)) {
      usados.add(x.id);
      return x.id;
    }
    return undefined;
  });
  let n = 1;
  return parciales.map((id) => {
    if (id) return id;
    while (usados.has(`${prefijo}${n}`)) n++;
    usados.add(`${prefijo}${n}`);
    return `${prefijo}${n}`;
  });
}

/**
 * Convierte el acta editada en `Acta` guardable: reasigna ids faltantes o
 * repetidos y RE-VERIFICA todas las citas en el servidor. Lo que llega del
 * cliente como `verificada` jamás se toma en cuenta (el esquema ni lo admite).
 * Un ítem sin cita (agregado a mano) queda con `cita: null`.
 */
export function actaDesdeEdicion(e: ActaEdicion, segmentos: readonly Segmento[], previo: Acta | null): Acta {
  const verificar = crearVerificadorSegmentos(segmentos);
  const cita = (c: { segmento: number; cita: string } | null): CitaSegmento | null =>
    c && c.cita.trim() ? verificar(c.segmento, c.cita.trim()) : null;

  const idAs = asignarIds("as", e.asistentes);
  const idAc = asignarIds("ac", e.acuerdos);
  const idC = asignarIds("c", e.compromisos);
  const idR = asignarIds("r", e.riesgos);
  const idK = asignarIds("k", e.causasPropuestas);

  return {
    asistentes: e.asistentes.map((a, i) => ({ id: idAs[i], nombre: a.nombre.trim(), rol: a.rol?.trim() || null, cita: cita(a.cita) })),
    acuerdos: e.acuerdos.map((a, i) => ({ id: idAc[i], descripcion: a.descripcion.trim(), cita: cita(a.cita) })),
    compromisos: e.compromisos.map((c, i) => ({
      id: idC[i],
      descripcion: c.descripcion.trim(),
      responsable: c.responsable.trim(),
      plazoTexto: c.plazoTexto?.trim() || null,
      fechaCompromiso: c.fechaCompromiso,
      cita: cita(c.cita),
    })),
    riesgos: e.riesgos.map((r, i) => ({ id: idR[i], descripcion: r.descripcion.trim(), severidad: r.severidad, cita: cita(r.cita) })),
    causasPropuestas: e.causasPropuestas.map((k, i) => ({
      id: idK[i],
      tarjetaId: k.tarjetaId,
      causa: k.causa,
      justificacion: k.justificacion?.trim() || null,
      cita: cita(k.cita),
    })),
    noEncontrado: e.noEncontrado.map((n) => n.trim()).filter(Boolean),
    generadaConIA: previo?.generadaConIA ?? false,
    editadaPorPersona: true,
  };
}

// ── Utilidades sobre el acta ─────────────────────────────────────────────────

export function citasDelActa(acta: Acta): CitaSegmento[] {
  return [
    ...acta.asistentes.map((x) => x.cita),
    ...acta.acuerdos.map((x) => x.cita),
    ...acta.compromisos.map((x) => x.cita),
    ...acta.riesgos.map((x) => x.cita),
    ...acta.causasPropuestas.map((x) => x.cita),
  ].filter((c): c is CitaSegmento => c !== null);
}

export function resumenCitasActa(acta: Acta): {
  total: number;
  verificadas: number;
  noVerificadas: number;
  sinCita: number;
} {
  const citas = citasDelActa(acta);
  const r = resumirVerificacion(citas);
  const items =
    acta.asistentes.length + acta.acuerdos.length + acta.compromisos.length + acta.riesgos.length + acta.causasPropuestas.length;
  return { total: r.total, verificadas: r.verificadas, noVerificadas: r.noVerificadas, sinCita: items - citas.length };
}

/** Vuelve a verificar todas las citas (p. ej. al reemplazar la transcripción). */
export function reverificarActa(acta: Acta, segmentos: readonly Segmento[]): Acta {
  const verificar = crearVerificadorSegmentos(segmentos);
  const rev = (c: CitaSegmento | null) => (c ? verificar(c.segmento, c.cita) : null);
  return {
    ...acta,
    asistentes: acta.asistentes.map((x) => ({ ...x, cita: rev(x.cita) })),
    acuerdos: acta.acuerdos.map((x) => ({ ...x, cita: rev(x.cita) })),
    compromisos: acta.compromisos.map((x) => ({ ...x, cita: rev(x.cita) })),
    riesgos: acta.riesgos.map((x) => ({ ...x, cita: rev(x.cita) })),
    causasPropuestas: acta.causasPropuestas.map((x) => ({ ...x, cita: rev(x.cita) })),
  };
}

export function actaVacia(): Acta {
  return {
    asistentes: [],
    acuerdos: [],
    compromisos: [],
    riesgos: [],
    causasPropuestas: [],
    noEncontrado: [],
    generadaConIA: false,
    editadaPorPersona: false,
  };
}

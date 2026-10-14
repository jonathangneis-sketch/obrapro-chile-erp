/**
 * Parser de transcripciones: .txt, .vtt, .srt, texto pegado y (en docx.ts) .docx.
 *
 * Produce SEGMENTOS numerados desde 1 con marca de tiempo y hablante cuando la
 * fuente los trae. El número de segmento es el «número de página» que ve el
 * modelo y contra el que el servidor verifica cada cita, así que:
 *  - el texto de un segmento es SOLO lo que se dijo (sin hablante ni hora): el
 *    modelo no puede «citar» metadatos;
 *  - los segmentos son del tamaño de un párrafo (≈ ≤ 700 caracteres): lo bastante
 *    pequeños para que una cita apunte a un lugar concreto, y lo bastante grandes
 *    para que una frase no quede partida entre dos.
 *
 * No hay audio: este parser solo lee texto. Función pura y determinista.
 */

import type { FormatoTranscripcion, Segmento } from "./tipos";

/** Techo del texto de entrada que se intenta parsear (caracteres). */
export const MAX_CHARS_ENTRADA = 600_000;
/** Largo objetivo de un segmento al partir párrafos largos o fusionar cues. */
export const LARGO_SEGMENTO = 700;

export interface TranscripcionParseada {
  formato: FormatoTranscripcion;
  segmentos: Segmento[];
  hablantes: string[];
  /** Caracteres de habla (suma del texto de los segmentos). */
  caracteres: number;
  advertencias: string[];
}

// ── Utilidades ───────────────────────────────────────────────────────────────

const ENTIDADES: Record<string, string> = {
  "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'", "&nbsp;": " ",
};

function decodificar(t: string): string {
  return t.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => ENTIDADES[m] ?? m);
}

function colapsar(t: string): string {
  return t.replace(/[ \t ]+/g, " ").trim();
}

function normalizarSaltos(t: string): string {
  return t.replace(/^﻿/, "").replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
}

/** `1:05`, `01:05:09`, `00:01:05,200`, `00:01:05.200` → `HH:MM:SS`. */
export function normalizarHora(raw: string): string | undefined {
  const m = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})(?:[.,]\d{1,3})?$/.exec(raw.trim());
  if (!m) return undefined;
  const h = Number(m[1] ?? 0);
  const min = Number(m[2]);
  const s = Number(m[3]);
  if (min > 59 || s > 59) return undefined;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Parte un párrafo largo en trozos ≤ `max` cortando en fin de oración (o en espacio). */
export function partirTexto(texto: string, max = LARGO_SEGMENTO): string[] {
  if (texto.length <= max * 1.3) return [texto];
  const trozos: string[] = [];
  let resto = texto;
  while (resto.length > max * 1.3) {
    const ventana = resto.slice(0, Math.floor(max * 1.3));
    let corte = -1;
    for (const m of ventana.matchAll(/[.!?…]["»”)]?\s/g)) {
      if ((m.index ?? 0) + 1 >= max * 0.5) corte = (m.index ?? 0) + m[0].length;
      if (corte >= max) break;
    }
    if (corte <= 0) corte = ventana.lastIndexOf(" ");
    if (corte <= 0) corte = Math.floor(max * 1.3);
    trozos.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) trozos.push(resto);
  return trozos.filter(Boolean);
}

type Borrador = { inicio?: string; hablante?: string; texto: string };

function numerar(borradores: Borrador[]): Segmento[] {
  const out: Segmento[] = [];
  for (const b of borradores) {
    const texto = colapsar(b.texto);
    if (!texto) continue;
    for (const trozo of partirTexto(texto)) {
      out.push({
        n: out.length + 1,
        ...(b.inicio ? { inicio: b.inicio } : {}),
        ...(b.hablante ? { hablante: b.hablante } : {}),
        texto: trozo,
      });
    }
  }
  return out;
}

/** Une cues consecutivos del mismo hablante hasta ≈ LARGO_SEGMENTO caracteres. */
function fusionarCues(cues: Borrador[]): Borrador[] {
  const out: Borrador[] = [];
  for (const c of cues) {
    const ult = out[out.length - 1];
    if (ult && ult.hablante === c.hablante && ult.texto.length + c.texto.length + 1 <= LARGO_SEGMENTO) {
      ult.texto += ` ${c.texto}`;
    } else {
      out.push({ ...c });
    }
  }
  return out;
}

// ── VTT / SRT ────────────────────────────────────────────────────────────────

const LINEA_TIEMPO = /^\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*-->\s*((?:\d{1,3}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)/;

function quitarEtiquetas(t: string): string {
  return decodificar(t.replace(/<\/?[a-zA-Z][^>]*>/g, "").replace(/<\d{1,2}:\d{2}[^>]*>/g, "").replace(/\{\\[^}]*\}/g, ""));
}

function parsearCues(texto: string): Borrador[] {
  const crudos: { inicio?: string; vHablante?: string; limpio: string }[] = [];
  const bloques = texto.split(/\n{2,}/);
  for (const bloque of bloques) {
    const lineas = bloque.split("\n");
    const i = lineas.findIndex((l) => LINEA_TIEMPO.test(l));
    if (i < 0) continue; // WEBVTT, NOTE, STYLE, REGION…
    const m = LINEA_TIEMPO.exec(lineas[i])!;
    const cuerpo = lineas.slice(i + 1).join("\n");
    // <v Nombre>…</v> (WebVTT) antes de quitar las etiquetas
    const v = /<v(?:\.[^\s>]*)?\s+([^>]+)>/.exec(cuerpo);
    const limpio = colapsar(quitarEtiquetas(cuerpo.replace(/\n/g, " ")));
    if (!limpio) continue;
    crudos.push({ inicio: normalizarHora(m[1]), vHablante: v ? colapsar(decodificar(v[1])) : undefined, limpio });
  }

  // «Nombre: …» cuenta como hablante solo si se repite (≥ 2), igual que en .txt.
  const conteo = new Map<string, number>();
  for (const c of crudos) {
    const p = HABLANTE_PREFIJO.exec(c.limpio);
    if (!c.vHablante && p && palabras(p[1]) <= 5) conteo.set(p[1], (conteo.get(p[1]) ?? 0) + 1);
  }
  const esHablante = crearEsHablante(conteo);
  return crudos.map((c) => {
    if (c.vHablante) return { inicio: c.inicio, hablante: c.vHablante, texto: c.limpio };
    const p = HABLANTE_PREFIJO.exec(c.limpio);
    if (p && palabras(p[1]) <= 5 && esHablante(p[1])) {
      return { inicio: c.inicio, hablante: p[1], texto: p[2] };
    }
    return { inicio: c.inicio, texto: c.limpio };
  });
}

// ── TXT / pegado ─────────────────────────────────────────────────────────────

/** `[00:12:03] Juan Pérez: texto`, `(12:03) texto`, `00:12:03 Juan: texto`. */
const LINEA_CON_HORA = /^[[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*[-–—]?\s*(.*)$/;
/** Encabezado estilo Teams: `Juan Pérez   0:12` o `Juan Pérez 00:12:03` en su propia línea. */
const ENCABEZADO_TEAMS = /^([\p{L}][\p{L}.'’ -]{1,60}?)\s{1,}(\d{1,2}:\d{2}(?::\d{2})?)$/u;
const HABLANTE_PREFIJO = /^([A-ZÁÉÍÓÚÑ][\p{L}.'’-]*(?: [\p{L}.'’-]+){0,4})\s*:\s+(\S.*)$/u;

/** Etiquetas de encabezado de un acta, que NO son personas aunque terminen en «:». */
const NO_SON_HABLANTES = new Set([
  "acuerdo", "acuerdos", "importante", "nota", "notas", "tema", "temas", "tarea", "tareas", "compromiso",
  "compromisos", "pendiente", "pendientes", "riesgo", "riesgos", "conclusion", "conclusiones", "resumen",
  "agenda", "objetivo", "objetivos", "decision", "decisiones", "observacion", "observaciones", "asistentes",
  "puntos", "punto", "ojo", "atencion", "recordatorio", "fecha", "lugar", "hora", "responsable", "plazo",
  "pregunta", "respuesta", "propuesta", "problema", "solucion", "estado", "avance", "varios",
]);

function sinTildes(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * ¿«Nombre:» es un hablante? Sí si se repite (≥ 2). Si no se repite, solo
 * cuando el documento YA tiene hablantes que se repiten (es un diálogo) y la
 * etiqueta parece un nombre: «Ana: …» sí; «Importante: …» no.
 */
function crearEsHablante(conteo: ReadonlyMap<string, number>): (etiqueta: string) => boolean {
  const hayDialogo = [...conteo.values()].some((n) => n >= 2);
  return (etiqueta) => {
    if ((conteo.get(etiqueta) ?? 0) >= 2) return true;
    if (!hayDialogo) return false;
    const norm = sinTildes(etiqueta);
    return !NO_SON_HABLANTES.has(norm) && !etiqueta.split(" ").some((w) => NO_SON_HABLANTES.has(sinTildes(w)));
  };
}

function palabras(t: string): number {
  return t.split(/\s+/).filter(Boolean).length;
}

function parsearTexto(texto: string): Borrador[] {
  const lineas = texto.split("\n").map((l) => l.replace(/\s+$/, ""));

  // Etiquetas «Nombre:» que cuentan como hablante: las que se repiten (≥ 2) —
  // «Importante: …» una sola vez es una frase, no una persona.
  const conteo = new Map<string, number>();
  for (const l of lineas) {
    const sinHora = LINEA_CON_HORA.exec(l.trim())?.[2] ?? l.trim();
    const m = HABLANTE_PREFIJO.exec(sinHora);
    if (m && palabras(m[1]) <= 5) conteo.set(m[1], (conteo.get(m[1]) ?? 0) + 1);
  }
  const esHablante = crearEsHablante(conteo);

  const out: Borrador[] = [];
  let actual: Borrador | null = null;
  const cerrar = () => {
    if (actual && actual.texto.trim()) out.push(actual);
    actual = null;
  };

  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i].trim();
    if (!l) {
      cerrar();
      continue;
    }
    // Teams: nombre + hora, y el habla en las líneas siguientes
    const t = ENCABEZADO_TEAMS.exec(l);
    if (t && palabras(t[1]) <= 6) {
      const sig = lineas.slice(i + 1).find((x) => x.trim());
      if (sig && !ENCABEZADO_TEAMS.test(sig.trim())) {
        cerrar();
        actual = { inicio: normalizarHora(t[2]), hablante: colapsar(t[1]), texto: "" };
        continue;
      }
    }
    const h = LINEA_CON_HORA.exec(l);
    if (h && normalizarHora(h[1])) {
      cerrar();
      let resto = h[2];
      let hablante: string | undefined;
      const p = HABLANTE_PREFIJO.exec(resto);
      if (p && palabras(p[1]) <= 5) {
        hablante = p[1];
        resto = p[2];
      }
      actual = { inicio: normalizarHora(h[1]), hablante, texto: resto };
      continue;
    }
    const p = HABLANTE_PREFIJO.exec(l);
    if (p && palabras(p[1]) <= 5 && esHablante(p[1])) {
      cerrar();
      actual = { hablante: p[1], texto: p[2] };
      continue;
    }
    if (actual) actual.texto += ` ${l}`;
    else actual = { texto: l };
  }
  cerrar();
  return out;
}

// ── API ──────────────────────────────────────────────────────────────────────

/** Deduce el formato por contenido y, si hace falta, por la extensión. */
export function detectarFormato(texto: string, nombreArchivo?: string): "vtt" | "srt" | "txt" {
  const t = normalizarSaltos(texto).trimStart();
  if (/^WEBVTT/i.test(t)) return "vtt";
  if (/^\d+\s*\n\s*\d{1,2}:\d{2}:\d{2},\d{3}\s*-->/.test(t)) return "srt";
  const ext = nombreArchivo?.toLowerCase().split(".").pop();
  if (ext === "vtt" && LINEA_TIEMPO.test(t.split("\n").find((l) => l.includes("-->")) ?? "")) return "vtt";
  if (ext === "srt" && LINEA_TIEMPO.test(t.split("\n").find((l) => l.includes("-->")) ?? "")) return "srt";
  return "txt";
}

export function parsearTranscripcion(
  entrada: string,
  opciones: { formato?: FormatoTranscripcion; nombreArchivo?: string } = {},
): TranscripcionParseada {
  const advertencias: string[] = [];
  let texto = normalizarSaltos(entrada);
  if (texto.length > MAX_CHARS_ENTRADA) {
    texto = texto.slice(0, MAX_CHARS_ENTRADA);
    advertencias.push("El texto superaba el máximo y se cortó; sube la transcripción por partes.");
  }
  const declarado = opciones.formato;
  const detectado = detectarFormato(texto, opciones.nombreArchivo);
  // El contenido manda sobre la extensión declarada (un .txt con cues es VTT/SRT).
  const formato: FormatoTranscripcion =
    declarado === "pegado" || declarado === "docx" ? declarado : detectado;

  let borradores: Borrador[];
  if (detectado === "vtt" || detectado === "srt") {
    // Aunque el usuario lo haya pegado, si tiene la estructura de cues se lee como cues.
    borradores = fusionarCues(parsearCues(texto));
  } else {
    borradores = parsearTexto(texto);
  }

  const segmentos = numerar(borradores);
  if (segmentos.length === 0 && texto.trim()) {
    advertencias.push("No se reconoció texto hablado en el contenido.");
  }
  const hablantes = [...new Set(segmentos.map((s) => s.hablante).filter((h): h is string => !!h))];
  if (segmentos.length > 0 && hablantes.length === 0) {
    advertencias.push("No se identificaron hablantes: el acta no podrá atribuir con certeza quién dijo cada cosa.");
  }
  return {
    formato,
    segmentos,
    hablantes,
    caracteres: segmentos.reduce((s, x) => s + x.texto.length, 0),
    advertencias,
  };
}

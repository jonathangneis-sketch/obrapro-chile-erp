/**
 * ObraPro Chile — Presentación de citas (pura, segura para el cliente).
 *
 * Lo que la UI muestra de una cita y por qué. Regla: una cita NO verificada
 * se muestra siempre, marcada, con la razón; jamás se oculta ni se presenta
 * como cierta.
 */

import type { CitaVerificada, MotivoNoVerificada } from "@/lib/ai/asistentes/citas";

const MOTIVOS: Record<MotivoNoVerificada, string> = {
  vacia: "La cita está vacía.",
  trivial: "La cita es demasiado corta para comprobarla.",
  documento_inexistente: "El documento citado no está entre los consultados.",
  pagina_inexistente: "La página citada no existe en el documento.",
  no_aparece: "Este texto no aparece en la página citada.",
  otra_pagina: "Este texto no está en la página citada.",
  negacion_omitida: "La cita omite una negación del texto original.",
};

/** Razón legible de por qué una cita no se pudo verificar (`null` si está verificada). */
export function razonNoVerificada(c: Pick<CitaVerificada, "verificada" | "motivo" | "paginaEncontrada">): string | null {
  if (c.verificada) return null;
  const base = MOTIVOS[c.motivo ?? "no_aparece"];
  if (c.motivo === "otra_pagina" && c.paginaEncontrada) {
    return `${base} Aparece en la página ${c.paginaEncontrada}.`;
  }
  return base;
}

/** Lo que se muestra entre comillas: el texto REAL del documento si se verificó; si no, lo que dijo el asistente. */
export function textoParaMostrar(c: Pick<CitaVerificada, "verificada" | "extracto" | "cita">): string {
  return c.verificada && c.extracto ? c.extracto : c.cita;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Ubica `extracto` dentro del texto de la página (tolerando saltos de línea y
 * espacios distintos) para resaltarlo. `null` si no se encuentra exacto.
 */
export function localizarExtracto(texto: string, extracto: string): { inicio: number; fin: number } | null {
  const palabras = extracto.replace(/…$/, "").trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return null;
  try {
    const m = new RegExp(palabras.map(escapar).join("\\s+"), "i").exec(texto);
    return m ? { inicio: m.index, fin: m.index + m[0].length } : null;
  } catch {
    return null;
  }
}

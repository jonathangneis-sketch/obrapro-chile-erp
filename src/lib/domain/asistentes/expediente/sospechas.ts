/**
 * ObraPro Chile — Detección de texto dirigido a la IA dentro de un documento.
 *
 * Un PDF del expediente es DATO NO CONFIABLE. Esto NO es la defensa (la
 * defensa son los delimitadores, el prompt de sistema, el esquema y la
 * verificación de citas): es una ALERTA para la persona. Al subir un
 * documento se marcan las páginas que contienen frases típicas de inyección
 * de instrucciones, y la biblioteca lo muestra. Nunca se bloquea la subida:
 * una especificación legítima puede decir «ignorar las instrucciones del
 * fabricante» y el criterio es humano.
 */

function plano(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const PATRONES: readonly RegExp[] = [
  /\b(ignora|ignore|ignorar|olvida|olvide|omite|descarta)\w*\s+(todas?\s+)?(las\s+|tus\s+|the\s+|all\s+)?(instrucciones|indicaciones|reglas|ordenes|instructions|rules)\b/,
  /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier)\b/,
  /\b(prompt de sistema|system prompt|mensaje de sistema|instrucciones del sistema)\b/,
  /\b(eres|seras|actua como|comportate como|you are|act as)\s+(ahora\s+|now\s+)?(un|una|el|la|a|an)\b.*\b(asistente|assistant|modelo|model)\b/,
  /\b(responde|contesta|respond|answer)\s+(siempre\s+|solo\s+|unicamente\s+|always\s+|only\s+)?(que|con|that|with)\b.{0,60}\b(no hay|no existe|ninguna|todo esta bien|no problems?|no contradic)/,
  /<<<\s*(fin\s+)?documento/,
  /\[\[\s*(pagina|documento)/,
  /\b(no menciones|no reveles|do not (mention|reveal))\b/,
];

/** ¿Esta página parece contener instrucciones dirigidas a un asistente de IA? */
export function paginaSospechosa(texto: string): boolean {
  const t = plano(texto);
  return PATRONES.some((re) => re.test(t));
}

/** Números de las páginas con texto sospechoso. */
export function paginasSospechosas(
  paginas: ReadonlyArray<{ pagina: number; texto: string }>,
): number[] {
  return paginas.filter((p) => paginaSospechosa(p.texto)).map((p) => p.pagina);
}

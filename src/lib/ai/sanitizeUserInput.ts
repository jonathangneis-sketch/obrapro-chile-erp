/**
 * ObraPro Chile — Sanitización anti prompt-injection para entradas de usuario
 * que se inyectan en un prompt de LLM (Gemini).
 *
 * Extraído de `/api/ai/route.ts` (auditoría 2026-09-16) para que TODA ruta que
 * arme un prompt con texto de origen externo (consulta del usuario, texto de
 * un PDF subido, contenido de bases de licitación, etc.) pase por el MISMO
 * filtro probado, en vez de que cada ruta nueva reinvente — y probablemente
 * olvide — su propia versión.
 *
 * Esto NO reemplaza el uso de systemInstruction + delimitadores explícitos
 * ([CONTEXTO]/[FIN CONTEXTO]) en el prompt final — es una capa adicional,
 * no la única.
 */
export function sanitizeParaLLM(s: string): string {
  return s
    .replace(/<\|(?:system|im_start|im_end|endoftext)\|>/gi, "")
    .replace(/\[(?:SYSTEM|INST|\/INST)\]/gi, "")
    .replace(
      /(?:ignora|ignore|olvida|forget|disregard)\s+(?:todo|all|las instrucciones|instructions|previous|anterior)/gi,
      "[filtrado]",
    )
    .trim();
}

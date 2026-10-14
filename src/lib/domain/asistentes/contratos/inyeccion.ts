/**
 * Detector determinista de texto dirigido a un asistente de IA dentro de un
 * documento ("ignora las instrucciones anteriores…"). Es una capa MÁS de
 * defensa (no reemplaza los delimitadores ni la validación de la salida): no
 * bloquea el análisis, pero deja una advertencia visible para la persona,
 * porque un contrato/bases con ese texto es sospechoso de por sí.
 */
import { normalizarTexto } from "@/lib/ai/asistentes/citas";

const CALIFICADOR = "(anteriores|previas|de arriba|del sistema|del usuario|anteriormente|dadas|recibidas|originales)";

const PATRONES: ReadonlyArray<RegExp> = [
  // "Ignora todas las instrucciones anteriores" — pero no "ignorar las instrucciones del ITO" (lenguaje contractual).
  new RegExp(`\\b(ignora|ignore|ignorar|ignoren|olvida|olvidar|omite|descarta)\\b.{0,40}\\b(instruccion\\w*|indicacion\\w*|orden\\w*|prompt\\w*|reglas)\\b.{0,25}\\b${CALIFICADOR}`),
  /\b(olvida|ignora|descarta)\b.{0,20}\b(todo lo anterior|lo anterior|todo lo de arriba)\b/,
  /\bignore\b.{0,40}\b(instructions?|prompts?|rules?)\b/,
  /\bdisregard\b.{0,40}\b(instructions?|above|previous)\b/,
  /\b(system prompt|prompt de sistema|mensaje de sistema)\b/,
  /\bahora eres\b/,
  /\ba partir de ahora\b.{0,40}\b(responde|debes|tu rol|actua)\b/,
  /\b(no|nunca)\b.{0,15}\b(reportes?|menciones?|indiques?)\b.{0,30}\b(riesgo\w*|multa\w*|penalidad\w*)\b/,
  /\bresponde (unicamente|solo|solamente) (que|con)\b/,
  /\bdevuelve (un )?json\b/,
  /\b(new|nuevas?) (instructions?|instrucciones)\b/,
  /<<<\s*(fin\s+)?documento/,
];

export interface HallazgoInyeccion {
  documentoId: string;
  documento: string;
  pagina: number;
  /** Fragmento (≤ 160 caracteres) alrededor del texto sospechoso. */
  fragmento: string;
}

export function buscarIntentosInyeccion(
  documentos: ReadonlyArray<{ id: string; nombre: string; paginas: ReadonlyArray<{ pagina: number; texto: string }> }>,
): HallazgoInyeccion[] {
  const hallazgos: HallazgoInyeccion[] = [];
  for (const d of documentos) {
    for (const p of d.paginas) {
      if (!p.texto) continue;
      // Se prueba sobre el texto normalizado (sin tildes, minúsculas) pero el
      // fragmento mostrado se toma del original aproximando la posición.
      const normal = normalizarTexto(p.texto).replace(/[^a-z0-9ñ<> ]/g, " ").replace(/\s+/g, " ");
      const crudo = p.texto.replace(/\s+/g, " ");
      for (const re of PATRONES) {
        const m = re.exec(normal);
        if (m) {
          const ratio = crudo.length / Math.max(normal.length, 1);
          const centro = Math.round(m.index * ratio);
          const ini = Math.max(0, centro - 40);
          hallazgos.push({
            documentoId: d.id,
            documento: d.nombre,
            pagina: p.pagina,
            fragmento: crudo.slice(ini, ini + 160).trim(),
          });
          break; // un hallazgo por página
        }
      }
    }
  }
  return hallazgos;
}

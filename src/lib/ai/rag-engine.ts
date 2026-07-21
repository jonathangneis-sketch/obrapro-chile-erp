// ENGINEERING_PROMPTS imported only when needed
// import { ENGINEERING_PROMPTS } from './prompts';

/**
 * ESTUDIOS MPV — MOTOR RAG NORMATIVO
 * Orquestador de consultas semánticas sobre OGUC, RIC y RIDDA.
 */

export interface RAGResponse {
  answer: string;
  sources: { doc: string; section: string; content: string }[];
  confidence: number;
  implemented: boolean;
}

export class RAGEngine {
  private static instance: RAGEngine;

  private constructor() {}

  public static getInstance(): RAGEngine {
    if (!RAGEngine.instance) {
      RAGEngine.instance = new RAGEngine();
    }
    return RAGEngine.instance;
  }

  /**
   * Consulta normativa transversal (RAG)
   *
   * ⚠ HALLAZGO CRÍTICO (jul-2026): esta función NUNCA consultó una base de
   * datos vectorial ni un LLM real — devolvía siempre las mismas 2 fuentes
   * hardcodeadas (OGUC Art. 4.1.10 / RIC Pliego 04) y una `confidence: 0.92`
   * fija, sin importar la consulta. El endpoint que la expone
   * (src/app/api/ai/audit/route.ts) es real, con auth + rate limiting, y
   * traducía esa confianza fija en `complianceStatus: "VALIDADO"` — es decir,
   * podía devolver una validación normativa "aprobada" 100% fabricada. No se
   * encontró ningún llamador en la UI (feature no conectada a ninguna
   * pantalla), pero al ser un endpoint productivo se corrige para no fabricar
   * datos: devuelve honestamente que el motor RAG no está implementado en vez
   * de simular una respuesta con apariencia de análisis real. Implementar
   * cuando exista integración real con un vector DB + LLM (ver también
   * licitacion/auditor-ia, con el mismo problema, corregido en la misma
   * auditoría).
   */
  async queryNormativa(
    query: string,
    domain: "OGUC" | "RIC" | "RIDDA" | "ALL" = "ALL",
  ): Promise<RAGResponse> {
    console.log(`[RAG] Consulta recibida (motor no implementado): dominio ${domain}: ${query}`);

    return {
      answer:
        "El motor de auditoría normativa por IA (RAG) todavía no está " +
        "implementado — no hay integración real con base de datos vectorial " +
        "ni LLM conectados. Esta respuesta no fue generada a partir de un " +
        "análisis real de la normativa.",
      sources: [],
      confidence: 0,
      implemented: false,
    };
  }

  /**
   * Auditoría automática de entidades BIM vs Normativa
   */
  async auditBIMEntity(entity: {
    ifcTag: string;
    tdi: Record<string, unknown>;
  }): Promise<RAGResponse> {
    const prompt = `Analiza la entidad BIM ${entity.ifcTag} con propiedades ${JSON.stringify(entity.tdi)} bajo la normativa chilena.`;
    return this.queryNormativa(prompt, "ALL");
  }
}

export const ragEngine = RAGEngine.getInstance();

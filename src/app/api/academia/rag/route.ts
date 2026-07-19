import { NextResponse } from "next/server";

/**
 * POST /api/academia/rag
 *
 * ⚠️  FEATURE EN CONSTRUCCIÓN — No disponible en esta versión.
 *
 * El motor RAG normativo (consultas semánticas sobre OGUC/RIC/RIDDA) requiere
 * un pipeline de embeddings real (pgvector + textos oficiales indexados) que
 * aún no está implementado. La versión anterior retornaba respuestas simuladas
 * que podían confundirse con citas normativas reales — esto es inaceptable en
 * un dominio técnico con implicancias legales y de seguridad estructural.
 *
 * Reactivar solo cuando exista:
 *  1. Pipeline de embeddings sobre textos OGUC/RIC/RIDDA verificados
 *  2. Citas con número de artículo y texto literal de la norma
 *  3. Indicador visible de "fuente: norma oficial" en la UI
 */
export async function POST() {
  return NextResponse.json(
    {
      error: "RAG normativo no disponible",
      message:
        "El asistente de consulta normativa está en construcción. " +
        "Próximamente podrás consultar el RIC, RIDDA y OGUC directamente desde ObraPro.",
      code: "FEATURE_UNAVAILABLE",
    },
    { status: 503 },
  );
}

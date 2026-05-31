import { NextRequest, NextResponse } from 'next/server';
import { ragEngine } from '@/lib/ai/rag-engine';
import { ENGINEERING_PROMPTS } from '@/lib/ai/prompts';

/**
 * API ENDPOINT: AUDITORÍA TÉCNICA IA
 * Recibe un contexto de proyecto o documento y devuelve un análisis normativo.
 */

export async function POST(req: NextRequest) {
  try {
    const { content, domain, projectContext } = await req.json();

    if (!content) {
      return NextResponse.json({ error: 'Contenido no proporcionado' }, { status: 400 });
    }

    console.log(`[API Audit] Iniciando auditoría para dominio: ${domain || 'General'}`);

    // En un escenario real, aquí se procesaría el PDF con Docling/OCR
    // y luego se consultaría el RAG Engine.
    
    const analysis = await ragEngine.queryNormativa(content, domain || 'ALL');

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      analysis: {
        ...analysis,
        summary: `Se ha analizado el documento bajo la normativa ${domain || 'chilena vigente'}.`,
        complianceStatus: analysis.confidence > 0.8 ? 'VALIDADO' : 'REQUIERE REVISIÓN HUMANA'
      },
      context: projectContext || {}
    });
  } catch (error) {
    console.error('[API Audit Error]', error);
    return NextResponse.json({ error: 'Error interno en el motor de auditoría' }, { status: 500 });
  }
}

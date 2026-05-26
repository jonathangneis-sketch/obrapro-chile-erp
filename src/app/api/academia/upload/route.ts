import { NextRequest, NextResponse } from "next/server";

/**
 * API UPLOAD HANDLER (DMS)
 * Recibe archivos mediante FormData, lee sus bytes y simula la ingesta.
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    
    if (!file) {
      return NextResponse.json(
        { error: "No se proporcionó ningún archivo para subir." },
        { status: 400 }
      );
    }

    // Leemos los bytes del archivo para simular procesamiento e ingesta reales
    const _bytes = await file.arrayBuffer();

    return NextResponse.json({
      success: true,
      fileName: file.name,
      size: file.size,
      type: file.type,
      url: `/uploads/simulated_${Date.now()}_${encodeURIComponent(file.name)}`
    });
  } catch (error) {
    console.error("[Upload API Error]:", error);
    return NextResponse.json(
      { error: "Error interno al procesar la subida del documento." },
      { status: 500 }
    );
  }
}

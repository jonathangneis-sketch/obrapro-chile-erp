import { NextResponse } from "next/server";
import { mercadoPublicoService } from "@/lib/services/mercadoPublicoService";
import { licitacionRepository } from "@/lib/repositories/LicitacionRepository";
import type { MPLicitacionItem, OportunidadLicitacion, TipoLicitacion } from "@/lib/domain/licitaciones/LicitacionTypes";

export const maxDuration = 60; // Max execution time para este endpoint en Vercel (Cron)

export async function GET(request: Request) {
  try {
    // 1. Obtener licitaciones activas/publicadas desde MP API
    console.log("CRON: Iniciando sincronización de Licitaciones desde Mercado Público...");
    const rawLicitaciones = await mercadoPublicoService.fetchLicitacionesActivas("publicada");

    if (!rawLicitaciones || rawLicitaciones.length === 0) {
      return NextResponse.json({ success: true, inserted: 0, message: "No hay licitaciones nuevas." });
    }

    // 2. Normalización de Datos y Match Score
    const oportunidades: OportunidadLicitacion[] = rawLicitaciones.map((item: MPLicitacionItem) => {
      
      // Match Score Básico (MVP): Si el objeto contiene "reparación", "construcción", "asfalto"
      // esto en la fase 1 se mejorará para compararse con la Ficha de Empresa real
      let score = 0;
      const lowerObjeto = item.Nombre.toLowerCase();
      if (lowerObjeto.includes("construcción") || lowerObjeto.includes("obra") || lowerObjeto.includes("reparación") || lowerObjeto.includes("asfalto")) {
        score += 80;
      } else {
        score += 20; // Default base
      }

      // Parse Tipo (L1, LE, LP) desde el CodigoExterno (ej: 1055-3-L126)
      const tipoParseado = item.CodigoExterno.split("-")[2]?.substring(0, 2).toUpperCase() || "Otro";
      const tipoF: TipoLicitacion = ["L1", "LE", "LP", "LR", "LS"].includes(tipoParseado) 
        ? tipoParseado as TipoLicitacion 
        : "Otro";

      return {
        id: item.CodigoExterno, // Usamos el código de licitación como PK
        codigoLicitacion: item.CodigoExterno,
        organismo: item.Comprador?.NombreOrganismo || "Desconocido",
        objeto: item.Nombre,
        tipo: tipoF,
        monto: item.MontoEstimado || 0,
        region: item.Comprador?.RegionUnidad || "No definida",
        fechaCierre: item.FechaCierre || new Date().toISOString(),
        estado: "Publicada",
        matchScore: score,
        fuente: "Licitaciones",
        etapaLocal: "Prospecto", // Todas nacen como Prospecto en el Pipeline
        createdAt: new Date().toISOString()
      };
    });

    // 3. Inyección a Firestore (Batch)
    console.log(`CRON: Inyectando ${oportunidades.length} licitaciones normalizadas a Firestore...`);
    const insertedCount = await licitacionRepository.upsertOportunidades(oportunidades);

    return NextResponse.json({ 
      success: true, 
      inserted: insertedCount,
      message: `Sincronización exitosa. Insertadas/Actualizadas: ${insertedCount}`
    });

  } catch (error: any) {
    console.error("Error en CRON Licitaciones:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

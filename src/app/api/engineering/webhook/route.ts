import { NextResponse } from "next/server";
import { EngineeringUpdatePayload, AlertaPresupuesto } from "@/types/engineering/alerts";
import { v4 as uuidv4 } from "uuid";

// Simulamos una base de datos de alertas en memoria para este ejemplo
const alertasDb: AlertaPresupuesto[] = [];

export async function POST(req: Request) {
  try {
    const payload: EngineeringUpdatePayload = await req.json();

    console.log(`[Webhook] Recepción de evento de Ingeniería: ${payload.disciplina} para Proyecto: ${payload.projectId}`);

    // Si la actualización incluye una alerta crítica, la capturamos y la ruteamos al presupuesto
    if (payload.isCriticalAlert) {
      const nuevaAlerta: AlertaPresupuesto = {
        id_alerta: uuidv4(),
        id_proyecto: payload.projectId,
        origen: payload.disciplina as "SANITARIO" | "ELECTRICO" | "SUELOS",
        mensaje_tecnico: payload.alertMessage || "Alerta técnica sin mensaje.",
        impacto_costo: payload.impactLevel || "DESCONOCIDO",
        estado_resolucion: "PENDIENTE",
        fecha_creacion: new Date().toISOString(),
      };

      // Aquí insertaríamos en la base de datos real (ej: Firestore o Postgres via Prisma)
      alertasDb.push(nuevaAlerta);

      console.error(`[CRÍTICO] Alerta inyectada a Presupuesto:`, nuevaAlerta);

      return NextResponse.json(
        { 
          success: true, 
          message: "Parámetros actualizados y alerta crítica disparada al departamento de presupuestos.", 
          alerta_generada: nuevaAlerta 
        },
        { status: 201 }
      );
    }

    // Flujo normal sin alertas críticas
    return NextResponse.json(
      { 
        success: true, 
        message: "Parámetros técnicos actualizados sin impacto presupuestario." 
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("[Webhook Error] Falla al procesar evento de ingeniería:", error);
    return NextResponse.json({ success: false, error: "Bad Request" }, { status: 400 });
  }
}

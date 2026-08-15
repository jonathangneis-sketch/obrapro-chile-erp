import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    // Se espera recibir un array de { id, nombre, email, etc. }
    const { trabajadores } = await request.json();

    if (!trabajadores || !Array.isArray(trabajadores)) {
      return NextResponse.json(
        { success: false, error: "Formato inválido. Se espera un array de trabajadores." },
        { status: 400 }
      );
    }

    // Emulación del envío masivo de correos para el MVP
    console.log(`[API RRHH] Iniciando proceso de notificación masiva para ${trabajadores.length} trabajadores...`);
    
    trabajadores.forEach((t: any) => {
      console.log(`[API RRHH] 📧 Simulación de correo enviado a ${t.nombre} (${t.rut})`);
      console.log(`   Asunto: Tu liquidación mensual ya está disponible`);
      console.log(`   Cuerpo: "Hola ${t.nombre}, tu liquidación ya está disponible en el Portal del Trabajador. Ingresa a https://obrapro.cl/portal para revisarla y firmarla conforme."`);
    });

    return NextResponse.json({
      success: true,
      message: `Se notificó exitosamente a ${trabajadores.length} trabajadores.`,
      notificados: trabajadores.length
    });
  } catch (error) {
    console.error("[API RRHH] Error en endpoint notificar:", error);
    return NextResponse.json(
      { success: false, error: "Error interno al enviar notificaciones" },
      { status: 500 }
    );
  }
}

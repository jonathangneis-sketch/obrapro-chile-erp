import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const data = await req.json();

    // Reemplaza esta URL con el Webhook real de tu instancia de n8n
    // Lo ideal es tenerlo en las variables de entorno: process.env.N8N_WEBHOOK_URL
    const N8N_URL = process.env.N8N_WEBHOOK_URL || "https://tu-instancia-n8n.com/webhook/obrapro-cubicacion";

    if (!process.env.N8N_WEBHOOK_URL) {
      console.warn("⚠️ N8N_WEBHOOK_URL no está definido en .env.local. Simulando envío a n8n para pruebas.");
      // Simulación exitosa para que el frontend no falle si aún no configuran n8n
      return NextResponse.json({ success: true, message: "Simulación de webhook exitosa", simulated: true });
    }

    const response = await fetch(N8N_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "ObraPro Enterprise OS",
        event: "cubicacion_exportada",
        data: data
      }),
    });

    if (!response.ok) {
      throw new Error(`n8n respondió con estado: ${response.status}`);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error al enviar a n8n:", error.message);
    return NextResponse.json(
      { success: false, error: "Fallo la comunicación con n8n" },
      { status: 500 }
    );
  }
}

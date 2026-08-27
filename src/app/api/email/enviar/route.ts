import { NextResponse } from 'next/server';
import { Resend } from 'resend';

// const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: Request) {
  try {
    const { email, propuestaId, pdfUrl } = await request.json();

    if (!email) {
      return NextResponse.json({ error: "Email destinatario requerido" }, { status: 400 });
    }

    /*
    const { data, error } = await resend.emails.send({
      from: 'OBRAPro Cotizaciones <cotizaciones@obrapro.cl>',
      to: [email],
      subject: `Nueva Propuesta Comercial - Cotización #${propuestaId}`,
      html: `<p>Estimado cliente, adjuntamos la propuesta comercial solicitada.</p>`,
      attachments: [{ filename: 'propuesta.pdf', path: pdfUrl }]
    });
    */

    // Simulación de envío exitoso
    await new Promise(resolve => setTimeout(resolve, 1000));

    return NextResponse.json({ 
      success: true, 
      message: "Email enviado a " + email 
    });

  } catch (error) {
    console.error("Error enviando email:", error);
    return NextResponse.json({ error: "Error al enviar correo" }, { status: 500 });
  }
}

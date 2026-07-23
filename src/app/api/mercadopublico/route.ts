import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('fecha'); // Expects DDMMYYYY format
    const ticket = process.env.MERCADO_PUBLICO_TICKET;

    if (!ticket) {
      return NextResponse.json(
        { error: 'TICKET_MISSING', message: 'Falta configurar el TICKET de Mercado Público en las variables de entorno (.env.local)' },
        { status: 500 }
      );
    }

    if (!date) {
      return NextResponse.json({ error: 'BAD_REQUEST', message: 'Falta el parámetro de fecha' }, { status: 400 });
    }

    const apiUrl = `http://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?fecha=${date}&ticket=${ticket}`;
    
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API respondió con estado ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error fetching from Mercado Publico API:', error);
    return NextResponse.json(
      { error: 'API_ERROR', message: error.message || 'Error desconocido al conectar con Mercado Público' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, values } = body;

    // Simulate validation based on integration ID
    if (id === "sii-dte") {
      if (!values.rutEmpresa || !values.ambiente) {
        return NextResponse.json(
          { error: "Faltan parámetros clave (RUT o Ambiente)" },
          { status: 400 },
        );
      }

      // Simular verificación de CAF y Certificado
      await new Promise((r) => setTimeout(r, 1500)); // Delay para simular red

      return NextResponse.json({
        success: true,
        message: `Conectado exitosamente al SII (${values.ambiente.toUpperCase()}). Empresa: ${values.razonSocial || "N/A"}`,
      });
    }

    if (id === "previred") {
      if (!values.rutEmpresa) {
        return NextResponse.json(
          { error: "Falta RUT de la empresa" },
          { status: 400 },
        );
      }
      await new Promise((r) => setTimeout(r, 1000));
      return NextResponse.json({
        success: true,
        message: `Validado con Previred para Mutual: ${values.mutual || "N/A"}`,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Validación genérica completada.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Error de servidor al validar la integración" },
      { status: 500 },
    );
  }
}

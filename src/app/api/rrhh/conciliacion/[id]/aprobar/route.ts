import { NextResponse } from "next/server";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { verificarSesionStaff } from "@/lib/auth/apiSession";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const params = await context.params;
    const authResult = await verificarSesionStaff(req);
    if (!authResult.ok) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const auth = authResult.sesion;

    const body = await req.json();
    const { estado, horasAprobadas } = body;

    if (estado !== "aprobado" && estado !== "rechazado") {
      return NextResponse.json({ error: "Estado inválido" }, { status: 400 });
    }

    // Actualizar el estado de horas extras en el resumen
    await asistenciaRepository.actualizarEstadoHorasExtra(
      auth.organizationId,
      params.id,
      estado,
      Number(horasAprobadas) || 0
    );

    return NextResponse.json({ success: true, estado, horasAprobadas });
  } catch (error: any) {
    console.error(`Error POST /api/rrhh/conciliacion/aprobar:`, error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

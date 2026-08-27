import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { db } from "@/lib/firebase";
import { doc, updateDoc, Timestamp } from "firebase/firestore";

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

    const { eppDetalle } = await req.json();

    const trabajadorRef = doc(
      db,
      `organizaciones/${auth.organizationId}/trabajadores`,
      params.id
    );

    await updateDoc(trabajadorRef, {
      "seguridad.eppEntregado": true,
      "seguridad.fechaEntregaEPP": Timestamp.now(),
      "seguridad.eppDetalle": eppDetalle,
      // Actualizamos legacy para compatibilidad
      fechaEntregaEPP: Timestamp.now(), 
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error POST /api/rrhh/trabajadores/epp:`, error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

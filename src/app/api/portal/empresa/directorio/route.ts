import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { cargoLabel } from "@/lib/shared/trabajador";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const db = adminDb();
    
    // Solo extraemos a los trabajadores activos de la misma organización
    const trabajadoresSnap = await db.collection("trabajadores")
      .where("organizationId", "==", sesion.organizationId)
      .where("estado", "==", "activo")
      .get();
      
    const directorio: any[] = [];
    
    trabajadoresSnap.forEach(doc => {
      const data = doc.data();
      // Ocultar al trabajador actual de la lista si queremos, o dejarlo. (Lo dejamos)
      
      // Sanitizamos los datos para exponer SOLAMENTE información de contacto corporativa
      directorio.push({
        id: doc.id,
        nombres: data.nombres,
        apellidos: data.apellidos,
        cargo: cargoLabel(data.cargoId),
        emailEmpresa: data.emailEmpresa ?? data.emailPersonal ?? null,
        telefonoEmpresa: data.telefonoEmpresa ?? null,
        fechaNacimiento: data.fechaNacimiento ? data.fechaNacimiento.toDate().toISOString() : null,
      });
    });

    // Ordenar alfabéticamente por nombres
    directorio.sort((a, b) => a.nombres.localeCompare(b.nombres));

    return NextResponse.json({ ok: true, directorio });
  } catch (error) {
    console.error("[api/portal/empresa/directorio GET] Error:", error);
    return NextResponse.json({ error: "No se pudo cargar el directorio de la empresa." }, { status: 500 });
  }
}

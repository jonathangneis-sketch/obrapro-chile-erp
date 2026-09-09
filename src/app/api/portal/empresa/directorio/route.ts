import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { cargoLabel } from "@/lib/shared/trabajador";

export const runtime = "nodejs";

/**
 * Convierte un valor de Firestore que puede ser un Timestamp, una string o
 * null/undefined a una ISO string. Nunca lanza — si el valor es inesperado
 * devuelve null para no reventar toda la petición.
 */
function toDateISO(value: unknown): string | null {
  if (!value) return null;
  try {
    // Firestore Admin SDK devuelve Timestamps con .toDate()
    const ts = value as { toDate?: () => Date };
    if (typeof ts.toDate === "function") return ts.toDate().toISOString();
    // Si ya es string, se respeta tal cual
    if (typeof value === "string") return value;
    // Si es un número (epoch ms), se convierte
    if (typeof value === "number") return new Date(value).toISOString();
  } catch {
    // En producción nunca queremos que un campo malo tumbe el endpoint
  }
  return null;
}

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

    const directorio: Record<string, unknown>[] = [];

    trabajadoresSnap.forEach(doc => {
      const data = doc.data();

      // Sanitizamos los datos para exponer SOLAMENTE información de contacto
      // corporativa. fechaNacimiento se omite del directorio (dato sensible GDPR/LGPD).
      directorio.push({
        id: doc.id,
        nombres: data.nombres ?? "",
        apellidos: data.apellidos ?? "",
        cargo: cargoLabel(data.cargoId),
        emailEmpresa: data.emailEmpresa ?? null,
        telefonoEmpresa: data.telefonoEmpresa ?? null,
      });
    });

    // Ordenar alfabéticamente por apellidos
    directorio.sort((a, b) =>
      String(a.apellidos ?? "").localeCompare(String(b.apellidos ?? ""), "es")
    );

    return NextResponse.json({ ok: true, directorio });
  } catch (error) {
    console.error("[api/portal/empresa/directorio GET] Error:", error);
    return NextResponse.json({ error: "No se pudo cargar el directorio de la empresa." }, { status: 500 });
  }
}


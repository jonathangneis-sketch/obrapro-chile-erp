import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { cargoLabel } from "@/lib/shared/trabajador";
import { json } from "@/lib/portal/perfil/respuesta";
import { MENSAJE_VINCULO_TERMINADO, vinculoTerminado } from "@/lib/portal/vinculo";

export const runtime = "nodejs";

/**
 * GET /api/portal/empresa/directorio
 *
 * Compañeros activos de la MISMA organización (la de la sesión), solo con su
 * contacto de empresa. No sale fecha de nacimiento, correo ni teléfono
 * personal, ni nada de la ficha: es un dato sensible y el directorio solo
 * existe para saber a quién llamar. Por eso el portal tampoco muestra
 * cumpleaños.
 */
export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const db = adminDb();

    const propia = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    if (vinculoTerminado(propia.data())) {
      return json({ ok: true, directorio: [], aviso: MENSAJE_VINCULO_TERMINADO });
    }

    const trabajadoresSnap = await db
      .collection("trabajadores")
      .where("organizationId", "==", sesion.organizationId)
      .where("estado", "==", "activo")
      .get();

    const directorio: { id: string; nombres: string; apellidos: string; cargo: string; emailEmpresa: string | null; telefonoEmpresa: string | null }[] = [];

    trabajadoresSnap.forEach((doc) => {
      const data = doc.data();
      directorio.push({
        id: doc.id,
        nombres: data.nombres ?? "",
        apellidos: data.apellidos ?? "",
        cargo: cargoLabel(data.cargoId),
        emailEmpresa: data.emailEmpresa || null,
        telefonoEmpresa: data.telefonoEmpresa || null,
      });
    });

    directorio.sort((a, b) => a.apellidos.localeCompare(b.apellidos, "es"));

    return json({ ok: true, directorio });
  } catch (error) {
    console.error("[api/portal/empresa/directorio GET] Error:", error);
    return json({ error: "No se pudo cargar el directorio de la empresa." }, 500);
  }
}

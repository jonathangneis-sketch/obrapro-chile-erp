/**
 * GET /api/portal/empresa/documentos
 *
 * Documentos de la empresa del trabajador: reglamento interno (RIOHS) y póliza de
 * la mutual, desde `documentos_empresa`. La organización sale de la sesión. Los
 * certificados F30 no se publican (son para mandantes y fiscalizadores).
 *
 * Solo se listan los que la empresa ya subió; cada uno trae la ruta de la API
 * que lo entrega (`rutaArchivo`), nunca la dirección de Storage.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { CATALOGO_EMPRESA_PORTAL, TIPOS_EMPRESA_PORTAL } from "@/lib/portal/documentos/empresa";
import { aIso } from "@/lib/portal/documentos/fechasApi";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const db = adminDb();
    const snaps = await Promise.all(
      TIPOS_EMPRESA_PORTAL.map((tipo) => db.collection("documentos_empresa").doc(`${sesion.organizationId}_${tipo}`).get()),
    );

    const documentos = TIPOS_EMPRESA_PORTAL.flatMap((tipo, i) => {
      const snap = snaps[i];
      const d = snap.exists ? (snap.data() as Record<string, unknown>) : null;
      // Id determinístico `${org}_${tipo}`, pero se vuelve a comprobar el campo:
      // el Admin SDK salta las reglas de Firestore.
      if (!d || d.organizationId !== sesion.organizationId) return [];
      if (typeof d.documentoUrl !== "string" || !d.documentoUrl.trim()) return [];
      return [
        {
          tipo,
          titulo: CATALOGO_EMPRESA_PORTAL[tipo].titulo,
          descripcion: CATALOGO_EMPRESA_PORTAL[tipo].descripcion,
          vencimiento: aIso(d.vencimiento),
          actualizadoEn: aIso(d.subidoEn),
          rutaArchivo: `/api/portal/empresa/documentos/${tipo}/archivo`,
        },
      ];
    });

    return json({ ok: true, documentos });
  } catch (error) {
    console.error("[api/portal/empresa/documentos] Error:", error);
    return json({ error: "No se pudieron cargar los documentos de tu empresa." }, 500);
  }
}

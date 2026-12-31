import { NextResponse } from "next/server";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminDb, adminStorage } from "@/lib/firebaseAdmin";
import { rutaArchivoCDE } from "@/lib/services/cde/rutaArchivoCDE";

/** Minutos que vive el enlace firmado. Basta para abrir o descargar el archivo. */
const MINUTOS_ENLACE = 5;

/**
 * Enlace de descarga de un documento del CDE de una obra.
 *
 * Comprueba la sesión y que la obra sea de la empresa de quien pide, y devuelve
 * un enlace firmado de pocos minutos. Reemplaza al `storageUrl` permanente que
 * se guardaba antes en cada documento.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; docId: string }> },
) {
  const auth = await verificarSesionStaff(request);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id: proyectoId, docId } = await context.params;
  if (!proyectoId || !docId) {
    return NextResponse.json({ error: "Documento inválido." }, { status: 400 });
  }

  try {
    const db = adminDb();
    const proyecto = await db.collection("proyectos").doc(proyectoId).get();
    if (
      !proyecto.exists ||
      proyecto.data()?.organizationId !== auth.sesion.organizationId
    ) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    const documento = await db
      .collection("proyectos")
      .doc(proyectoId)
      .collection("cde_documentos")
      .doc(docId)
      .get();
    if (!documento.exists) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    const bucket = adminStorage();
    const ruta = rutaArchivoCDE(proyectoId, docId, documento.data() ?? {}, bucket.name);
    if (!ruta) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    const archivo = bucket.file(ruta);
    const [existe] = await archivo.exists();
    if (!existe) {
      return NextResponse.json(
        { error: "El archivo ya no está en el almacenamiento." },
        { status: 404 },
      );
    }

    const [url] = await archivo.getSignedUrl({
      action: "read",
      expires: Date.now() + MINUTOS_ENLACE * 60_000,
    });
    return NextResponse.json(
      { url },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[api/proyectos/cde GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudo abrir el documento." },
      { status: 500 },
    );
  }
}

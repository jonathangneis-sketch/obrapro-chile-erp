/**
 * GET /api/portal/empresa/documentos/[tipo]/archivo
 *
 * Entrega el reglamento interno o la póliza de la mutual de la empresa del
 * trabajador, desde Storage y con sesión. `tipo` solo puede ser `riohs` o
 * `mutual`; cualquier otro (F30 incluido) responde 404.
 *
 * El archivo está en `documentos_empresa/{organizationId}/{tipo}.{ext}`. Se usa la
 * dirección guardada en Firestore si es del bucket propio y, si no, se prueba la
 * ruta determinística con cada extensión permitida.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { limitar } from "@/lib/security/limiteUsuario";
import { adminDb } from "@/lib/firebaseAdmin";
import { leerArchivo, nombreBucket, respuestaArchivo, rutaDeLaEmpresa, rutaStorageDesdeUrl, type ResultadoArchivo } from "@/lib/portal/documentos/archivos";
import { esTipoEmpresaPortal } from "@/lib/portal/documentos/empresa";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

const NOMBRE: Record<string, string> = { riohs: "Reglamento_interno", mutual: "Poliza_mutual" };
const EXTENSIONES = ["pdf", "png", "jpg", "jpeg"];

export async function GET(request: NextRequest, { params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;
  const tope = await limitar(`portal-pdf:${sesion.uid}`, 30);
  if (tope) return tope;

  if (!esTipoEmpresaPortal(tipo)) return json({ error: "Documento no encontrado." }, 404);

  try {
    const snap = await adminDb().collection("documentos_empresa").doc(`${sesion.organizationId}_${tipo}`).get();
    const d = snap.exists ? (snap.data() as Record<string, unknown>) : null;
    if (!d || d.organizationId !== sesion.organizationId) return json({ error: "Tu empresa aún no subió este documento." }, 404);

    const candidatas: string[] = [];
    const guardada = rutaStorageDesdeUrl(d.documentoUrl, nombreBucket());
    if (guardada && rutaDeLaEmpresa(guardada, sesion.organizationId)) candidatas.push(guardada);
    for (const ext of EXTENSIONES) candidatas.push(`documentos_empresa/${sesion.organizationId}/${tipo}.${ext}`);

    let resultado: ResultadoArchivo = { ok: false, motivo: "no_existe" };
    for (const ruta of new Set(candidatas)) {
      resultado = await leerArchivo(ruta);
      if (resultado.ok || resultado.motivo !== "no_existe") break;
    }
    return respuestaArchivo(resultado, NOMBRE[tipo]);
  } catch (error) {
    console.error("[api/portal/empresa/documentos/archivo] Error:", error);
    return json({ error: "No se pudo abrir el documento." }, 500);
  }
}

/**
 * GET /api/portal/documentos/[id]/archivo?tipo=odi|epp|contrato_escaneado|feriado
 *
 * Entrega un archivo del trabajador autenticado desde Storage, con sesión:
 *  - `odi`, `epp`, `contrato_escaneado`: archivos de su ficha
 *    (`trabajadores/{id}.documentos`). El `id` de la ruta se ignora: siempre es
 *    la ficha del trabajador de la sesión.
 *  - `feriado`: comprobante de una solicitud de feriado SUYA y aprobada
 *    (`vacaciones/{id}`).
 *
 * La dirección guardada en Firestore (a veces una URL completa de Firebase
 * Storage) nunca se entrega ni se descarga: se convierte a ruta, se comprueba
 * que sea del bucket y de la carpeta de la empresa, y se lee con el Admin SDK.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { limitar } from "@/lib/security/limiteUsuario";
import { adminDb } from "@/lib/firebaseAdmin";
import { leerArchivo, nombreBucket, respuestaArchivo, rutaDeLaEmpresa, rutaStorageDesdeUrl } from "@/lib/portal/documentos/archivos";
import { json } from "@/lib/portal/documentos/respuesta";

export const runtime = "nodejs";

type Registro = Record<string, unknown>;

const CAMPO_FICHA: Record<string, { campo: string; nombre: string }> = {
  odi: { campo: "odiUrl", nombre: "ODI" },
  epp: { campo: "eppUrl", nombre: "Entrega_EPP" },
  contrato_escaneado: { campo: "contratoUrl", nombre: "Contrato_de_trabajo" },
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;
  const tope = await limitar(`portal-pdf:${sesion.uid}`, 30);
  if (tope) return tope;

  const tipo = request.nextUrl.searchParams.get("tipo") ?? "";

  try {
    let ruta: string | null = null;
    let nombre = "Documento";

    if (tipo === "feriado") {
      const snap = await adminDb().collection("vacaciones").doc(id).get();
      const v = snap.exists ? (snap.data() as Registro) : null;
      // Mismo 404 para «no existe», «es de otra empresa», «es de otro trabajador» y «no aprobada».
      if (!v || v.organizationId !== sesion.organizationId || v.trabajadorId !== sesion.trabajadorId || v.estado !== "Aprobado") {
        return json({ error: "Documento no encontrado." }, 404);
      }
      const guardada = typeof v.comprobantePath === "string" ? v.comprobantePath : null;
      // Misma ruta que arma `rutaStorageComprobanteFeriado`; no se importa de allí
      // para no cargar el generador de PDF en una ruta que solo lee el archivo.
      ruta = guardada ?? `organizaciones/${sesion.organizationId}/comprobantes_feriado/${id}.pdf`;
      nombre = "Comprobante_de_feriado";
    } else if (tipo in CAMPO_FICHA) {
      const snap = await adminDb().collection("trabajadores").doc(sesion.trabajadorId).get();
      const ficha = snap.exists ? (snap.data() as Registro) : null;
      if (!ficha || ficha.organizationId !== sesion.organizationId) return json({ error: "Documento no encontrado." }, 404);
      const guardado = ((ficha.documentos ?? {}) as Registro)[CAMPO_FICHA[tipo].campo];
      ruta = rutaStorageDesdeUrl(guardado, nombreBucket());
      nombre = CAMPO_FICHA[tipo].nombre;
    } else {
      return json({ error: "Documento no encontrado." }, 404);
    }

    if (!ruta || !rutaDeLaEmpresa(ruta, sesion.organizationId)) {
      return json({ error: "Este documento no está disponible para abrir desde el portal. Pídelo a Recursos Humanos." }, 404);
    }

    return respuestaArchivo(await leerArchivo(ruta), nombre);
  } catch (error) {
    console.error("[api/portal/documentos/archivo] Error:", error);
    return json({ error: "No se pudo abrir el documento." }, 500);
  }
}

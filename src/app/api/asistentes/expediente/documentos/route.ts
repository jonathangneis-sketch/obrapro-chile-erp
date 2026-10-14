/**
 * Biblioteca del Cerebro del expediente.
 *
 *   GET  /api/asistentes/expediente/documentos?proyectoId=…
 *        Lista los documentos de la obra y los cupos de uso. No usa el modelo.
 *   POST /api/asistentes/expediente/documentos?proyectoId=…   (multipart/form-data)
 *        Campos: file (PDF), tipo, titulo?, version?
 *        Extrae el texto por página en el servidor, guarda las páginas, marca
 *        los escaneados «sin texto (requiere OCR)» y guarda el PDF original.
 *        No usa el modelo (no consume cuota), pero exige un plan con IA.
 *
 * Header: Authorization: Bearer <idToken>
 */

import { crearRutaAsistente, ErrorAsistente } from "@/lib/ai/asistentes";
import { servicioExpediente } from "@/lib/services/asistentes/expedienteService";

export const runtime = "nodejs";
export const maxDuration = 60;

// Bucket de rate limit propio de la biblioteca: no compite con las preguntas.
const ASISTENTE = "expediente-biblioteca";

export const GET = crearRutaAsistente({
  asistente: ASISTENTE,
  permiso: "proyectos",
  soloLectura: true,
  consumoCuota: 0,
  rateLimit: { maxRequests: 120, windowMs: 60_000 },
  async handler({ proyectoId }) {
    return (await servicioExpediente()).listar(proyectoId);
  },
});

export const POST = crearRutaAsistente({
  asistente: ASISTENTE,
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: { maxRequests: 20, windowMs: 60_000 },
  async handler({ req, proyectoId, organizationId, uid }) {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ErrorAsistente("solicitud_invalida", "La subida no es válida: envía el PDF como formulario (multipart).");
    }
    const archivo = form.get("file");
    if (!(archivo instanceof File)) {
      throw new ErrorAsistente("solicitud_invalida", "Falta el archivo PDF.");
    }
    const texto = (campo: string) => {
      const v = form.get(campo);
      return typeof v === "string" ? v : null;
    };
    const servicio = await servicioExpediente();
    const resultado = await servicio.subirDocumento({
      proyectoId,
      organizationId,
      uid,
      bytes: new Uint8Array(await archivo.arrayBuffer()),
      nombreArchivo: archivo.name || "documento.pdf",
      mime: archivo.type,
      tipo: texto("tipo") ?? "",
      titulo: texto("titulo"),
      version: texto("version"),
    });
    return resultado;
  },
});

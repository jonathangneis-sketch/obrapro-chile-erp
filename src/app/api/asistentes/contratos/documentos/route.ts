/**
 * Revisor de contratos — documentos de una revisión.
 *
 *   POST   multipart: proyectoId, revisionId, rol, file (PDF o .txt)  |  texto + nombre (texto pegado)
 *   DELETE ?proyectoId=…&revisionId=…&documentoId=…
 *
 * Una solicitud = un documento (la UI sube de a uno y muestra el progreso;
 * además mantiene cada cuerpo bajo el tope de 4,5 MB de Vercel). Extrae el
 * texto página por página con `extraerPaginasPdf` (copia a Uint8Array:
 * pdf-parse con Buffer falla en frío). Un PDF escaneado queda registrado y
 * EXCLUIDO («sin texto, requiere OCR»), no se rechaza en silencio.
 * No llama al modelo: no consume cuota.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { ROLES_DOCUMENTO, type RolDocumento } from "@/lib/domain/asistentes/contratos/constantes";
import { agregarDocumento, idSeguro, quitarDocumento } from "@/lib/services/asistentes/revisorContratosService";

export const runtime = "nodejs"; // pdf-parse necesita Node
export const maxDuration = 60;

export const POST = crearRutaAsistente({
  asistente: "revisor-contratos-documentos",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: { maxRequests: 40, windowMs: 60_000 },
  async handler({ req, proyectoId, uid }) {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new ErrorAsistente("solicitud_invalida", "No se pudo leer el archivo enviado.");
    }
    const revisionId = idSeguro(form.get("revisionId"), "revisionId");
    const rol = String(form.get("rol") ?? "");
    if (!(ROLES_DOCUMENTO as readonly string[]).includes(rol)) {
      throw new ErrorAsistente("solicitud_invalida", "Indica el rol del documento (bases, TDR, contrato, expediente, adenda o consultas).");
    }
    const archivo = form.get("file");
    const base = { proyectoId, revisionId, uid };

    if (archivo instanceof File) {
      const bytes = new Uint8Array(await archivo.arrayBuffer());
      const resultado = await agregarDocumento({}, {
        ...base,
        entrada: { nombre: archivo.name, rol: rol as RolDocumento, bytes, tipoMime: archivo.type },
      });
      return resultado;
    }

    const texto = form.get("texto");
    if (typeof texto === "string") {
      const nombre = String(form.get("nombre") ?? "").trim() || "Texto pegado";
      return agregarDocumento({}, { ...base, entrada: { nombre, rol: rol as RolDocumento, texto } });
    }
    throw new ErrorAsistente("solicitud_invalida", "Adjunta un archivo (PDF o texto) o pega el texto del documento.");
  },
});

export const DELETE = crearRutaAsistente({
  asistente: "revisor-contratos-documentos",
  permiso: "proyectos",
  consumoCuota: 0,
  rateLimit: { maxRequests: 40, windowMs: 60_000 },
  async handler({ req, proyectoId }) {
    const q = new URL(req.url).searchParams;
    const revision = await quitarDocumento({}, {
      proyectoId,
      revisionId: idSeguro(q.get("revisionId"), "revisionId"),
      documentoId: idSeguro(q.get("documentoId"), "documentoId"),
    });
    return { revision };
  },
});

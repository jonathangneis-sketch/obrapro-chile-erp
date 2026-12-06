/**
 * POST /api/asistentes/reuniones/{reunionId}/transcripcion
 *
 * Carga (o reemplaza) la transcripción de la reunión. Dos formas:
 *  - multipart/form-data: `proyectoId` + `file` (.txt, .vtt, .srt, .docx; máx. 5 MB en .docx y 2 MB en texto);
 *  - application/json: { proyectoId, texto, formato?: "pegado"|"txt"|"vtt"|"srt", nombreArchivo? }.
 *
 * El texto se divide en segmentos numerados (con hablante y hora si la fuente
 * los trae): son las «páginas» contra las que se verifican las citas del acta.
 * NO transcribe audio ni video. No consume cuota.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { TranscripcionTextoSchema } from "@/lib/domain/asistentes/reuniones/entradas";
import { leerArchivoTranscripcion } from "@/lib/services/asistentes/reunionesArchivos";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";
export const maxDuration = 30;

export const POST = crearRutaAsistente({
  ...BASE_DATOS,
  async handler(ctx) {
    const tipo = ctx.req.headers.get("content-type") ?? "";
    let entrada: { texto: string; formato?: "pegado" | "txt" | "vtt" | "srt" | "docx"; nombreArchivo?: string };

    if (tipo.includes("multipart/form-data")) {
      let form: FormData;
      try {
        form = await ctx.req.formData();
      } catch {
        throw new ErrorAsistente("solicitud_invalida", "El formulario de la solicitud no es válido.");
      }
      const archivo = form.get("file");
      if (!(archivo instanceof File) || archivo.size === 0) {
        throw new ErrorAsistente("solicitud_invalida", "Adjunta un archivo de transcripción.");
      }
      const leido = await leerArchivoTranscripcion(archivo.name, new Uint8Array(await archivo.arrayBuffer()));
      entrada = { texto: leido.texto, formato: leido.formato, nombreArchivo: archivo.name };
    } else {
      let crudo: unknown;
      try {
        crudo = await ctx.req.json();
      } catch {
        throw new ErrorAsistente("solicitud_invalida", "El cuerpo de la solicitud no es JSON válido.");
      }
      const b = TranscripcionTextoSchema.parse(crudo);
      entrada = { texto: b.texto, formato: b.formato ?? "pegado", nombreArchivo: b.nombreArchivo };
    }

    const reunion = await (await servicioReuniones()).cargarTranscripcion(ctxServicio(ctx), reunionIdDeUrl(ctx.req), entrada);
    return { reunion };
  },
});

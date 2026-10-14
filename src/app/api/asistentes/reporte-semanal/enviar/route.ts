/**
 * Asistente 03 · Reporte del domingo — envío por correo (acción explícita).
 *
 *   POST /api/asistentes/reporte-semanal/enviar   { proyectoId, clave }
 *
 * Solo envía si (1) la obra tiene el envío habilitado en su configuración, con
 * destinatarios, y (2) el reporte fue marcado como revisado (o ya está emitido).
 * Un envío exitoso deja el reporte `emitido`. Al ser una acción del usuario no
 * usa IA ni consume cuota.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { RE_CLAVE_SEMANA } from "@/lib/domain/asistentes/reporteSemanal";
import { ASISTENTE_REPORTE_SEMANAL, aErrorAsistente, enviarReporteManual } from "@/lib/services/asistentes/reporteSemanalService";
import { dependenciasReporteProduccion } from "@/lib/services/asistentes/reporteSemanalDeps";

export const runtime = "nodejs";
export const maxDuration = 30;

const Body = z.object({ proyectoId: z.string().min(1).max(128), clave: z.string().regex(RE_CLAVE_SEMANA) }).strict();

export const POST = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-envio`,
  permiso: "proyectos",
  consumoCuota: 0,
  esquemaBody: Body,
  rateLimit: { maxRequests: 6, windowMs: 60_000 },
  async handler(ctx) {
    try {
      const deps = dependenciasReporteProduccion();
      const previo = await deps.reportes.leer(ctx.proyectoId, ctx.body.clave);
      if (!previo || previo.organizationId !== ctx.organizationId) throw new ErrorAsistente("proyecto_no_encontrado", "No hay reporte para esa semana.");
      const { doc, envio } = await enviarReporteManual(deps, { proyectoId: ctx.proyectoId, clave: ctx.body.clave, uid: ctx.uid });
      // El intento (ok o no) queda registrado en `envios`; un fallo se informa sin ocultarlo.
      if (!envio.ok) {
        return Response.json({ ok: false, codigo: "envio_fallido", error: envio.error ?? "No se pudo enviar el correo.", reporte: doc, envio }, { status: 502 });
      }
      return { ok: true, reporte: doc, envio };
    } catch (err) {
      throw aErrorAsistente(err);
    }
  },
});

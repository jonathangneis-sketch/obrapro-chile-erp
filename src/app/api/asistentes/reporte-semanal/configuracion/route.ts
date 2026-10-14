/**
 * Asistente 03 · Reporte del domingo — configuración de la obra.
 *
 *   GET /api/asistentes/reporte-semanal/configuracion?proyectoId=…
 *   PUT /api/asistentes/reporte-semanal/configuracion   { proyectoId, envioHabilitado?, envioAutomatico?, destinatarios? }
 *
 * Documento: proyectos/{id}/asistente_reportes/_config (solo servidor).
 *
 * ── Envío por correo: APAGADO por defecto ───────────────────────────────────
 * Nada sale sin que una persona lo active aquí, y queda registrado quién y cuándo
 * (`habilitadoPor/En`, `automaticoPor/En`):
 *   - `envioHabilitado`: permite el botón "Enviar" sobre un reporte revisado.
 *   - `envioAutomatico`: permite que el cron del domingo envíe el borrador al
 *     terminar de generarlo. Requiere `envioHabilitado` y destinatarios.
 * Activar el envío (hacia direcciones externas) es una decisión administrativa:
 * solo SUPER_ADMIN y ADMIN (permiso `configuracion`) pueden modificarla; los demás
 * roles de obra solo la leen.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { CONFIG_POR_DEFECTO, aplicarConfig } from "@/lib/domain/asistentes/reporteSemanal";
import { ASISTENTE_REPORTE_SEMANAL, aErrorAsistente } from "@/lib/services/asistentes/reporteSemanalService";
import { dependenciasReporteProduccion } from "@/lib/services/asistentes/reporteSemanalDeps";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-config-lectura`,
  permiso: "proyectos",
  consumoCuota: 0,
  soloLectura: true,
  rateLimit: { maxRequests: 60, windowMs: 60_000 },
  async handler(ctx) {
    const config = (await dependenciasReporteProduccion().reportes.leerConfig(ctx.proyectoId)) ?? CONFIG_POR_DEFECTO;
    return { config, puedeEditar: ["SUPER_ADMIN", "ADMIN"].includes(ctx.rolAplicacion ?? "") };
  },
});

const Body = z
  .object({
    proyectoId: z.string().min(1).max(128),
    envioHabilitado: z.boolean().optional(),
    envioAutomatico: z.boolean().optional(),
    destinatarios: z.array(z.string().max(254)).max(20).optional(),
  })
  .strict();

export const PUT = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-config`,
  permiso: "configuracion",
  consumoCuota: 0,
  esquemaBody: Body,
  rateLimit: { maxRequests: 30, windowMs: 60_000 },
  async handler(ctx) {
    try {
      const deps = dependenciasReporteProduccion();
      const previa = await deps.reportes.leerConfig(ctx.proyectoId);
      const config = aplicarConfig(
        previa,
        { envioHabilitado: ctx.body.envioHabilitado, envioAutomatico: ctx.body.envioAutomatico, destinatarios: ctx.body.destinatarios },
        ctx.uid,
        new Date().toISOString(),
      );
      await deps.reportes.guardarConfig(ctx.proyectoId, config);
      return { ok: true, config, puedeEditar: true };
    } catch (err) {
      throw aErrorAsistente(err);
    }
  },
});

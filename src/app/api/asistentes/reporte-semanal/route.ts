/**
 * Asistente 03 · Reporte del domingo — API principal.
 *
 *   POST  /api/asistentes/reporte-semanal   generar (manual) el reporte de una semana
 *   GET   /api/asistentes/reporte-semanal   ?proyectoId=…            lista de reportes
 *                                           ?proyectoId=…&clave=2026-W42   un reporte completo
 *   PATCH /api/asistentes/reporte-semanal   editar resumen / cambiar estado
 *
 * Todas pasan por `crearRutaAsistente` (sesión, rol, pertenencia del proyecto,
 * plan con IA, rate limit). La cuota de IA NO se consume al entrar (`consumoCuota:
 * 0`): se consume dentro del servicio solo si realmente se va a llamar al modelo
 * (no al rechazar "ya existe", ni al editar). Sin cuota o con el proveedor caído
 * el reporte se genera igual con la plantilla determinista.
 *
 * Los reportes nacen `borrador`. Esta ruta NO envía correo.
 */
import { z } from "zod";
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { RE_CLAVE_SEMANA, claveSemana, fechaHoraChile, semanaDesdeClave } from "@/lib/domain/asistentes/reporteSemanal";
import {
  ASISTENTE_REPORTE_SEMANAL,
  aErrorAsistente,
  generarReporteSemanal,
  leerReporte,
  modificarReporte,
  resumirParaLista,
} from "@/lib/services/asistentes/reporteSemanalService";
import { dependenciasReporteProduccion, puertaIAManual } from "@/lib/services/asistentes/reporteSemanalDeps";

export const runtime = "nodejs";
export const maxDuration = 60;

const Clave = z.string().regex(RE_CLAVE_SEMANA, "Clave de semana inválida (yyyy-Www)");

const BodyGenerar = z.object({
  proyectoId: z.string().min(1).max(128),
  semana: Clave.optional(),
  reemplazar: z.boolean().optional(),
});

export const POST = crearRutaAsistente({
  asistente: ASISTENTE_REPORTE_SEMANAL,
  permiso: "proyectos",
  consumoCuota: 0,
  esquemaBody: BodyGenerar,
  async handler(ctx) {
    const ahora = new Date();
    let semana;
    if (ctx.body.semana) {
      semana = semanaDesdeClave(ctx.body.semana) ?? undefined;
      if (!semana) throw new ErrorAsistente("solicitud_invalida", "La semana indicada no existe.");
      if (semana.inicio > fechaHoraChile(ahora).fecha) throw new ErrorAsistente("solicitud_invalida", "No se puede generar el reporte de una semana futura.");
    }
    try {
      const r = await generarReporteSemanal(dependenciasReporteProduccion(), {
        organizationId: ctx.organizationId,
        proyectoId: ctx.proyectoId,
        uid: ctx.uid,
        origen: "manual",
        semana,
        ahora,
        reemplazar: ctx.body.reemplazar === true,
        ia: puertaIAManual({
          organizationId: ctx.organizationId,
          uid: ctx.uid,
          consumir: async () => ({ mes: (await ctx.consumirCuotaExtra(1)).mes }),
        }),
      });
      return { ok: true, creado: r.creado, reporte: r.doc };
    } catch (err) {
      throw aErrorAsistente(err);
    }
  },
});

export const GET = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-lectura`,
  permiso: "proyectos",
  consumoCuota: 0,
  soloLectura: true,
  rateLimit: { maxRequests: 60, windowMs: 60_000 },
  async handler(ctx) {
    const deps = dependenciasReporteProduccion();
    const clave = new URL(ctx.req.url).searchParams.get("clave");
    if (clave) {
      if (!RE_CLAVE_SEMANA.test(clave)) throw new ErrorAsistente("solicitud_invalida", "Clave de semana inválida.");
      const reporte = await leerReporte(deps, ctx.proyectoId, clave);
      if (!reporte) throw new ErrorAsistente("proyecto_no_encontrado", "No hay reporte para esa semana.");
      // Defensa en profundidad: el documento debe ser de la organización del llamador.
      if (reporte.organizationId !== ctx.organizationId) throw new ErrorAsistente("proyecto_no_encontrado", "No hay reporte para esa semana.");
      return { reporte };
    }
    const docs = (await deps.reportes.listar(ctx.proyectoId, 60)).filter((d) => d.organizationId === ctx.organizationId);
    return {
      semanaActual: claveSemana(fechaHoraChile(new Date()).fecha),
      reportes: docs.map(resumirParaLista),
    };
  },
});

const BodyEditar = z
  .object({
    proyectoId: z.string().min(1).max(128),
    clave: Clave,
    resumenTexto: z.string().max(10_000).optional(),
    puntosAtencion: z.array(z.string().max(1_000)).max(20).optional(),
    estado: z.enum(["borrador", "revisado", "emitido"]).optional(),
  })
  .strict();

export const PATCH = crearRutaAsistente({
  asistente: `${ASISTENTE_REPORTE_SEMANAL}-edicion`,
  permiso: "proyectos",
  consumoCuota: 0,
  esquemaBody: BodyEditar,
  rateLimit: { maxRequests: 60, windowMs: 60_000 },
  async handler(ctx) {
    const { clave, resumenTexto, puntosAtencion, estado } = ctx.body;
    const cambio = { resumenTexto, puntosAtencion, estado };
    try {
      const deps = dependenciasReporteProduccion();
      const previo = await deps.reportes.leer(ctx.proyectoId, clave);
      if (!previo || previo.organizationId !== ctx.organizationId) throw new ErrorAsistente("proyecto_no_encontrado", "No hay reporte para esa semana.");
      const reporte = await modificarReporte(deps, { proyectoId: ctx.proyectoId, clave, uid: ctx.uid, cambio });
      return { ok: true, reporte };
    } catch (err) {
      throw aErrorAsistente(err);
    }
  },
});

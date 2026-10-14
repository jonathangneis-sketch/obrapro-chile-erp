/**
 * PPC semanal de la reunión.
 *
 *   GET  …/ppc?proyectoId=…&semana=AAAA-MM-DD  → { calculo, confirmado }
 *        Calcula EN VIVO desde las tarjetas del plan semanal (definición Lean:
 *        cumplidas ÷ planificadas). `semana` = cualquier fecha de la semana.
 *   POST …/ppc  { proyectoId, semana, causas: [{ tarjetaId, causa, nota?, origen? }] }
 *        Confirma: el servidor RECALCULA el PPC (el cliente no envía el número),
 *        acepta causas solo para tarjetas incumplidas y de la taxonomía, y
 *        guarda una foto congelada con el Pareto de causas.
 */
import { crearRutaAsistente } from "@/lib/ai/asistentes/ruta";
import { esFechaISO } from "@/lib/domain/asistentes/reuniones/fechas";
import { PpcConfirmarSchema } from "@/lib/domain/asistentes/reuniones/entradas";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { BASE_DATOS, ctxServicio, reunionIdDeUrl, servicioReuniones } from "@/lib/services/asistentes/reunionesRutas";

export const runtime = "nodejs";

export const GET = crearRutaAsistente({
  ...BASE_DATOS,
  soloLectura: true,
  async handler(ctx) {
    const semana = new URL(ctx.req.url).searchParams.get("semana") ?? undefined;
    if (semana !== undefined && !esFechaISO(semana)) {
      throw new ErrorAsistente("solicitud_invalida", "Semana inválida (use AAAA-MM-DD).");
    }
    return (await servicioReuniones()).ppc(ctxServicio(ctx), reunionIdDeUrl(ctx.req), semana);
  },
});

export const POST = crearRutaAsistente({
  ...BASE_DATOS,
  esquemaBody: PpcConfirmarSchema,
  async handler(ctx) {
    const { semana, causas } = ctx.body;
    return (await servicioReuniones()).confirmarPpc(ctxServicio(ctx), reunionIdDeUrl(ctx.req), { semana, causas });
  },
});

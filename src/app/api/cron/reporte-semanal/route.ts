/**
 * GET /api/cron/reporte-semanal
 *
 * Tarea programada (Vercel Cron, ver vercel.json: `0 22 * * 0` = domingo 22:00 UTC)
 * que genera el «Reporte del domingo» de cada obra en ejecución de las
 * organizaciones con plan IA vigente.
 *
 * ── Horario y horario de verano ─────────────────────────────────────────────
 * Vercel Cron solo entiende UTC y Chile cambia de hora dos veces al año. El
 * domingo a las 22:00 UTC son:
 *     - 18:00 en invierno (UTC−4: primer sábado de abril → primer sábado de septiembre)
 *     - 19:00 en verano   (UTC−3: primer sábado de septiembre → primer sábado de abril)
 * En ambas estaciones ya pasó el cierre de las 18:00 locales. Aun así la función
 * NO confía en el reloj del cron: `decidirEjecucionCron` mira la hora LOCAL de
 * Chile (domingo y ≥ 18:00) y, si no corresponde (ejecución manual de la URL,
 * reintento a otra hora, etc.), responde `ejecutado:false` sin tocar nada. Y es
 * idempotente: el id del documento es la semana (`yyyy-Www`), así que una
 * segunda ejecución no duplica ni pisa.
 *
 * ── Qué hace ────────────────────────────────────────────────────────────────
 * SOLO genera BORRADORES (cifras calculadas + resumen con IA validada o plantilla)
 * en proyectos/{id}/asistente_reportes y los deja marcados para la notificación
 * dentro de la app. NO envía correos, salvo en las obras cuyo administrador dejó
 * guardado `envioAutomatico` (más `envioHabilitado` y destinatarios): eso es
 * una activación explícita, desactivada por defecto.
 *
 * ── Autenticación ───────────────────────────────────────────────────────────
 * Igual que los otros crons: Authorization: Bearer {CRON_SECRET} (Vercel lo
 * inyecta). Sin secreto configurado o con uno distinto → 401. La comparación es
 * de tiempo constante.
 */
import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { ejecutarCronReporteSemanal } from "@/lib/services/asistentes/reporteSemanalService";
import { dependenciasReporteProduccion, obrasCronProduccion } from "@/lib/services/asistentes/reporteSemanalDeps";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function secretoValido(recibido: string | null, esperado: string | undefined): boolean {
  if (!esperado || !recibido) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!secretoValido(token, process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const resultado = await ejecutarCronReporteSemanal(dependenciasReporteProduccion(), obrasCronProduccion);
    return NextResponse.json({ ok: true, ...resultado, errores: resultado.errores.length ? resultado.errores : undefined });
  } catch (err) {
    console.error("[cron/reporte-semanal] Fallo general:", err);
    return NextResponse.json({ ok: false, error: "Error interno al generar los reportes." }, { status: 500 });
  }
}

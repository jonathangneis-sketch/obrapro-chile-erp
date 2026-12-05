import { NextRequest, NextResponse } from "next/server";
import { syncMercadoPublico } from "@/lib/services/mercadoPublicoSyncService";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";

/**
 * GET /api/cron/mercado-publico/licitaciones
 *
 * Tarea programada (Vercel Cron, ver vercel.json) que sincroniza licitaciones
 * publicadas desde Mercado Público hacia Firestore.
 *
 * ⚠ CORREGIDO 2026-09-16 — auditoría del módulo de licitaciones. Esta ruta
 * tenía DOS problemas reales:
 *
 *  1. SIN AUTENTICACIÓN: cualquiera podía invocar este GET público y disparar
 *     llamadas a la API de Mercado Público + escrituras batch en Firestore
 *     (vector de costo/DoS). Se agrega el mismo patrón CRON_SECRET que
 *     /api/cron/vencimientos-rrhh e /api/cron/indicadores-chile.
 *  2. PIPELINE DUPLICADO: usaba `mercadoPublicoService` +
 *     `licitacionRepository`, que escriben en la colección "oportunidades"
 *     — una colección HUÉRFANA que ninguna pantalla de la app lee. El
 *     pipeline real (el que sí lee la UI, vía el Server Action
 *     `sincronizarMercadoPublico` en actions/licitaciones.ts) es
 *     `mercadoPublicoSyncService.syncMercadoPublico`, que escribe en
 *     "licitaciones" con retry/backoff, dead-letter y deduplicación por
 *     hash. Este cron corría a diario sin que nadie viera su resultado.
 *     Se consolida a un solo pipeline. `mercadoPublicoService.ts` y
 *     `LicitacionRepository.ts` quedan deprecados (ver comentario en esos
 *     archivos) — no se eliminan por si algo más los referencia en el
 *     futuro, pero ya no se llaman desde ningún punto de la app.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!verificarSecretoCron(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  console.log("CRON: Iniciando sincronización de Licitaciones desde Mercado Público...");
  // Vigilado (18-nov-2026): una falla o un corte por tiempo avisan a
  // ALERTAS_EMAIL; antes solo quedaban en un log que dura 1 hora.
  const r = await ejecutarCronVigilado(
    {
      origen: "licitaciones",
      presupuestoMs: presupuestoDeCron(maxDuration),
      descripcion: "sincronización de licitaciones de Mercado Público",
    },
    () => syncMercadoPublico("publicada", 3),
  );

  if (r.estado !== "ok") {
    return NextResponse.json(
      { success: false, error: "Falló la sincronización de licitaciones; el detalle está en el registro del servidor." },
      { status: r.estado === "sin_tiempo" ? 504 : 500 },
    );
  }
  const result = r.valor;

  // Resultado parcial: el servicio devuelve `errores` sin lanzar (p. ej. sin
  // ticket de Mercado Público o un lote que no se pudo guardar). Eso NO es un
  // éxito: se avisa y se responde con error en vez de "funcionar" cada día sin
  // traer nada.
  if (result.errores.length > 0 || result.deadLetters.length > 0) {
    await avisarFalla({
      origen: "licitaciones",
      titulo: "La sincronización de licitaciones terminó con errores",
      detalle: [
        ...result.errores.slice(0, 15),
        ...(result.deadLetters.length > 0
          ? [`${result.deadLetters.length} licitación(es) quedaron en licitaciones_dead_letter.`]
          : []),
      ],
      gravedad: "critica",
    });
    const guardoAlgo = result.nuevas + result.actualizadas + result.sinCambios > 0;
    return NextResponse.json(
      {
        success: false,
        ok: false,
        error: "La sincronización de licitaciones terminó con errores; se avisó al administrador.",
        ...result,
      },
      // 207 si igual se procesó algo; 500 si no se guardó nada.
      { status: guardoAlgo ? 207 : 500 },
    );
  }
  return NextResponse.json({
    success: true,
    ...result,
    message: `Sincronización completada: ${result.nuevas} nuevas, ${result.actualizadas} actualizadas, ${result.sinCambios} sin cambios.`,
  });
}

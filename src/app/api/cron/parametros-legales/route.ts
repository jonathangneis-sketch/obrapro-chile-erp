/**
 * GET /api/cron/parametros-legales
 *
 * Tarea programada (Vercel Cron, ver vercel.json) que lee la tabla oficial de
 * «Indicadores Previsionales» de Previred, la valida y guarda la versión del
 * mes en Firestore (`parametros_legales/previred-YYYY-MM`). Desde ahí la
 * liquidación toma la renta mínima, los topes y las tasas AFP sin que nadie
 * despliegue código.
 *
 * Dos lecturas, en cascada: primero `leerParametrosPrevired` (regex, gratis,
 * instantáneo). Si Previred retocó una palabra y el regex ya no matchea, se
 * reintenta con `leerParametrosPreviredConIA` (`@/lib/services/parametrosPreviredIaService`)
 * sobre el MISMO texto — así un cambio de redacción no exige editar el cron
 * a mano cada vez (ver el comentario de ese módulo). Si la IA tampoco está
 * disponible (sin `GEMINI_API_KEY`, timeout, etc.) o tampoco encuentra los
 * datos, se alerta igual que antes con lo que faltó por regex.
 *
 * Falla cerrado en los dos caminos: si la página cambió de forma, falta un
 * dato o un valor sale de rango, NO se escribe nada, se deja una alerta
 * (`alertas_sistema`) y se envía un correo al responsable (`ALERTAS_EMAIL`,
 * si está configurado). La liquidación sigue funcionando con la última
 * versión buena o, sin ella, con los valores del código.
 *
 * Autenticación: Authorization: Bearer {CRON_SECRET}, igual que los demás cron.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import {
  diagnosticoDeLectura,
  FUENTE_PREVIRED,
  htmlATexto,
  leerParametrosPrevired,
  parametrosIguales,
  validarParametrosPrevired,
} from "@/lib/domain/hr/parametrosPrevired";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import { leerParametrosPreviredConIA } from "@/lib/services/parametrosPreviredIaService";
import {
  confirmarVersionPrevired,
  guardarVersionPrevired,
  leerVersionesPrevired,
} from "@/lib/services/parametrosLegalesAdminService";
import { indicadoresPorRevisar } from "@/lib/domain/hr/vigenciaIndicadores";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Límite total del cron. El respaldo por IA recibe un presupuesto acotado
// (ver PRESUPUESTO_*) para que siempre quede tiempo de alertar y responder:
// sin ese tope, el 13-nov-2026 el cron se cortó a los 60 s sin avisar.
export const maxDuration = 60;
const DURACION_MAXIMA_MS = maxDuration * 1000;
/** Margen reservado para escribir en Firestore, alertar y enviar el correo. */
const MARGEN_CIERRE_MS = 15_000;

/** Pie del aviso: qué pasa mientras tanto y dónde mirar. */
const PIE_AVISO = `La liquidación sigue con la última versión válida. Fuente: ${FUENTE_PREVIRED}`;

async function alertar(titulo: string, detalle: string[], ahora: string): Promise<void> {
  // Una alerta por día y correo a ALERTAS_EMAIL: lo resuelve el aviso común
  // (`avisoFallos.ts`), el mismo que usan los otros cron.
  await avisarFalla({ origen: "previred", titulo, detalle, fuente: PIE_AVISO }, ahora);
}

/**
 * Aviso (correo a ALERTAS_EMAIL) de los valores legales que toca releer en su
 * fuente: el día en que cambian por calendario y después cada lunes hasta que
 * se actualicen. Así el dueño se entera por el producto y no solo porque
 * `vigenciaIndicadores.test.ts` frena la publicación. Nunca tumba el cron.
 */
async function avisarValoresPorRevisar(ahora: Date): Promise<void> {
  try {
    const hoy = fechaISOChile(ahora);
    const pendientes = indicadoresPorRevisar(ahora);
    const esLunes = new Date(`${hoy}T12:00:00Z`).getUTCDay() === 1;
    if (pendientes.length === 0 || !(esLunes || pendientes.some((p) => p.cambiaPorCalendarioEl === hoy))) return;
    await avisarFalla(
      {
        origen: "previred",
        titulo: `Valores legales por actualizar: ${pendientes.length}`,
        detalle: pendientes.map((p) => `${p.descripcion}. Fuente: ${p.fuente}`),
        gravedad: "aviso",
        fuente: "Hasta actualizarlos, el sistema usa los últimos conocidos y la publicación de versiones queda frenada.",
        claveExtra: "vigencia",
      },
      ahora.toISOString(),
    );
  } catch (e) {
    console.error("[parametros-legales] no se pudo avisar de los valores por revisar", e);
  }
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  await avisarValoresPorRevisar(new Date());
  // Vigilado: una excepción inesperada (Firestore caído, un bug) o quedarse sin
  // tiempo también avisan, no solo las lecturas rechazadas.
  const r = await ejecutarCronVigilado(
    {
      origen: "previred",
      presupuestoMs: presupuestoDeCron(maxDuration, 5_000),
      descripcion: "parámetros de Previred",
      fuente: FUENTE_PREVIRED,
    },
    () => leerYGuardar(),
  );
  if (r.estado === "ok") return r.valor;
  return NextResponse.json(
    { ok: false, motivo: r.estado === "sin_tiempo" ? "sin_tiempo" : "error_interno" },
    { status: r.estado === "sin_tiempo" ? 504 : 500 },
  );
}

async function leerYGuardar(): Promise<NextResponse> {
  const inicio = Date.now();
  const ahora = new Date(inicio).toISOString();

  let html: string;
  try {
    const res = await fetch(FUENTE_PREVIRED, {
      headers: { Accept: "text/html", "User-Agent": "ObraPro-parametros-legales/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (e) {
    await alertar("No se pudo leer Previred", [String(e)], ahora);
    return NextResponse.json({ ok: false, motivo: "fuente_inaccesible" }, { status: 502 });
  }

  const lectura = leerParametrosPrevired(html, ahora);
  let nuevo = lectura.parametros;
  if (!nuevo) {
    // Regex no encontró los datos (p. ej. Previred cambió una palabra del
    // banner, como pasó el 31-oct-2026). Antes de alertar, se reintenta con
    // el respaldo por IA sobre el mismo texto aplanado.
    try {
      const presupuestoMs = Math.max(
        5_000,
        DURACION_MAXIMA_MS - (Date.now() - inicio) - MARGEN_CIERRE_MS,
      );
      const lecturaIA = await leerParametrosPreviredConIA(htmlATexto(html), ahora, {
        presupuestoMs,
      });
      nuevo = lecturaIA.parametros;
      if (!nuevo) {
        await alertar(
          "La página de Previred cambió de forma",
          [...lecturaIA.faltantes, ...diagnosticoDeLectura(html)],
          ahora,
        );
        return NextResponse.json(
          { ok: false, motivo: "lectura_incompleta", faltantes: lecturaIA.faltantes, intentoIA: true },
          { status: 422 },
        );
      }
      console.warn(
        `[parametros-legales] lectura por regex incompleta (${lectura.faltantes.join(" · ")}); se aceptó la lectura de respaldo por IA.`,
      );
    } catch (e) {
      // IA no disponible (sin GEMINI_API_KEY, timeout, cuota, salida inválida…):
      // se alerta con lo que ya se sabía que faltó por regex, igual que antes.
      console.error("[parametros-legales] respaldo por IA no disponible", e);
      // Sin esta línea el aviso dice que la página cambió aunque lo que falló
      // haya sido la IA (un modelo colgado, sin clave o sin cuota).
      const motivoIA =
        e instanceof ErrorAsistente
          ? `${e.codigo}${e.detalleInterno ? ` (${e.detalleInterno})` : ""}`
          : String(e);
      await alertar(
        "La página de Previred cambió de forma",
        [
          ...lectura.faltantes,
          `el respaldo por IA no pudo leerla: ${motivoIA}`,
          ...diagnosticoDeLectura(html),
        ],
        ahora,
      );
      return NextResponse.json(
        { ok: false, motivo: "lectura_incompleta", faltantes: lectura.faltantes },
        { status: 422 },
      );
    }
  }

  const versiones = await leerVersionesPrevired();
  const anterior = versiones.find((v) => v.periodo < nuevo.periodo) ?? versiones.find((v) => v.periodo === nuevo.periodo) ?? null;

  // UF del último día cargado por el cron de indicadores, para cruzar el tope en pesos.
  // Solo hasta hoy: el cron también guarda días FUTUROS por adelantado y no deben
  // servir de referencia del día.
  let ufReferencia: number | undefined;
  try {
    const uf = await adminDb()
      .collection("indicadores_economicos_chile")
      .where("fecha", "<=", ahora.slice(0, 10))
      .orderBy("fecha", "desc")
      .limit(1)
      .get();
    const valor = uf.docs[0]?.data()?.uf;
    if (typeof valor === "number" && valor > 0) ufReferencia = valor;
  } catch {
    // Sin UF de referencia solo se omite ese cruce.
  }

  const validacion = validarParametrosPrevired(nuevo, { anterior, ufReferencia });
  if (!validacion.ok) {
    await alertar(`Previred ${nuevo.periodo}: lectura rechazada`, validacion.motivos, ahora);
    return NextResponse.json({ ok: false, motivo: "validacion", motivos: validacion.motivos }, { status: 422 });
  }

  const existente = versiones.find((v) => v.periodo === nuevo.periodo);
  if (existente && parametrosIguales(existente, nuevo)) {
    await confirmarVersionPrevired(nuevo.periodo, ahora);
    return NextResponse.json({ ok: true, periodo: nuevo.periodo, cambio: false });
  }
  await guardarVersionPrevired(nuevo);
  return NextResponse.json({ ok: true, periodo: nuevo.periodo, cambio: true, nuevaVersion: !existente });
}

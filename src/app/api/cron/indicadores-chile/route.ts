import { verificarSecretoCron } from "@/lib/infrastructure/apiError";

/**
 * GET /api/cron/indicadores-chile
 *
 * Tarea programada (Vercel Cron, ver vercel.json) que obtiene la UF, UTM,
 * dólar, euro e IPC del día desde mindicador.cl y los persiste en Firestore
 * (`indicadores_economicos_chile/{YYYY-MM-DD}`), con Admin SDK — es la ÚNICA
 * escritura permitida en esa colección (ver firestore.rules).
 *
 * Por qué existe: antes de esto, la UF/UTM se traían en vivo desde el
 * cliente cada vez que se abría una pantalla de RRHH, lo que significa que
 * una liquidación de un período pasado terminaba usando la UF de HOY en vez
 * de la del período, y la UTM ni siquiera se traía en vivo — quedaba
 * hardcodeada en previredIndicadores.ts, sin que nadie la actualizara nunca.
 * Auditoría 2026-09-16. Ver src/lib/services/indicadoresEconomicosService.ts
 * para cómo se leen estos datos históricos.
 *
 * ── Autenticación ────────────────────────────────────────────────────────────
 * Igual patrón que /api/cron/vencimientos-rrhh: exige
 * Authorization: Bearer {CRON_SECRET}. Vercel Cron lo inyecta solo.
 *
 * ── Resiliencia ──────────────────────────────────────────────────────────────
 * Si mindicador.cl falla para HOY, se intenta rellenar cualquier hueco de
 * los últimos 3 días (por si el cron no corrió un día por un incidente de
 * Vercel) antes de responder con error — así un solo día caído no deje un
 * hueco permanente en el historial que después bloquee un cierre de nómina.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";

export const runtime = "nodejs";
// 60 s, como los demás cron (con Fluid Compute el límite del plan lo permite).
// El handler igual está pensado para ser rápido: Firestore primero,
// mindicador.cl en paralelo y backfill de 1 día como máximo.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const COL_INDICADORES = "indicadores_economicos_chile";

interface IndicadorMindicador {
  serie?: { fecha: string; valor: number }[];
}

/**
 * Tope por consulta. Sin él, una conexión colgada con mindicador.cl dejaba la
 * función esperando hasta el corte: el 19-nov-2026 la corrida se agotó a los
 * 45 s sin decir qué faltó. Con el tope, el error nombra el indicador y queda
 * tiempo para el reintento y el aviso.
 */
const TIMEOUT_CONSULTA_MS = 8_000;
const ESPERA_REINTENTO_MS = 1_500;

async function consultarMindicador(codigo: string): Promise<number> {
  let res: Response;
  try {
    res = await fetch(`https://mindicador.cl/api/${codigo}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_CONSULTA_MS),
    });
  } catch (e) {
    const nombre = e instanceof Error ? e.name : "";
    if (nombre === "TimeoutError" || nombre === "AbortError") {
      throw new Error(`mindicador.cl: ${codigo} no respondió en ${TIMEOUT_CONSULTA_MS / 1000} s`);
    }
    throw new Error(`mindicador.cl: ${codigo} → ${String(e)}`);
  }
  if (!res.ok) throw new Error(`mindicador.cl: ${codigo} → HTTP ${res.status}`);
  const json = (await res.json()) as IndicadorMindicador;
  const valor = json.serie?.[0]?.valor;
  if (typeof valor !== "number")
    throw new Error(`mindicador.cl: valor inválido para ${codigo}`);
  return valor;
}

/** Un reintento ante falla: un corte puntual de la fuente no deja el día vacío. */
async function fetchIndicadorMindicador(codigo: string): Promise<number> {
  try {
    return await consultarMindicador(codigo);
  } catch {
    await new Promise((r) => setTimeout(r, ESPERA_REINTENTO_MS));
    return consultarMindicador(codigo);
  }
}

function formatFecha(d: Date): string {
  return d.toISOString().split("T")[0];
}

async function capturarYGuardarDia(fecha: string): Promise<void> {
  const [uf, utm, usd, eur, ipc] = await Promise.all([
    fetchIndicadorMindicador("uf"),
    fetchIndicadorMindicador("utm"),
    fetchIndicadorMindicador("dolar"),
    fetchIndicadorMindicador("euro"),
    fetchIndicadorMindicador("ipc"),
  ]);

  await adminDb().collection(COL_INDICADORES).doc(fecha).set(
    {
      fecha,
      uf,
      utm,
      usd,
      eur,
      ipc,
      fuente: "mindicador.cl (Banco Central de Chile)",
      actualizadoEn: new Date().toISOString(),
    },
    { merge: true },
  );
}

async function capturarIndicadores(): Promise<{
  huboExito: boolean;
  resultados: Record<string, "ok" | string>;
}> {
  const hoy = new Date();
  const resultados: Record<string, "ok" | string> = {};
  const db = adminDb();

  // 1. Día de hoy — verificar si ya existe antes de llamar a mindicador.cl.
  //    En ejecuciones manuales o reintentos evita llamadas externas redundantes.
  const fechaHoy = formatFecha(hoy);
  try {
    const existeHoy = (await db.collection(COL_INDICADORES).doc(fechaHoy).get())
      .exists;
    if (!existeHoy) {
      await capturarYGuardarDia(fechaHoy);
    }
    resultados[fechaHoy] = "ok";
  } catch (e) {
    resultados[fechaHoy] = String(e);
  }

  // 2. Backfill de 1 día atrás. Solo rellena si el doc no existe — hueco por
  //    incidente de Vercel.
  const fechaAyer = formatFecha(new Date(hoy.getTime() - 24 * 60 * 60 * 1000));
  try {
    const existeAyer = (
      await db.collection(COL_INDICADORES).doc(fechaAyer).get()
    ).exists;
    if (!existeAyer) {
      await capturarYGuardarDia(fechaAyer);
      resultados[fechaAyer] = "ok (backfill)";
    }
  } catch (e) {
    resultados[fechaAyer] = `backfill falló: ${String(e)}`;
  }

  const huboExito = Object.values(resultados).some((r) =>
    r.toString().startsWith("ok"),
  );
  return { huboExito, resultados };
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Vigilado (18-nov-2026): sin UF del día, el cron de Previred no puede cruzar
  // topes y la nómina usa la última UF cargada. Que falle tiene que saberse.
  const r = await ejecutarCronVigilado(
    {
      origen: "indicadores",
      presupuestoMs: presupuestoDeCron(maxDuration),
      descripcion: "UF, UTM, dólar, euro e IPC del día",
      fuente: "https://mindicador.cl",
    },
    () => capturarIndicadores(),
  );
  if (r.estado !== "ok") {
    return NextResponse.json(
      { ok: false, motivo: r.estado },
      { status: r.estado === "sin_tiempo" ? 504 : 500 },
    );
  }

  const { huboExito, resultados } = r.valor;
  if (!huboExito) {
    await avisarFalla({
      origen: "indicadores",
      titulo: "No se pudieron cargar los indicadores económicos del día",
      detalle: Object.entries(resultados).map(([fecha, res]) => `${fecha}: ${res}`),
      fuente: "https://mindicador.cl",
    });
  }
  return NextResponse.json(
    { ok: huboExito, resultados },
    { status: huboExito ? 200 : 502 },
  );
}

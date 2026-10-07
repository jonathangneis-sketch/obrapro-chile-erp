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

export const runtime = "nodejs";
// maxDuration: 30 solo funciona en plan Pro+. En Hobby el límite es 10s.
// El handler está optimizado para no superar ese límite: Firestore check primero,
// mindicador.cl en paralelo, backfill máximo de 1 día.
export const dynamic = "force-dynamic";

const COL_INDICADORES = "indicadores_economicos_chile";

interface IndicadorMindicador {
  serie?: { fecha: string; valor: number }[];
}

async function fetchIndicadorMindicador(codigo: string): Promise<number> {
  const res = await fetch(`https://mindicador.cl/api/${codigo}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`mindicador.cl: ${codigo} → HTTP ${res.status}`);
  const json = (await res.json()) as IndicadorMindicador;
  const valor = json.serie?.[0]?.valor;
  if (typeof valor !== "number")
    throw new Error(`mindicador.cl: valor inválido para ${codigo}`);
  return valor;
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

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (
    (!cronSecret || token !== cronSecret) &&
    process.env.NODE_ENV !== "development"
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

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

  // 2. Backfill de 1 día atrás (plan Hobby: límite 10s, no hay margen para más).
  //    Solo rellena si el doc no existe — hueco por incidente de Vercel.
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
  return NextResponse.json(
    { ok: huboExito, resultados },
    { status: huboExito ? 200 : 502 },
  );
}

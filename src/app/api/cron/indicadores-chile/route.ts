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
 * Si mindicador.cl falla para HOY, se intenta rellenar el hueco de AYER (por si
 * el cron no corrió un día por un incidente de Vercel) antes de responder con
 * error — así un solo día caído no deja un hueco permanente en el historial
 * que después bloquee un cierre de nómina. Cada indicador se reintenta 3 veces
 * y, si fallan solo dólar/euro/IPC, el día se guarda igual (ver
 * `capturarYGuardarDia`).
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
 * Tope por consulta y reintentos. Sin tope, una conexión colgada con
 * mindicador.cl dejaba la función esperando hasta el corte: el 19-nov-2026 la
 * corrida se agotó a los 45 s sin decir qué faltó. Con el tope, el error nombra
 * el indicador y queda tiempo para reintentar y avisar.
 *
 * Desde el 25-nov-2026: 3 intentos por indicador. Entre el 19 y el 24-nov el
 * cron falló todos los días y siempre por un indicador distinto (uf, utm,
 * «euro → HTTP 500», «ipc → fetch failed»): la fuente es intermitente, y con
 * cinco consultas que debían salir todas juntas, casi cualquier día fallaba
 * alguna. Ver `capturarYGuardarDia`.
 */
const TIMEOUT_CONSULTA_MS = 8_000;
const ESPERA_REINTENTO_MS = 1_000;
const INTENTOS = 3;

/** Indicadores que la nómina necesita sí o sí. Sin ellos no se guarda el día. */
const OBLIGATORIOS = ["uf", "utm"] as const;
const CODIGOS = [
  { codigo: "uf", campo: "uf" },
  { codigo: "utm", campo: "utm" },
  { codigo: "dolar", campo: "usd" },
  { codigo: "euro", campo: "eur" },
  { codigo: "ipc", campo: "ipc" },
] as const;
type Campo = (typeof CODIGOS)[number]["campo"];

/**
 * Valor vigente a una fecha: la entrada de la serie con la fecha más reciente
 * que no pase de ese día. Sirve para los diarios (UF, dólar, euro) y para los
 * mensuales (UTM, IPC, que traen el día 1 del mes). Antes se tomaba siempre la
 * primera entrada, así que el relleno de «ayer» guardaba los valores de hoy.
 */
export function valorVigente(
  serie: IndicadorMindicador["serie"],
  fecha: string,
): number | null {
  let mejor: { dia: string; valor: number } | null = null;
  for (const e of serie ?? []) {
    if (typeof e?.valor !== "number" || typeof e.fecha !== "string") continue;
    const dia = e.fecha.slice(0, 10);
    if (dia > fecha) continue;
    if (!mejor || dia > mejor.dia) mejor = { dia, valor: e.valor };
  }
  return mejor ? mejor.valor : null;
}

async function consultarMindicador(codigo: string, fecha: string): Promise<number> {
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
  const valor = valorVigente(json.serie, fecha);
  if (valor === null) throw new Error(`mindicador.cl: sin valor de ${codigo} a ${fecha}`);
  return valor;
}

/** Reintenta ante falla: un corte puntual de la fuente no deja el día vacío. */
async function fetchIndicadorMindicador(codigo: string, fecha: string): Promise<number> {
  let ultimo: unknown;
  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      return await consultarMindicador(codigo, fecha);
    } catch (e) {
      ultimo = e;
      if (intento < INTENTOS) await new Promise((r) => setTimeout(r, ESPERA_REINTENTO_MS));
    }
  }
  throw ultimo;
}

function formatFecha(d: Date): string {
  return d.toISOString().split("T")[0];
}

/**
 * Captura los cinco indicadores de un día. UF y UTM son obligatorios (de ellos
 * dependen los topes imponibles y el impuesto único): si falta alguno, el día
 * NO se guarda y el error dice cuáles. Dólar, euro e IPC son informativos: si
 * alguno falla, el día se guarda con los que llegaron y queda `faltantes` para
 * que la próxima corrida lo complete. Resultado: «ok» o «ok (faltan: eur)».
 */
async function capturarYGuardarDia(fecha: string): Promise<string> {
  const respuestas = await Promise.allSettled(
    CODIGOS.map((c) => fetchIndicadorMindicador(c.codigo, fecha)),
  );
  const valores: Partial<Record<Campo, number>> = {};
  const fallas: string[] = [];
  respuestas.forEach((r, i) => {
    if (r.status === "fulfilled") valores[CODIGOS[i].campo] = r.value;
    else fallas.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  });

  const sinObligatorios = OBLIGATORIOS.filter((c) => valores[c] === undefined);
  if (sinObligatorios.length > 0) {
    throw new Error(
      `no se guardó: faltan ${sinObligatorios.join(" y ")} (${fallas.join("; ")})`,
    );
  }

  const faltantes = CODIGOS.map((c) => c.campo).filter((c) => valores[c] === undefined);
  await adminDb()
    .collection(COL_INDICADORES)
    .doc(fecha)
    .set(
      {
        fecha,
        ...valores,
        faltantes,
        fuente: "mindicador.cl (Banco Central de Chile)",
        actualizadoEn: new Date().toISOString(),
      },
      { merge: true },
    );
  return faltantes.length > 0 ? `ok (faltan: ${faltantes.join(", ")})` : "ok";
}

/** ¿El día ya está completo? Con `faltantes` se vuelve a intentar. */
async function diaCompleto(fecha: string): Promise<boolean> {
  const snap = await adminDb().collection(COL_INDICADORES).doc(fecha).get();
  if (!snap.exists) return false;
  const faltantes = (snap.data() as { faltantes?: unknown } | undefined)?.faltantes;
  return !(Array.isArray(faltantes) && faltantes.length > 0);
}

async function capturarIndicadores(): Promise<{
  huboExito: boolean;
  resultados: Record<string, "ok" | string>;
}> {
  const hoy = new Date();
  const fechaHoy = formatFecha(hoy);
  const fechaAyer = formatFecha(new Date(hoy.getTime() - 24 * 60 * 60 * 1000));
  const resultados: Record<string, "ok" | string> = {};

  // Hoy y el relleno de ayer (hueco por un incidente de Vercel) corren a la vez:
  // en serie, dos días con reintentos no caben en el presupuesto de 45 s.
  await Promise.all([
    (async () => {
      try {
        // En ejecuciones manuales o reintentos evita llamadas externas redundantes.
        resultados[fechaHoy] = (await diaCompleto(fechaHoy)) ? "ok" : await capturarYGuardarDia(fechaHoy);
      } catch (e) {
        resultados[fechaHoy] = String(e);
      }
    })(),
    (async () => {
      try {
        if (!(await diaCompleto(fechaAyer))) {
          const r = await capturarYGuardarDia(fechaAyer);
          resultados[fechaAyer] = `${r} (backfill)`;
        }
      } catch (e) {
        resultados[fechaAyer] = `backfill falló: ${String(e)}`;
      }
    })(),
  ]);

  const huboExito = Object.values(resultados).some((r) => r.toString().startsWith("ok"));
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

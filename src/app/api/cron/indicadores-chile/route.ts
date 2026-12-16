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
 * Fuentes (ver `indicadores/fuentesIndicadores.ts`): mindicador.cl con 3
 * intentos y, si falla, api.cmfchile.cl cuando existe la variable opcional
 * `CMF_API_KEY`. Si ninguna responde y falta UF o UTM, el día NO se guarda, se
 * avisa por correo (nombrando el indicador) y los lectores usan el último valor
 * conocido marcándolo «desactualizado» (ver `indicadoresEconomicosService`).
 *
 * ── Guardado anticipado (10-dic-2026) ────────────────────────────────────────
 * La UF se publica con semanas de anticipación, así que cuando la fuente
 * responde el cron guarda también los días que vienen (hasta hoy + 35 días o el
 * día 9 del mes siguiente, lo que llegue primero) con `anticipado: true` (ver
 * `indicadores/anticipado.ts`). Si un día la fuente cae, el documento de ese día
 * ya existe: el cron responde 200 («fuente caída; se usa el valor anticipado del
 * día») y NO dispara la falla crítica. Cuando la fuente vuelve, el valor oficial
 * reemplaza al anticipado. Sin dato de hoy, todo sigue igual: 502 y aviso.
 *
 * Con la misma serie anual el cron también RELLENA los huecos pasados (desde el día 1 de hace 3 meses hasta ayer, a lo más 125 días) con `anticipado: false`, para
 * que la exigencia de Previred (UF del día exacto) no quede bloqueada por un día
 * perdido (ver `rellenarHuecos`). Es no crítico, igual que el anticipado.
 *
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
import {
  crearConsultaSerieAnual,
  obtenerIndicadorConRespaldo,
  type ConsultaSerieAnual,
  type FuenteIndicador,
  type PuntoSerie,
} from "@/lib/services/indicadores/fuentesIndicadores";
import {
  aniosDeVentana,
  diasDeRelleno,
  guardarAnticipados,
  rellenarHuecos,
  type ReferenciaOficial,
  type ResumenAnticipado,
  type ResumenRelleno,
} from "@/lib/services/indicadores/anticipado";

export const runtime = "nodejs";
// 60 s, como los demás cron (con Fluid Compute el límite del plan lo permite).
// El handler igual está pensado para ser rápido: Firestore primero,
// mindicador.cl en paralelo y backfill de 1 día como máximo.
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const COL_INDICADORES = "indicadores_economicos_chile";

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
async function capturarYGuardarDia(
  fecha: string,
  serieAnual: ConsultaSerieAnual,
): Promise<{ nota: string; uf: number; utm: number }> {
  // La fuente alterna (CMF) solo se consulta si existe la llave opcional.
  const cmfApiKey = process.env.CMF_API_KEY?.trim() || undefined;
  const respuestas = await Promise.allSettled(
    CODIGOS.map((c) => obtenerIndicadorConRespaldo(c.codigo, fecha, { cmfApiKey, serieAnual })),
  );
  const valores: Partial<Record<Campo, number>> = {};
  const fuentes: Partial<Record<Campo, FuenteIndicador>> = {};
  const fallas: string[] = [];
  respuestas.forEach((r, i) => {
    if (r.status === "fulfilled") {
      valores[CODIGOS[i].campo] = r.value.valor;
      fuentes[CODIGOS[i].campo] = r.value.fuente;
    } else fallas.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  });

  const sinObligatorios = OBLIGATORIOS.filter((c) => valores[c] === undefined);
  if (sinObligatorios.length > 0) {
    throw new Error(
      `no se guardó: faltan ${sinObligatorios.join(" y ")} (${fallas.join("; ")})`,
    );
  }

  const faltantes = CODIGOS.map((c) => c.campo).filter((c) => valores[c] === undefined);
  const usadas = new Set(Object.values(fuentes));
  const soloMindicador = usadas.size === 1 && usadas.has("mindicador.cl");
  await adminDb()
    .collection(COL_INDICADORES)
    .doc(fecha)
    .set(
      {
        fecha,
        ...valores,
        faltantes,
        // Si el día estaba guardado como anticipado, este valor lo reemplaza.
        anticipado: false,
        // Texto histórico cuando todo vino de la fuente principal; si hubo
        // respaldo se nombra cada fuente usada.
        fuente: soloMindicador
          ? "mindicador.cl (Banco Central de Chile)"
          : [...usadas].join(" + "),
        fuentes,
        actualizadoEn: new Date().toISOString(),
      },
      { merge: true },
    );
  const alternas = (Object.keys(fuentes) as Campo[]).filter((c) => fuentes[c] !== "mindicador.cl");
  const nota = alternas.length > 0 ? ` [fuente alterna: ${alternas.join(", ")}]` : "";
  return {
    nota: faltantes.length > 0 ? `ok (faltan: ${faltantes.join(", ")})${nota}` : `ok${nota}`,
    uf: valores.uf as number,
    utm: valores.utm as number,
  };
}

interface DocDia {
  anticipado?: unknown;
  faltantes?: unknown;
  uf?: unknown;
  utm?: unknown;
}

async function leerDia(fecha: string): Promise<DocDia | null> {
  const snap = await adminDb().collection(COL_INDICADORES).doc(fecha).get();
  return snap.exists ? ((snap.data() as DocDia | undefined) ?? {}) : null;
}

const esOficial = (d: DocDia | null): d is DocDia => d !== null && d.anticipado !== true;
const numeroValido = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;
/** UF y UTM válidas: el día sirve para la nómina aunque falten dólar, euro o IPC. */
const tieneUfYUtm = (d: DocDia | null): d is DocDia => d !== null && numeroValido(d.uf) && numeroValido(d.utm);

/**
 * ¿El día ya está completo y es OFICIAL? Con `faltantes` se vuelve a intentar, y
 * un día anticipado también: hay que consultar la fuente para reemplazarlo.
 */
function diaCompleto(d: DocDia | null): boolean {
  if (!esOficial(d)) return false;
  return !(Array.isArray(d.faltantes) && d.faltantes.length > 0);
}

/** Último valor oficial de UF y de UTM de los últimos 7 días (referencia de cordura). */
async function ultimoOficial(fechaHoy: string): Promise<ReferenciaOficial> {
  const fechas = Array.from({ length: 8 }, (_, i) => formatFecha(new Date(Date.parse(`${fechaHoy}T00:00:00Z`) - i * 86_400_000)));
  const docs = await Promise.all(fechas.map((f) => leerDia(f).catch(() => null)));
  const ref: ReferenciaOficial = {};
  for (const d of docs) {
    if (!esOficial(d)) continue;
    if (ref.uf === undefined && numeroValido(d.uf)) ref.uf = d.uf;
    if (ref.utm === undefined && numeroValido(d.utm)) ref.utm = d.utm;
  }
  return ref;
}

/** Serie anual ya consultada (o vacía si no respondió): el guardado anticipado nunca lanza por ella. */
async function serieOVacia(consulta: ConsultaSerieAnual, codigo: "uf" | "utm", anios: string[]) {
  const puntos: PuntoSerie[] = [];
  const errores: string[] = [];
  for (const r of await Promise.allSettled(anios.map((a) => consulta(codigo, a)))) {
    if (r.status === "fulfilled") puntos.push(...r.value);
    else errores.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  }
  return { puntos, errores };
}

const resumenVacioAnticipado = (error: string): ResumenAnticipado => ({
  ventana: 0, guardados: 0, sinCambios: 0, oficialesRespetados: 0, descartadosCordura: 0, sinDato: 0, erroresEscritura: 0, error,
});

/**
 * Relleno de huecos y guardado anticipado (los dos NO críticos): cualquier falla
 * se anota en el resumen y el cron sigue. Ambos usan la misma serie anual ya
 * consultada. `referenciaHoy` es el valor oficial de hoy si esta corrida lo
 * obtuvo; si no, se busca el último oficial guardado.
 */
async function completarYAnticipar(
  fechaHoy: string,
  consulta: ConsultaSerieAnual,
  referenciaHoy: ReferenciaOficial | null,
): Promise<{ anticipado: ResumenAnticipado; relleno: ResumenRelleno }> {
  const vacioRelleno = (error: string): ResumenRelleno => ({
    revisados: 0, rellenados: 0, oficialesRespetados: 0, descartadosCordura: 0, sinDato: 0, error,
  });
  let uf: Awaited<ReturnType<typeof serieOVacia>>;
  let utm: Awaited<ReturnType<typeof serieOVacia>>;
  try {
    const anios = [...new Set([...aniosDeVentana(fechaHoy), ...diasDeRelleno(fechaHoy).map((d) => d.slice(0, 4))])];
    [uf, utm] = await Promise.all([serieOVacia(consulta, "uf", anios), serieOVacia(consulta, "utm", anios)]);
  } catch (e) {
    return { anticipado: resumenVacioAnticipado(String(e).slice(0, 400)), relleno: vacioRelleno(String(e).slice(0, 400)) };
  }
  if (uf.puntos.length === 0 || utm.puntos.length === 0) {
    const error = `serie anual no disponible: ${[...uf.errores, ...utm.errores].join(" | ")}`.slice(0, 400);
    return { anticipado: resumenVacioAnticipado(error), relleno: vacioRelleno(error) };
  }
  let referencia: ReferenciaOficial;
  try {
    referencia = referenciaHoy ?? (await ultimoOficial(fechaHoy));
  } catch {
    referencia = {};
  }
  // El relleno va primero: de él depende que Previred (UF del día exacto) no quede bloqueado.
  let relleno: ResumenRelleno;
  try {
    relleno = await rellenarHuecos({ hoy: fechaHoy, serieUf: uf.puntos, serieUtm: utm.puntos, referenciaFallback: referencia });
  } catch (e) {
    console.error("[cron/indicadores-chile] relleno de huecos falló (no crítico):", e);
    relleno = vacioRelleno(String(e).slice(0, 400));
  }
  let anticipado: ResumenAnticipado;
  try {
    anticipado = await guardarAnticipados({ hoy: fechaHoy, serieUf: uf.puntos, serieUtm: utm.puntos, referencia });
  } catch (e) {
    console.error("[cron/indicadores-chile] guardado anticipado falló (no crítico):", e);
    anticipado = resumenVacioAnticipado(String(e).slice(0, 400));
  }
  return { anticipado, relleno };
}

async function capturarIndicadores(): Promise<{
  huboExito: boolean;
  fuenteCaida: boolean;
  resultados: Record<string, "ok" | string>;
  anticipado: ResumenAnticipado;
  relleno: ResumenRelleno;
}> {
  const hoy = new Date();
  const fechaHoy = formatFecha(hoy);
  const fechaAyer = formatFecha(new Date(hoy.getTime() - 24 * 60 * 60 * 1000));
  const resultados: Record<string, "ok" | string> = {};
  // Se llenan dentro de las tareas paralelas de más abajo.
  const estado: { fuenteCaida: boolean; referenciaHoy: ReferenciaOficial | null } = {
    fuenteCaida: false,
    referenciaHoy: null,
  };

  // Series anuales: se piden UNA vez, a la vez que las consultas diarias, y se
  // reutilizan como tercer intento del valor de hoy/ayer y para el guardado
  // anticipado. Así el respaldo no suma tiempo de espera al presupuesto del cron.
  const serieAnual = crearConsultaSerieAnual();
  for (const anio of new Set([...aniosDeVentana(fechaHoy), fechaAyer.slice(0, 4), ...diasDeRelleno(fechaHoy).map((d) => d.slice(0, 4))])) {
    void serieAnual("uf", anio);
    void serieAnual("utm", anio);
  }

  // Hoy y el relleno de ayer (hueco por un incidente de Vercel) corren a la vez:
  // en serie, dos días con reintentos no caben en el presupuesto de 45 s.
  await Promise.all([
    (async () => {
      let docHoy: DocDia | null = null;
      try {
        docHoy = await leerDia(fechaHoy);
      } catch {
        // Sin poder leer, se intenta capturar igual (como antes).
      }
      try {
        if (diaCompleto(docHoy)) {
          resultados[fechaHoy] = "ok";
          if (tieneUfYUtm(docHoy)) estado.referenciaHoy = { uf: docHoy.uf as number, utm: docHoy.utm as number };
        } else {
          const r = await capturarYGuardarDia(fechaHoy, serieAnual);
          resultados[fechaHoy] = r.nota;
          estado.referenciaHoy = { uf: r.uf, utm: r.utm };
        }
      } catch (e) {
        // La fuente no dio el valor de hoy. Si ya hay un documento del día con
        // UF y UTM válidas (anticipado, o guardado antes con faltantes), sirve.
        if (tieneUfYUtm(docHoy)) {
          estado.fuenteCaida = true;
          const cual = esOficial(docHoy) ? "ya guardado" : "anticipado";
          resultados[fechaHoy] = `ok (fuente caída; se usa el valor ${cual} del día)`;
          console.warn(`[cron/indicadores-chile] fuente caída el ${fechaHoy}; se usa el valor ${cual}: ${String(e).slice(0, 300)}`);
          if (!esOficial(docHoy)) await avisarSiLlevaDiasCaida(fechaHoy, String(e));
        } else {
          resultados[fechaHoy] = String(e);
        }
      }
    })(),
    (async () => {
      try {
        if (!diaCompleto(await leerDia(fechaAyer))) {
          const r = await capturarYGuardarDia(fechaAyer, serieAnual);
          resultados[fechaAyer] = `${r.nota} (backfill)`;
        }
      } catch (e) {
        resultados[fechaAyer] = `backfill falló: ${String(e)}`;
      }
    })(),
  ]);

  // Éxito = quedó dato de HOY (guardado ahora, o ya existente cuando la fuente
  // cayó). Un relleno de ayer exitoso no tapa que hoy falló (antes eso dejaba el
  // día sin UF y sin aviso).
  const huboExito = String(resultados[fechaHoy] ?? "").startsWith("ok");
  // Referencia de cordura: el valor oficial de hoy si lo hay; si no, se busca el último guardado.
  const { anticipado, relleno } = await completarYAnticipar(fechaHoy, serieAnual, estado.referenciaHoy);
  await avisarSiResumenIncompleto(fechaHoy, anticipado, relleno);
  return { huboExito, fuenteCaida: estado.fuenteCaida, resultados, anticipado, relleno };
}

/**
 * Sin silencio: el relleno y el anticipado no tumban el cron, pero si fallan o
 * descartan datos hay que enterarse. Aviso de gravedad baja, uno por día
 * (`claveExtra` con la fecha), que NOMBRA qué pasó (sin datos sensibles). No avisa
 * lo esperable: «serie anual no disponible» ya lo cubre el flujo de fuente caída, y
 * que falte la UTM de un mes aún no publicado en los días FUTUROS es normal;
 * en cambio un día PASADO que la serie no cubre es un hueco que no se pudo cerrar.
 */
async function avisarSiResumenIncompleto(
  fechaHoy: string,
  anticipado: ResumenAnticipado,
  relleno: ResumenRelleno,
): Promise<void> {
  const caidaDeFuente = (e?: string) => !!e && e.startsWith("serie anual no disponible");
  const detalle: string[] = [];
  if (relleno.error && !caidaDeFuente(relleno.error)) detalle.push(`Relleno de huecos falló: ${relleno.error}`);
  if (relleno.descartadosCordura > 0) detalle.push(`Relleno: ${relleno.descartadosCordura} día(s) descartados por valor fuera de ±1,5 % del último oficial.`);
  if (relleno.sinDato > 0) detalle.push(`Relleno: ${relleno.sinDato} día(s) pasados sin UF o UTM en la serie anual; siguen sin completarse.`);
  if (relleno.sinReferencia) detalle.push("Relleno: sin valor oficial de referencia para validar los días.");
  if (anticipado.error && !caidaDeFuente(anticipado.error)) detalle.push(`Guardado anticipado falló: ${anticipado.error}`);
  if (anticipado.erroresEscritura > 0) detalle.push(`Guardado anticipado: ${anticipado.erroresEscritura} escritura(s) fallaron.`);
  if (anticipado.descartadosCordura > 0) detalle.push(`Guardado anticipado: ${anticipado.descartadosCordura} día(s) descartados por valor fuera de ±1,5 % del último oficial.`);
  if (anticipado.sinReferencia) detalle.push("Guardado anticipado: sin valor oficial de referencia; no se guardó nada.");
  if (detalle.length === 0) return;
  try {
    await avisarFalla({
      origen: "indicadores",
      titulo: "UF/UTM: el relleno o el guardado anticipado quedaron incompletos",
      detalle: [...detalle, "El cron siguió y el dato de hoy no se ve afectado; revisar la fuente mindicador.cl y Firestore."],
      gravedad: "aviso",
      fuente: "https://mindicador.cl",
      claveExtra: `resumen:${fechaHoy}`,
    });
  } catch (e) {
    console.error("[cron/indicadores-chile] no se pudo registrar el aviso del resumen:", e);
  }
}

/**
 * Aviso de gravedad baja si la fuente lleva varios días sin dar el valor oficial:
 * hoy se usa el anticipado y los dos días anteriores también quedaron anticipados
 * (el cron los habría reemplazado por el oficial de haber podido).
 */
async function avisarSiLlevaDiasCaida(fechaHoy: string, causa: string): Promise<void> {
  try {
    const previas = [1, 2].map((n) => formatFecha(new Date(Date.parse(`${fechaHoy}T00:00:00Z`) - n * 86_400_000)));
    const docs = await Promise.all(previas.map((f) => leerDia(f)));
    if (!docs.every((d) => d !== null && d.anticipado === true)) return;
    await avisarFalla({
      origen: "indicadores",
      titulo: "mindicador.cl lleva varios días sin dar el valor oficial de la UF",
      detalle: [
        `Desde ${previas[1]} el cron no logra el valor oficial y usa el anticipado.`,
        "La UF anticipada sirve, pero la ventana de anticipación se agota si la caída sigue.",
        causa.slice(0, 300),
      ],
      gravedad: "aviso",
      fuente: "https://mindicador.cl",
      claveExtra: "fuente-caida",
    });
  } catch (e) {
    console.error("[cron/indicadores-chile] no se pudo evaluar la caída prolongada:", e);
  }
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

  const { huboExito, fuenteCaida, resultados, anticipado, relleno } = r.valor;
  if (!huboExito) {
    await avisarFalla({
      origen: "indicadores",
      titulo: "No se pudieron cargar los indicadores económicos del día",
      detalle: Object.entries(resultados).map(([fecha, res]) => `${fecha}: ${res}`),
      fuente: "https://mindicador.cl",
    });
  }
  return NextResponse.json(
    { ok: huboExito, resultados, fuenteCaida, anticipado, relleno },
    { status: huboExito ? 200 : 502 },
  );
}

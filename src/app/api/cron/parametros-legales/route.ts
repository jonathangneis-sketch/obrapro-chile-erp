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
  FUENTE_PREVIRED,
  htmlATexto,
  leerParametrosPrevired,
  parametrosIguales,
  validarParametrosPrevired,
} from "@/lib/domain/hr/parametrosPrevired";
import { leerParametrosPreviredConIA } from "@/lib/services/parametrosPreviredIaService";
import {
  confirmarVersionPrevired,
  crearAlertaSistema,
  guardarVersionPrevired,
  leerVersionesPrevired,
} from "@/lib/services/parametrosLegalesAdminService";
import { enviarEmail } from "@/lib/services/email/enviarEmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// El respaldo por IA puede sumar varios segundos (reintentos entre modelos,
// ver TIMEOUT_POR_MODELO_MS) al tiempo normal del cron; 60s da margen.
export const maxDuration = 60;

async function alertar(titulo: string, detalle: string[], ahora: string): Promise<void> {
  console.error(`[parametros-legales] ${titulo}: ${detalle.join(" · ")}`);
  try {
    const nueva = await crearAlertaSistema(
      { origen: "previred", gravedad: "critica", titulo, detalle },
      ahora,
    );
    const destino = process.env.ALERTAS_EMAIL;
    if (nueva && destino) {
      const items = detalle.map((d) => `<li>${d.replace(/</g, "&lt;")}</li>`).join("");
      await enviarEmail(
        destino,
        `ObraPro: ${titulo}`,
        `<p>${titulo}</p><ul>${items}</ul><p>La liquidación sigue con la última versión válida. Fuente: ${FUENTE_PREVIRED}</p>`,
        "parametros-legales",
      );
    }
  } catch (e) {
    console.error("[parametros-legales] no se pudo registrar la alerta", e);
  }
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const ahora = new Date().toISOString();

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
      const lecturaIA = await leerParametrosPreviredConIA(htmlATexto(html), ahora);
      nuevo = lecturaIA.parametros;
      if (!nuevo) {
        await alertar("La página de Previred cambió de forma", lecturaIA.faltantes, ahora);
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
      await alertar("La página de Previred cambió de forma", lectura.faltantes, ahora);
      return NextResponse.json(
        { ok: false, motivo: "lectura_incompleta", faltantes: lectura.faltantes },
        { status: 422 },
      );
    }
  }

  const versiones = await leerVersionesPrevired();
  const anterior = versiones.find((v) => v.periodo < nuevo.periodo) ?? versiones.find((v) => v.periodo === nuevo.periodo) ?? null;

  // UF del último día cargado por el cron de indicadores, para cruzar el tope en pesos.
  let ufReferencia: number | undefined;
  try {
    const uf = await adminDb()
      .collection("indicadores_economicos_chile")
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

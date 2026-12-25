/**
 * GET /api/cron/suscripciones
 *
 * Tarea diaria (Vercel Cron, ver vercel.json) para el pago mensual MANUAL, que
 * es el modelo vigente (COB-02/03). Hace tres cosas, todas idempotentes:
 *
 *  1. Recordatorios a los administradores de cada organización 7, 3 y 1 días
 *     antes de que venza el plan, y al vencer (con enlace a Facturación), más un
 *     último aviso cuando termina la gracia y la cuenta pasa a Gratuito. Un
 *     correo por destinatario y un aviso en la campana (roles SUPER_ADMIN/ADMIN).
 *  2. Deja el estado al día: una suscripción cuya fecha pasó queda `past_due`
 *     (o `cancelled` si el cliente canceló al vencer), sin esperar a que alguien
 *     abra /api/billing/status.
 *  3. Nada más: NO da ni quita acceso. El acceso lo decide siempre el servidor
 *     por fecha (`getActivePlan` → `resolverVigencia`), así que si este cron no
 *     corre, nadie obtiene acceso gratis ni se corta a nadie antes de tiempo.
 *
 * ── Gracia ──────────────────────────────────────────────────────────────────
 * `DIAS_GRACIA_SUSCRIPCION` (lib/billing/vigencia.ts, 3 días por ahora) es una
 * DECISIÓN PENDIENTE DEL DUEÑO. Pasada la gracia el plan baja a gratuito y los
 * topes del plan gratuito se aplican en servidor como siempre; los datos no se
 * borran.
 *
 * ── Privacidad ──────────────────────────────────────────────────────────────
 * Ni el asunto, ni el cuerpo, ni los logs llevan nombre de empresa, de persona,
 * correo ni RUT: solo ids internos de organización.
 *
 * ── Idempotencia ────────────────────────────────────────────────────────────
 * Marcador `cron_suscripciones/{orgId}_{tramo}_{AAAA-MM-DD de venceEn}`, RESERVADO
 * en una transacción ANTES de enviar y liberado si no salió ningún correo. Correr
 * el cron dos veces (o un reintento tras un corte) no repite el correo, y cada
 * tramo sale una vez por ciclo de pago (si el cliente renueva, `venceEn` cambia y
 * el ciclo nuevo vuelve a avisar).
 *
 * ── Autenticación ───────────────────────────────────────────────────────────
 * `Authorization: Bearer {CRON_SECRET}` (verificarSecretoCron), igual que los demás.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";
import { notificar } from "@/lib/services/notificaciones/notificar";
import { enviarAvisoSuscripcion } from "@/lib/services/email/avisoSuscripcion";
import { resolverDestinatarioRrhh } from "@/lib/services/email/destinatarioRrhh";
import { resolverVigencia, tramoDeAviso, type SuscripcionVigenciaEntrada } from "@/lib/billing/vigencia";
import { planConfig } from "@/types/billing";
import { marcarVencidaSiCorresponde } from "@/lib/billing/marcarVencida";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 300;

const COLECCION_MARCADOR = "cron_suscripciones";
const ROLES_ADMIN = ["SUPER_ADMIN", "ADMIN"];
const MAX_DESTINATARIOS = 5;

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const r = await ejecutarCronVigilado(
    {
      origen: "suscripciones",
      presupuestoMs: presupuestoDeCron(maxDuration, 30_000),
      descripcion: "recordatorios de vencimiento de suscripciones",
    },
    () => revisarSuscripciones(),
  );
  if (r.estado !== "ok") {
    return NextResponse.json(
      { ok: false, motivo: r.estado },
      { status: r.estado === "sin_tiempo" ? 504 : 500 },
    );
  }
  const resumen = r.valor;
  if (resumen.errores.length > 0) {
    await avisarFalla({
      origen: "suscripciones",
      titulo: `Los recordatorios de suscripción fallaron en ${resumen.errores.length} organización(es)`,
      detalle: resumen.errores.slice(0, 20),
      gravedad: "aviso",
    });
  }
  return NextResponse.json({
    ok: true,
    ...resumen,
    errores: resumen.errores.length > 0 ? resumen.errores : undefined,
  });
}

/** Correos de los administradores de la organización (dueño + SUPER_ADMIN/ADMIN), sin repetir. */
async function destinatariosAdmin(
  orgId: string,
  org: Record<string, unknown>,
): Promise<string[]> {
  const members = (org.members ?? {}) as Record<string, string>;
  const uids = new Set<string>();
  for (const [uid, rol] of Object.entries(members)) {
    if (rol === "owner") uids.add(uid);
  }
  const roles = await adminDb()
    .collection("roles_miembros")
    .where("organizationId", "==", orgId)
    .get();
  for (const d of roles.docs) {
    const v = d.data() as { uid?: string; rolAplicacion?: string };
    if (v.uid && v.uid in members && ROLES_ADMIN.includes(v.rolAplicacion ?? "")) uids.add(v.uid);
  }

  const correos = new Set<string>();
  const lista = [...uids].slice(0, MAX_DESTINATARIOS * 2);
  if (lista.length > 0) {
    try {
      const res = await adminAuth().getUsers(lista.map((uid) => ({ uid })));
      for (const u of res.users) {
        if (u.email && !u.disabled) correos.add(u.email.trim().toLowerCase());
      }
    } catch (e) {
      console.warn("[cron/suscripciones] getUsers falló:", e instanceof Error ? e.message : "error");
    }
  }
  if (correos.size === 0) {
    // Respaldo: correos de contacto de la organización (nunca el de RR.HH.).
    const respaldo = resolverDestinatarioRrhh({
      emailContacto: org.emailContacto,
      emailAdmin: org.emailAdmin,
    });
    if (respaldo) correos.add(respaldo.toLowerCase());
  }
  return [...correos].slice(0, MAX_DESTINATARIOS);
}

async function revisarSuscripciones(): Promise<{
  suscripcionesRevisadas: number;
  estadosActualizados: number;
  correosEnviados: number;
  avisosEnCampana: number;
  yaAvisadas: number;
  sinDestinatario: number;
  errores: string[];
}> {
  const db = adminDb();
  const ahora = new Date();
  const appOrigin = origenPublicoApp().replace(/\/+$/, "");
  const enlaceFacturacion = `${appOrigin}/dashboard/billing`;

  const snap = await db.collection("subscriptions").get();
  let suscripcionesRevisadas = 0;
  let estadosActualizados = 0;
  let correosEnviados = 0;
  let avisosEnCampana = 0;
  let yaAvisadas = 0;
  let sinDestinatario = 0;
  const errores: string[] = [];

  for (const doc of snap.docs) {
    const orgId = doc.id;
    let sub = doc.data() as SuscripcionVigenciaEntrada & { venceEn?: string };
    if (!sub.plan || sub.plan === "free") continue;
    suscripcionesRevisadas++;
    // Reserva de este ciclo: si algo falla antes de enviar, se libera.
    let reserva: { delete(): Promise<unknown> } | null = null;

    try {
      // 2. Estado al día (no cambia el acceso: ese lo decide la fecha). Se hace
      // dentro de una transacción que RELEE el documento: la foto de toda la
      // colección tomada al inicio puede tener minutos de antigüedad, y si el
      // cliente pagó entretanto no se debe pisar su `active` (C-1).
      if (sub.estado === "active" && sub.venceEn && Date.parse(sub.venceEn) < ahora.getTime()) {
        const r = await marcarVencidaSiCorresponde(doc.ref, ahora);
        if (r.sub) sub = r.sub as typeof sub;
        if (r.actualizada) estadosActualizados++;
      }

      // 1. Recordatorios.
      const tramo = tramoDeAviso(sub, ahora);
      if (!tramo || !sub.venceEn) continue;

      const diaVence = sub.venceEn.slice(0, 10);
      const marcador = db.collection(COLECCION_MARCADOR).doc(`${orgId}_${tramo}_${diaVence}`);
      // Se RESERVA el marcador antes de enviar (transacción: crear solo si no
      // existe). Así dos corridas simultáneas o un reintento tras un corte no
      // duplican correos. Si el envío falla por completo, se libera abajo para
      // reintentar mañana; si el proceso muere a mitad, el marcador queda y se
      // prefiere perder un recordatorio a duplicarlo.
      const reservado = await db.runTransaction(async (tx) => {
        if ((await tx.get(marcador)).exists) return false;
        tx.set(marcador, {
          organizationId: orgId,
          tramo,
          venceEn: diaVence,
          estado: "reservado",
          reservadoEn: ahora.toISOString(),
        });
        return true;
      });
      if (!reservado) {
        yaAvisadas++;
        continue;
      }
      reserva = marcador;

      const vigencia = resolverVigencia(sub, ahora);
      const plan = planConfig(sub.plan).nombre;
      const titulo =
        tramo === "corte"
          ? "Tu cuenta pasó al plan Gratuito"
          : tramo === "vence"
            ? "Tu plan venció: renuévalo"
            : `Tu plan vence en ${tramo === "1d" ? "1 día" : tramo === "3d" ? "3 días" : "7 días"}`;
      const cuerpo =
        tramo === "corte"
          ? "Terminó el período de gracia. Tus datos se conservan; renueva desde Facturación cuando quieras."
          : "Renueva desde Facturación para no perder las funciones de tu plan.";

      const n = await notificar({
        organizationId: orgId,
        evento: "suscripcion_vencimiento",
        titulo,
        cuerpo,
        tipo: tramo === "7d" || tramo === "3d" ? "warning" : "error",
        enlace: "/dashboard/billing",
        audiencia: { roles: ROLES_ADMIN },
        claveUnica: `suscripcion:${orgId}:${tramo}:${diaVence}`,
      });
      if (n.creada) avisosEnCampana++;

      const orgSnap = await db.collection("organizaciones").doc(orgId).get();
      const destinatarios = orgSnap.exists
        ? await destinatariosAdmin(orgId, orgSnap.data() as Record<string, unknown>)
        : [];
      if (destinatarios.length === 0) {
        await marcador.delete();
        sinDestinatario++;
        await avisarFalla({
          origen: "suscripciones",
          titulo: "Una suscripción por vencer no tiene a quién avisar por correo",
          detalle: [
            `Organización ${orgId} · tramo ${tramo}. Solo se avisó en la campana.`,
            "Revisar que el dueño o un administrador tenga correo.",
          ],
          gravedad: "aviso",
          claveExtra: orgId,
        });
        continue;
      }

      let enviados = 0;
      for (const destinatario of destinatarios) {
        const res = await enviarAvisoSuscripcion({
          destinatario,
          organizationId: orgId,
          tramo,
          planNombre: plan,
          venceEn: sub.venceEn,
          graciaHasta: vigencia.graciaHasta,
          enlaceFacturacion,
        });
        if (res.ok) {
          enviados++;
          reserva = null; // ya salió al menos un correo: el marcador debe quedar
        }
        else errores.push(`org ${orgId}: ${res.error ?? "error de correo"}`);
      }
      if (enviados > 0) {
        correosEnviados += enviados;
        await marcador.set({
          organizationId: orgId,
          tramo,
          venceEn: diaVence,
          estado: "enviado",
          enviadoEn: ahora.toISOString(),
          destinatarios: enviados,
        });
      } else {
        // Nadie recibió el correo: se libera la reserva para reintentar mañana.
        await marcador.delete();
      }
    } catch (err) {
      // Falló antes de enviar nada: se libera la reserva para reintentar.
      if (reserva) await reserva.delete().catch(() => undefined);
      errores.push(`org ${orgId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    suscripcionesRevisadas,
    estadosActualizados,
    correosEnviados,
    avisosEnCampana,
    yaAvisadas,
    sinDestinatario,
    errores,
  };
}

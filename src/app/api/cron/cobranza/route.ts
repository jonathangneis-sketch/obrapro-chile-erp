/**
 * GET /api/cron/cobranza
 *
 * Aviso semanal de cobranza: por cada organización con facturas emitidas
 * VENCIDAS y sin cobrar deja un aviso en la campana (SUPER_ADMIN, ADMIN y
 * CONTADOR) y manda un correo al contacto de administración. Sigue el patrón de
 * `vencimientos-rrhh`. Antes nadie recibía aviso: la antigüedad de la deuda solo
 * se veía abriendo Cuentas por cobrar.
 *
 * ── Autenticación ────────────────────────────────────────────────────────────
 * `Authorization: Bearer {CRON_SECRET}` (igual que los demás crons).
 *
 * ── Plan ─────────────────────────────────────────────────────────────────────
 * Solo organizaciones cuyo plan incluye el módulo Finanzas.
 *
 * ── Destinatario ─────────────────────────────────────────────────────────────
 * organizaciones/{orgId}.emailAdmin → emailContacto → correo de un
 * administrador de la organización. Sin ninguno solo queda la campana.
 *
 * ── Privacidad ───────────────────────────────────────────────────────────────
 * Campana, correo, logs y resumen llevan solo cantidades, monto total y días:
 * nunca clientes, RUT, folios ni correos.
 *
 * ── Idempotencia ─────────────────────────────────────────────────────────────
 * Campana: `claveUnica` por organización y día. Correo: marcador
 * `cron_cobranza/{orgId}_{AAAA-MM-DD}`, escrito solo tras un envío exitoso.
 */
import { confirmarMarcadorCron, liberarMarcadorCron, reservarMarcadorCron, type DocumentoMarcador } from "@/lib/services/cronMarcador";
import { esOrganizacionDePrueba } from "@/lib/org/organizacionPrueba";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";
import { notificar } from "@/lib/services/notificaciones/notificar";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { parecidoACorreo } from "@/lib/services/email/destinatarioRrhh";
import { correoAdministradorOrganizacion } from "@/lib/services/email/adminOrganizacion";
import { enviarAvisoCobranza } from "@/lib/services/email/avisoCobranza";
import { resumenFacturasVencidas } from "@/lib/domain/finanzas/cobranza";
import { formatCLP } from "@/lib/formato";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 300;

const COLECCION_MARCADOR = "cron_cobranza";

/** Quita direcciones de correo de un texto de error antes de registrarlo o devolverlo. */
function sinCorreos(texto: string): string {
  return texto.replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[correo]");
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const r = await ejecutarCronVigilado(
    {
      origen: "cobranza",
      presupuestoMs: presupuestoDeCron(maxDuration, 30_000),
      descripcion: "revisión de facturas vencidas por cobrar",
    },
    () => revisarCobranza(),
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
      origen: "cobranza",
      titulo: `La revisión de cobranza falló en ${resumen.errores.length} organización(es)`,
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

async function revisarCobranza() {
  const db = adminDb();
  const appOrigin = origenPublicoApp();
  const hoy = fechaISOChile();
  const orgsSnap = await db.collection("organizaciones").get();

  let organizacionesRevisadas = 0;
  let conVencidas = 0;
  let correosEnviados = 0;
  let sinCorreo = 0;
  let yaAvisadas = 0;
  const errores: string[] = [];

  for (const orgDoc of orgsSnap.docs) {
    const orgId = orgDoc.id;
    // Empresas de prueba en la base real: no generan avisos ni correos.
    if (esOrganizacionDePrueba(orgId, orgDoc.data())) continue;
    const orgData = orgDoc.data();
    let reservado: DocumentoMarcador | null = null;
    try {
      const modulo = await verificarModuloDelPlan(orgId, "finanzas");
      if (!modulo.ok) continue;
      organizacionesRevisadas++;

      const snap = await db
        .collection("finanzas_facturacion")
        .where("organizationId", "==", orgId)
        .where("estado", "==", "Pendiente")
        .get();
      const resumen = resumenFacturasVencidas(snap.docs.map((d) => d.data()), hoy);
      if (resumen.cantidad === 0) continue;
      conVencidas++;

      // ── Campana ──────────────────────────────────────────────────────────
      await notificar({
        organizationId: orgId,
        evento: "cobranza_facturas_vencidas",
        titulo: `Cobranza: ${resumen.cantidad} factura${resumen.cantidad === 1 ? "" : "s"} vencida${resumen.cantidad === 1 ? "" : "s"}`,
        cuerpo: `Suman ${formatCLP(resumen.monto)} por cobrar; la más atrasada lleva ${resumen.diasMayorAtraso} día${resumen.diasMayorAtraso === 1 ? "" : "s"}. Revisa el detalle en Cuentas por cobrar.`,
        tipo: "warning",
        enlace: "/dashboard/finanzas/cxc",
        audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "CONTADOR"] },
        claveUnica: `cobranza_vencida:${orgId}:${hoy}`,
      });

      // ── Correo ───────────────────────────────────────────────────────────
      const marcador = db.collection(COLECCION_MARCADOR).doc(`${orgId}_${hoy}`);
      const destinatario =
        [orgData.emailAdmin, orgData.emailContacto].find(parecidoACorreo)?.trim() ??
        (await correoAdministradorOrganizacion(orgId, orgData.members));
      if (!destinatario) {
        sinCorreo++;
        continue;
      }
      // Se reserva ANTES de enviar: dos corridas simultáneas no duplican el correo.
      if (!(await reservarMarcadorCron(marcador, { organizationId: orgId, dia: hoy }))) {
        yaAvisadas++;
        continue;
      }
      reservado = marcador;
      const resultado = await enviarAvisoCobranza({
        destinatario,
        organizationId: orgId,
        resumen,
        enlace: `${appOrigin}/dashboard/finanzas/cxc`,
      });
      if (resultado.ok) {
        correosEnviados++;
        await confirmarMarcadorCron(marcador, {
          organizationId: orgId,
          dia: hoy,
          enviadoEn: new Date().toISOString(),
          facturas: resumen.cantidad,
        });
      } else {
        await liberarMarcadorCron(marcador);
        errores.push(`org ${orgId}: ${sinCorreos(resultado.error ?? "error desconocido")}`);
      }
    } catch (err) {
      if (reservado) await liberarMarcadorCron(reservado);
      errores.push(`org ${orgId}: ${sinCorreos(String(err))}`);
    }
  }

  return { organizacionesRevisadas, conVencidas, correosEnviados, sinCorreo, yaAvisadas, errores };
}

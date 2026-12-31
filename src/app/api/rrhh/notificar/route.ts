/**
 * POST /api/rrhh/notificar
 *
 * Envía notificaciones masivas de liquidaciones a los trabajadores con correo
 * registrado en su ficha del portal.
 *
 * ── Historial ───────────────────────────────────────────────────────────────
 * Antes (2026-08-13): este endpoint era público, no enviaba nada, y mentía
 * devolviendo 200 OK. Se corrigió con un 501 honesto. Ahora está implementado
 * de verdad con Resend + autenticación + rate limiting.
 *
 * ── Body esperado ────────────────────────────────────────────────────────────
 * {
 *   "liquidaciones": [{ "id": string, "trabajadorId": string }],
 *   "portalOrigin": string   // ej. "https://tuempresa.obrapro.cl"
 * }
 *
 * ── Comportamiento ────────────────────────────────────────────────────────
 * - Ignora trabajadores sin correo en la ficha del portal.
 * - Si Resend no está configurado, informa pero NO falla el 200: el documento
 *   YA fue emitido y archivado — el correo es opcional.
 * - Devuelve conteo: notificados, sin correo, con error.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { notificarLiquidacion } from "@/lib/services/email/rrhhNotificaciones";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime    = "nodejs";
export const maxDuration = 60;

const LIMITE_NOTIFICAR = { maxRequests: 5, windowMs: 60_000 };

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
  }
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`notificar:${sesion.uid}`, LIMITE_NOTIFICAR);
  if (!limite.allowed) {
    return NextResponse.json(
      { success: false, error: "Demasiados envíos en poco tiempo. Espera un minuto." },
      { status: 429 },
    );
  }

  let liquidaciones: { id: string; trabajadorId: string }[] = [];
  try {
    const body = await req.json();
    if (Array.isArray(body.liquidaciones)) liquidaciones = body.liquidaciones;
  } catch {
    return NextResponse.json({ success: false, error: "Body inválido." }, { status: 400 });
  }

  if (liquidaciones.length === 0) {
    return NextResponse.json({ success: false, error: "No se especificaron liquidaciones." }, { status: 400 });
  }

  const portalOrigin = resolverAppOrigin(req);
  const db = adminDb();

  let notificados  = 0;
  let sinCorreo    = 0;
  let conError     = 0;
  const errores: string[] = [];

  // Para cada liquidación, intentamos notificar en paralelo (máx. 10 a la vez)
  const chunks: typeof liquidaciones[] = [];
  for (let i = 0; i < liquidaciones.length; i += 10) chunks.push(liquidaciones.slice(i, i + 10));

  for (const chunk of chunks) {
    await Promise.all(chunk.map(async (liq) => {
      try {
        // 1. Leer liquidación y trabajador en paralelo
        const [liqSnap, trabSnap] = await Promise.all([
          db.collection("liquidaciones_sueldo").doc(liq.id).get(),
          db.collection("trabajadores").doc(liq.trabajadorId).get(),
        ]);

        if (!liqSnap.exists || !trabSnap.exists) { sinCorreo++; return; }

        const liqData  = liqSnap.data()!;
        const trabData = trabSnap.data()!;

        // Solo notificamos si la liquidación y el trabajador son de la organización
        // de la sesión, y la liquidación es de ESE trabajador: los dos ids llegan
        // del navegador.
        if (
          liqData.organizationId !== sesion.organizationId ||
          trabData.organizationId !== sesion.organizationId ||
          liqData.trabajadorId !== liq.trabajadorId
        ) { sinCorreo++; return; }

        // 2. Obtener correo del trabajador (ficha del portal)
        const portalSnap = await db.collection("portal_trabajadores")
          .where("trabajadorId", "==", liq.trabajadorId)
          .limit(1)
          .get();

        const correo = portalSnap.docs[0]?.data()?.correo ?? trabData.correo ?? null;
        if (!correo) { sinCorreo++; return; }

        // 3. Enviar email
        const resultado = await notificarLiquidacion({
          destinatario:     correo,
          nombreTrabajador: `${trabData.nombres ?? ""} ${trabData.apellidos ?? ""}`.trim(),
          periodo:          liqData.periodo ?? "",
          alcanceLiquido:   liqData.alcanceLiquido ?? 0,
          portalUrl:        `${portalOrigin}/portal/remuneraciones`,
        });

        if (resultado.ok) {
          notificados++;
          // Registrar el envío en Firestore para auditoría
          await db.collection("liquidaciones_sueldo").doc(liq.id).update({
            notificadoEn:  new Date().toISOString(),
            notificadoA:   correo,
          });
        } else {
          conError++;
          console.error(`[rrhh/notificar] ${liq.id}: ${resultado.error ?? "error desconocido"}`);
          errores.push(`${liq.id}: no se pudo enviar el correo`);
        }
      } catch (err) {
        conError++;
        console.error(`[rrhh/notificar] ${liq.id}:`, err);
        errores.push(`${liq.id}: no se pudo procesar la notificación`);
      }
    }));
  }

  return NextResponse.json({
    success:    true,
    notificados,
    sinCorreo,
    conError,
    errores:    errores.length > 0 ? errores : undefined,
    mensaje:    `Se notificó a ${notificados} trabajador(es). ${sinCorreo} sin correo registrado. ${conError} con error.`,
  });
}

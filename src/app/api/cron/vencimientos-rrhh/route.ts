/**
 * GET /api/cron/vencimientos-rrhh
 *
 * Tarea programada (Vercel Cron, schedule en vercel.json: 0 12 * * * = 08:00 Chile)
 * que revisa los vencimientos de TODA la nómina de TODAS las organizaciones activas
 * y envía un correo de resumen al responsable RRHH de cada una.
 *
 * ── Autenticación ────────────────────────────────────────────────────────────
 * Vercel Cron inyecta el header Authorization: Bearer {CRON_SECRET}. Sin este
 * header válido, la ruta devuelve 401. No requiere idToken de usuario.
 *
 * ── Estrategia de correo ─────────────────────────────────────────────────────
 * Solo envía si hay alertas de nivel "vencido", "critico" o "urgente".
 * "proximo" (>15 días) se omite del correo para no generar ruido diario;
 * quien quiera ver el cuadro completo usa el panel.
 *
 * ── Correo del responsable ───────────────────────────────────────────────────
 * Se lee de organizaciones/{orgId}.emailRrhh. Si no existe, se usa el campo
 * emailContacto y como último fallback emailAdmin. Si ninguno está disponible
 * se omite esa organización y se loguea en consola.
 *
 * ── Escalabilidad ────────────────────────────────────────────────────────────
 * Para decenas de organizaciones funciona perfectamente. Para cientos, separar
 * por un mensaje de cola (Cloud Tasks / Vercel Queue) — no es el caso hoy.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { calcularVencimientosNomina } from "@/lib/services/vencimientosRRHHService";
import { notificarVencimientosEmpleador } from "@/lib/services/email/rrhhNotificaciones";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import type { Trabajador } from "@/types/rrhh";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 min — suficiente para N organizaciones

const NIVELES_QUE_NOTIFICAN = new Set(["vencido", "critico", "urgente"]);

export async function GET(req: NextRequest) {
  // ── 1. Autenticación por CRON_SECRET ──────────────────────────────────────
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!cronSecret || token !== cronSecret) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const db = adminDb();
  const appOrigin = process.env.NEXT_PUBLIC_APP_URL ?? "https://obrapro.cl";

  // ── 2. Cargar todas las organizaciones activas ─────────────────────────────
  const orgsSnap = await db.collection("organizaciones").get();

  let organizacionesRevisadas = 0;
  let correosEnviados = 0;
  let sinCorreo = 0;
  let sinAlertas = 0;
  const errores: string[] = [];

  for (const orgDoc of orgsSnap.docs) {
    const orgData = orgDoc.data();
    const orgId = orgDoc.id;

    // Correo de destino: intentar emailRrhh → emailContacto → emailAdmin
    const emailDestino: string | null =
      orgData.emailRrhh ??
      orgData.emailContacto ??
      orgData.emailAdmin ??
      null;

    if (!emailDestino) {
      sinCorreo++;
      console.warn(`[cron/vencimientos] org ${orgId} sin correo RRHH configurado — omitida.`);
      continue;
    }

    try {
      // ── 3. Cargar la nómina de la organización ─────────────────────────────
      const trabajadoresSnap = await db
        .collection("trabajadores")
        .where("organizationId", "==", orgId)
        .get();

      const trabajadores = trabajadoresSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Trabajador,
      );

      if (trabajadores.length === 0) { sinAlertas++; continue; }

      // ── 4. Calcular alertas y filtrar las que merecen correo ───────────────
      // El mapa de días usados alimenta la alerta de feriado acumulado
      // (Art. 70): sin él, asumiría 0 días usados para todos y sobre-alertaría
      // a cualquiera que sí haya tomado vacaciones aprobadas. El de contratos
      // previos alimenta la de segunda renovación (Art. 159 N°4) — antes de
      // esta auditoría (2026-09-30) el cron no lo pasaba, dejándola muerta.
      const [diasUsadosPorTrabajador, contratosPreviosPorTrabajador] = await Promise.all([
        liquidacionAdminRepository.diasFeriadoUsadosPorOrganizacion(orgId),
        liquidacionAdminRepository.contratosPreviosPorOrganizacion(orgId),
      ]);
      const todasLasAlertas = calcularVencimientosNomina(
        trabajadores,
        new Date(),
        diasUsadosPorTrabajador,
        contratosPreviosPorTrabajador,
      );
      const alertasUrgentes = todasLasAlertas.filter((a) =>
        NIVELES_QUE_NOTIFICAN.has(a.nivel),
      );

      organizacionesRevisadas++;

      if (alertasUrgentes.length === 0) { sinAlertas++; continue; }

      // ── 5. Enviar correo ──────────────────────────────────────────────────
      const resultado = await notificarVencimientosEmpleador({
        destinatario: emailDestino,
        empresaNombre: orgData.razonSocial ?? orgData.nombre ?? orgId,
        alertas: alertasUrgentes.map((a) => ({
          trabajadorNombre: a.trabajadorNombre,
          rut: a.rut,
          tipo: a.tipo,
          detalle: a.detalle,
          diasRestantes: a.diasRestantes,
          nivel: a.nivel,
          accionSugerida: a.accionSugerida,
        })),
        panelUrl: `${appOrigin}/dashboard/rrhh/vencimientos`,
      });

      if (resultado.ok) {
        correosEnviados++;
      } else {
        errores.push(`org ${orgId}: ${resultado.error ?? "error desconocido"}`);
      }
    } catch (err) {
      errores.push(`org ${orgId}: ${String(err)}`);
    }
  }

  return NextResponse.json({
    ok: true,
    organizacionesRevisadas,
    correosEnviados,
    sinCorreo,
    sinAlertas,
    errores: errores.length > 0 ? errores : undefined,
  });
}

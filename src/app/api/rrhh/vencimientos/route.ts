import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { ROLES_NOMINA, verificarSesionStaff } from "@/lib/auth/apiSession";
import type { Trabajador } from "@/types/rrhh";
import {
  calcularVencimientosNomina,
  resumirVencimientos,
  calcularCumpleanosNomina,
} from "@/lib/services/vencimientosRRHHService";
import { conDatosDelContrato, contarContratos } from "@/lib/domain/hr/fichaDesdeContrato";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";

/**
 * GET /api/rrhh/vencimientos
 *
 * Devuelve las alertas de vencimiento de la nómina de la organización del
 * usuario autenticado (contratos a plazo fijo, visas, acreditaciones técnicas,
 * exámenes ocupacionales, ODI y EPP pendientes).
 *
 * ── Por qué existe además de la página ──────────────────────────────────────
 * La página `/dashboard/rrhh/vencimientos` calcula lo mismo en el cliente, y
 * eso está bien para una vista que el usuario abre a propósito. Pero hay dos
 * consumidores que NO pueden hacerlo así:
 *
 *  1. El badge de notificaciones del dashboard, que necesita el conteo sin
 *     traerse toda la nómina al navegador en cada carga.
 *  2. Una tarea programada (Cloud Function / cron) que revise a diario y avise
 *     por correo — no hay navegador donde ejecutar el cálculo.
 *
 * Ambos comparten el MISMO motor (`vencimientosRRHHService`, lógica pura), así
 * que la regla de negocio no se duplica ni puede divergir entre la pantalla y
 * el correo. Ése era justamente el problema del hook de Órdenes de Compra
 * antes de migrarlo al Application Service.
 *
 * `?resumen=1` devuelve solo los conteos, que es lo que necesita el badge.
 *
 * Auth: `Authorization: Bearer <idToken>` de una sesión de staff con rol de
 * nómina (SUPER_ADMIN, ADMIN, RRHH, CONTADOR). El `organizationId` se resuelve
 * SIEMPRE desde el claim del token, nunca desde la query string — de lo
 * contrario cualquiera podría leer la nómina de otra organización.
 */
export async function GET(req: NextRequest) {
  // Antes: `verifyIdToken` a secas y, sin claim, caía a `org_${uid}`. Cualquier
  // miembro de la organización (un bodeguero, un lector) o una cuenta de portal
  // recibía las alertas de TODA la nómina: contratos, visas, exámenes médicos y
  // cumpleaños con nombre. Ahora exige sesión de staff con revocación
  // comprobada y un rol de nómina, igual que `/api/rrhh/notificar`.
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { organizationId } = auth.sesion;

  try {
    // Se leen todos los trabajadores de la organización, no solo los activos:
    // el propio motor descarta finiquitados e inactivos. Filtrar acá por
    // estado duplicaría esa regla en dos lugares y abriría la puerta a que
    // diverjan.
    const snap = await adminDb()
      .collection("trabajadores")
      .where("organizationId", "==", organizationId)
      .get();

    const trabajadores = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as Trabajador,
    );

    // Alimenta la alerta de feriado acumulado (Art. 70) con lo realmente
    // aprobado, para no sobre-alertar a quien sí ha tomado sus vacaciones, y
    // la de segunda renovación (Art. 159 N°4) con el conteo real de
    // contratos históricos — antes de esta auditoría (2026-09-30) siempre
    // se pasaba 0, dejando esa alerta legal muerta pese a estar bien
    // calculada y probada.
    const [diasUsadosPorTrabajador, contratos] = await Promise.all([
      liquidacionAdminRepository.diasFeriadoUsadosPorOrganizacion(organizationId),
      liquidacionAdminRepository.contratosPorOrganizacion(organizationId),
    ]);
    const alertas = calcularVencimientosNomina(
      conDatosDelContrato(trabajadores, contratos),
      new Date(),
      diasUsadosPorTrabajador,
      contarContratos(contratos),
    );
    const resumen = resumirVencimientos(alertas);
    const cumpleanos = calcularCumpleanosNomina(trabajadores);

    const soloResumen = req.nextUrl.searchParams.get("resumen") === "1";
    return NextResponse.json(
      soloResumen ? { resumen, cumpleanos } : { resumen, alertas, cumpleanos },
    );
  } catch (err) {
    console.error("Error in /api/rrhh/vencimientos:", err);
    return NextResponse.json(
      { error: "No se pudieron calcular los vencimientos." },
      { status: 500 },
    );
  }
}

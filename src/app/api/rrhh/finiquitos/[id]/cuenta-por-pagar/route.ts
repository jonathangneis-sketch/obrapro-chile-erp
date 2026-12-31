/**
 * POST /api/rrhh/finiquitos/[id]/cuenta-por-pagar
 *
 * Deja el total del finiquito como cuenta por pagar en Finanzas. Antes ninguna
 * pantalla de dinero leía los finiquitos: una indemnización de millones no
 * aparecía ni en Cuentas por pagar ni en el flujo de caja.
 *
 * Va por el servidor porque RR.HH. no escribe en Finanzas según las reglas. El
 * monto sale del finiquito guardado, nunca de la petición. Repetir no duplica, y
 * una cuenta ya pagada o anulada no se toca.
 */
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { adminDb } from "@/lib/firebaseAdmin";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import type { Finiquito } from "@/types/rrhh";

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;
  const soloLectura = denyIfReadOnly(sesion.role);
  if (soloLectura) return soloLectura;
  const modulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!modulo.ok) return NextResponse.json({ error: modulo.error }, { status: modulo.status });
  const limite = await checkRateLimit(`cxp-finiquito:${sesion.uid}`, { maxRequests: 300, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
  }

  try {
    const db = adminDb();
    const cuentaRef = db.collection("finanzas_facturacion").doc(`nomina_finiquito_${id}`);
    const r = await db.runTransaction(async (tx) => {
      const finiquito = (await tx.get(db.collection("finiquitos").doc(id))).data() as Finiquito | undefined;
      if (!finiquito || finiquito.organizationId !== sesion.organizationId) return { status: 404 };
      const monto = Math.round(Number(finiquito.total));
      const termino = finiquito.fechaTermino?.toDate?.();
      if (!termino || !Number.isFinite(monto)) return { status: 422 };
      if (monto <= 0) return { status: 200, estado: "sin_monto" };

      const previa = (await tx.get(cuentaRef)).data();
      if (previa) {
        if (previa.estado !== "Pendiente" || previa.monto === monto) return { status: 200, estado: "sin_cambios" };
        tx.update(cuentaRef, { monto, updatedAt: new Date().toISOString() });
        return { status: 200, estado: "actualizada" };
      }
      // Vence el día del término: es cuando nace la deuda. No se le suma el plazo
      // legal de pago; adelantarla en el flujo de caja es el lado prudente.
      const fecha = fechaISOChile(termino);
      tx.set(cuentaRef, {
        organizationId: sesion.organizationId,
        origen: "nomina",
        concepto: "finiquito",
        finiquitoId: id,
        numeroFactura: `FIN-${fecha}-${id.slice(0, 5)}`,
        entidad: `${finiquito.trabajadorNombre ?? "Trabajador"} (${finiquito.trabajadorRut ?? "sin RUT"})`,
        tipo: "Recibida (Compra)",
        monto,
        fechaEmision: fecha,
        fechaVencimiento: fecha,
        estado: "Pendiente",
        creadoEn: FieldValue.serverTimestamp(),
      });
      return { status: 200, estado: "creada" };
    });
    if (r.status === 404) return NextResponse.json({ error: "Finiquito no encontrado." }, { status: 404 });
    if (r.status === 422) {
      return NextResponse.json({ error: "El finiquito no tiene un total o una fecha de término válidos." }, { status: 422 });
    }
    return NextResponse.json({ ok: true, estado: r.estado });
  } catch (error) {
    console.error("[api/rrhh/finiquitos/cuenta-por-pagar] Error:", error);
    return NextResponse.json({ error: "No se pudo registrar la cuenta por pagar." }, { status: 500 });
  }
}

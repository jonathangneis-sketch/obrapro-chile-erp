/**
 * ObraPro Chile — Procesador de pagos de Flow (server-only).
 *
 * Una sola función, `procesarPagoFlow(token)`, aplica el estado real de un pago
 * a la orden y a la suscripción. La usan el webhook de confirmación
 * (`/api/billing/webhook`) y la página de retorno (`/api/billing/retorno`), para
 * que el plan no dependa de un único camino de aviso (COB-01/COB-07).
 *
 * ── Por qué es seguro activar un plan solo con el `token` ───────────────────
 * El `token` que llega por el aviso o por la vuelta del usuario NO es la
 * prueba de pago: es solo una referencia. La autoridad es la consulta firmada
 * `payment/getStatus` que ESTE servidor hace a Flow con su clave secreta:
 *  1. el token lo emite Flow al crear el pago y se guardó en la orden que
 *     nosotros creamos (`billing_orders.flowToken`): un token inventado no
 *     calza con ninguna orden y Flow no lo reconoce (4xx);
 *  2. el estado (pagado o no) lo informa Flow, nunca el cuerpo de la llamada;
 *  3. se exige que la orden que Flow reporta sea la nuestra (`commerceOrder`),
 *     que el monto sea al menos el de la orden y que la moneda sea CLP;
 *  4. cada orden se paga una sola vez: se aplica dentro de una transacción y
 *     `paid` cierra la idempotencia (dos avisos simultáneos no extienden dos
 *     veces).
 * La firma `s` del aviso, si Flow la envía, es una validación adicional pero ya
 * no un requisito: la documentación pública de Flow solo garantiza el `token`.
 *
 * ── Estados de la orden ─────────────────────────────────────────────────────
 *  pending → paid | rejected | cancelled | revision_manual
 * Solo `paid` es definitivo. `rejected`, `cancelled` y `revision_manual` se
 * vuelven a consultar a Flow si llega otro aviso (COB-06): si Flow permitiera
 * reintentar el pago con el mismo token, el pago posterior sí activaría el plan.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { FlowApiError, getFlowPaymentStatus } from "@/lib/services/flowService";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { sumarUnMes } from "@/lib/utils/sumarUnMes";
import { estaAlDia } from "@/lib/billing/vigencia";
import { OFERTA_PLANES_VIGENTE } from "@/types/billing";

export type ResultadoPago =
  | { resultado: "activada"; orgId: string; plan: string; venceEn: string }
  | { resultado: "ya_pagada" }
  | { resultado: "pendiente" }
  | { resultado: "rechazada" }
  | { resultado: "anulada" }
  | { resultado: "revision_manual" }
  /** Flow no reconoce el token y tampoco existe una orden nuestra con él. */
  | { resultado: "token_desconocido" }
  /** Flow conoce el pago pero aún no hay orden guardada (carrera con el checkout). */
  | { resultado: "sin_orden" };

const ESTADOS_FLOW = { pendiente: 1, pagado: 2, rechazado: 3, anulado: 4 } as const;

const buscarOrden = async (token: string) => {
  const snap = await adminDb()
    .collection("billing_orders")
    .where("flowToken", "==", token)
    .limit(1)
    .get();
  return snap.empty ? null : snap.docs[0];
};

/**
 * Consulta el estado real a Flow y lo aplica. Lanza ante fallas transitorias
 * (Flow caído, base caída) para que quien llama responda 500 y Flow reintente.
 */
export async function procesarPagoFlow(
  token: string,
  ahora: Date = new Date(),
): Promise<ResultadoPago> {
  let status;
  try {
    status = await getFlowPaymentStatus(token);
  } catch (e) {
    // 4xx de Flow: token que no reconoce (o parámetros inválidos). Si además no
    // es de ninguna orden nuestra, es ruido o un intento de sondeo.
    if (e instanceof FlowApiError && e.esClienteError) {
      const orden = await buscarOrden(token);
      if (!orden) return { resultado: "token_desconocido" };
    }
    throw e;
  }

  const orderDoc = await buscarOrden(token);
  if (!orderDoc) return { resultado: "sin_orden" };
  const order = orderDoc.data() as {
    estado?: string;
    amount?: number;
    commerceOrder?: string;
    orgId?: string;
    plan?: string;
  };

  // Idempotencia: solo `paid` cierra la orden.
  if (order.estado === "paid") return { resultado: "ya_pagada" };

  if (status.status === ESTADOS_FLOW.pagado) {
    // Flow podría devolver el monto como número o como texto numérico ("119990"):
    // se acepta ambos, pero SOLO si es un número finito. La exigencia no se
    // relaja: sigue siendo monto >= orden (el pago de menos es el riesgo).
    const montoPagado =
      typeof status.amount === "number"
        ? status.amount
        : typeof status.amount === "string" && (status.amount as string).trim() !== ""
          ? Number(status.amount)
          : NaN;
    const montoOk = Number.isFinite(montoPagado) && montoPagado >= Number(order.amount ?? 0);
    // La orden que Flow reporta DEBE ser la nuestra (antes, si faltaba, pasaba).
    const ordenOk = Boolean(status.commerceOrder) && status.commerceOrder === order.commerceOrder;
    // La orden se crea siempre en CLP; si Flow informara otra moneda, no coincide.
    const monedaOk = typeof status.currency !== "string" || status.currency === "CLP";
    if (!montoOk || !ordenOk || !monedaOk) {
      await orderDoc.ref.update({
        estado: "revision_manual",
        flowStatus: status.status,
        motivo: "monto_orden_o_moneda_no_coincide",
        procesadoEn: ahora.toISOString(),
      });
      await avisarFalla({
        origen: "billing-webhook",
        titulo: "Pago de Flow que no coincide con su orden: revisar a mano",
        detalle: [
          `Orden ${order.commerceOrder}: esperado monto ${order.amount} CLP; Flow reportó monto ${String(status.amount)} ${status.currency ?? "(sin moneda)"} y orden ${status.commerceOrder ?? "(sin orden)"}.`,
          "No se activó ningún plan. Si el cliente sí pagó, revisar el panel de Flow y activar o reembolsar manualmente.",
        ],
        gravedad: "critica",
        claveExtra: String(order.commerceOrder ?? "sin-orden"),
      });
      return { resultado: "revision_manual" };
    }

    const db = adminDb();
    const subRef = db.collection("subscriptions").doc(order.orgId as string);
    // Transacción: leer la orden, comprobar que sigue sin pagarse y escribir la
    // suscripción. Dos avisos simultáneos del mismo pago no extienden dos veces.
    const venceEn = await db.runTransaction(async (tx) => {
      const ordenActual = await tx.get(orderDoc.ref);
      if ((ordenActual.data() as { estado?: string } | undefined)?.estado === "paid") {
        return null;
      }
      const subSnap = await tx.get(subRef);
      const sub = (subSnap.exists ? subSnap.data() : undefined) as
        | {
            estado?: string;
            plan?: string;
            venceEn?: string;
            activadoEn?: string;
            creadoEn?: string;
            ultimoPagoOrden?: string;
            cancelaAlVencer?: boolean;
          }
        | undefined;

      // COB-05: pagar por adelantado o dos veces no pierde días. Si la
      // suscripción sigue al día, el nuevo mes parte desde el vencimiento actual.
      const alDia = estaAlDia(sub, ahora);
      const yaAplicado = sub?.ultimoPagoOrden === order.commerceOrder;
      const base = alDia && sub?.venceEn ? new Date(sub.venceEn) : ahora;
      const nuevoVence = yaAplicado && sub?.venceEn ? new Date(sub.venceEn) : sumarUnMes(base);

      if (!yaAplicado) {
        tx.set(
          subRef,
          {
            orgId: order.orgId,
            plan: order.plan,
            estado: "active",
            flowCommerceOrder: order.commerceOrder,
            flowToken: token,
            ultimoPagoOrden: order.commerceOrder,
            activadoEn: alDia && sub?.activadoEn ? sub.activadoEn : ahora.toISOString(),
            venceEn: nuevoVence.toISOString(),
            // COB-20: `creadoEn` solo se escribe la primera vez.
            creadoEn: sub?.creadoEn ?? ahora.toISOString(),
            actualizadoEn: ahora.toISOString(),
            // Volver a pagar anula una cancelación pendiente.
            cancelaAlVencer: false,
            // Entrar a Constructora desde otro plan = oferta vigente (5 obras).
            // Renovar un `pro` anterior NO lo marca: conserva lo contratado.
            ...(order.plan === "pro" && sub?.plan !== "pro"
              ? { ofertaPlanes: OFERTA_PLANES_VIGENTE }
              : {}),
          },
          { merge: true },
        );
      }
      tx.update(orderDoc.ref, {
        estado: "paid",
        flowStatus: status.status,
        procesadoEn: ahora.toISOString(),
      });
      return nuevoVence.toISOString();
    });

    if (venceEn === null) return { resultado: "ya_pagada" };
    console.log(
      `[billing] Suscripción activada: org=${order.orgId} plan=${order.plan}`,
    );
    return {
      resultado: "activada",
      orgId: order.orgId as string,
      plan: String(order.plan),
      venceEn,
    };
  }

  if (status.status === ESTADOS_FLOW.rechazado || status.status === ESTADOS_FLOW.anulado) {
    const nuevo = status.status === ESTADOS_FLOW.rechazado ? "rejected" : "cancelled";
    if (order.estado !== nuevo) {
      await orderDoc.ref.update({
        estado: nuevo,
        flowStatus: status.status,
        procesadoEn: ahora.toISOString(),
      });
    }
    return { resultado: nuevo === "rejected" ? "rechazada" : "anulada" };
  }

  // status 1 (pendiente: transferencia o pago diferido) u otro código: no se
  // toca la orden; el aviso posterior de "pagado" sí se procesará.
  return { resultado: "pendiente" };
}

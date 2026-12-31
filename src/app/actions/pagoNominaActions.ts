"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { ROLES_COBRO_EDP, esFechaISOReal, esIdDocumentoSeguro } from "@/lib/domain/finanzas/cobroEdp";
import { motivoNoPagable } from "@/lib/domain/hr/liquidacionPago";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const NO_ENCONTRADA = "No se encontró esta cuenta por pagar en tu organización.";

export type PagarCuentaNominaResultado = { ok: true; yaPagada: boolean } | { ok: false; error: string };

/**
 * Marca como pagada una cuenta por pagar nacida de una liquidación (sueldo o
 * Previred). Un borrador no se paga: puede cambiar y todavía no es un documento.
 * Al pagar el sueldo, la liquidación queda pagada en la misma transacción, para
 * que Finanzas y RR.HH. digan lo mismo. La organización sale del token.
 */
export async function pagarCuentaNominaAction(
  idToken: string,
  facturaId: string,
  fechaPago?: string,
): Promise<PagarCuentaNominaResultado> {
  try {
    if (!esIdDocumentoSeguro(facturaId)) throw new Error(NO_ENCONTRADA);
    const hoy = fechaISOChile();
    if (fechaPago !== undefined && (!esFechaISOReal(fechaPago) || fechaPago > hoy)) {
      throw new Error("La fecha de pago no es válida o es futura.");
    }

    const auth = await verificarSesionStaffPorIdToken(idToken, ROLES_COBRO_EDP);
    if (!auth.ok) throw new Error(auth.error);
    const { sesion } = auth;
    if (!sesion.organizationId) throw new Error("No autorizado: la sesión no tiene organización asociada.");
    if (sesion.role === "lector") throw new Error("No autorizado: tu rol es de solo lectura.");
    const modulo = await verificarModuloDelPlan(sesion.organizationId, "finanzas");
    if (!modulo.ok) throw new Error(modulo.error);

    const db = adminDb();
    const facturaRef = db.collection("finanzas_facturacion").doc(facturaId);
    const fecha = fechaPago ?? hoy;

    const r = await db.runTransaction(async (tx) => {
      const cuenta = (await tx.get(facturaRef)).data();
      if (!cuenta || cuenta.organizationId !== sesion.organizationId) throw new Error(NO_ENCONTRADA);
      if (cuenta.origen !== "nomina" || !esIdDocumentoSeguro(cuenta.liquidacionId)) {
        throw new Error("Esta cuenta por pagar no proviene de una liquidación.");
      }
      if (cuenta.estado === "Anulada") throw new Error("La cuenta por pagar está anulada.");
      if (cuenta.estado === "Pagada") return { yaPagada: true, liquidacionPagada: undefined };

      const liqRef = db.collection("liquidaciones_sueldo").doc(cuenta.liquidacionId);
      const liq = (await tx.get(liqRef)).data() as LiquidacionSueldo | undefined;
      if (!liq || liq.organizationId !== sesion.organizationId) {
        throw new Error("La liquidación de esta cuenta ya no existe: anula la cuenta por pagar.");
      }
      if (liq.estado === "borrador") {
        throw new Error("La liquidación está en borrador. Emítela en RR.HH. antes de pagarla.");
      }

      const ahora = new Date().toISOString();
      tx.update(facturaRef, { estado: "Pagada", fechaPago: fecha, liquidacionBorrador: false, updatedAt: ahora });
      const pagaSueldo = cuenta.concepto === "sueldo_liquido" && motivoNoPagable(liq) === null;
      if (pagaSueldo) tx.update(liqRef, { estado: "pagada", pagadaEn: ahora });
      return { yaPagada: false, liquidacionPagada: pagaSueldo ? liqRef.id : undefined };
    });

    if (r.liquidacionPagada) {
      await registrarAuditoria({
        organizationId: sesion.organizationId,
        entidad: "liquidacion_sueldo",
        entidadId: r.liquidacionPagada,
        accion: "pagada",
        realizadoPor: sesion.uid,
        rolUsuario: sesion.rolAplicacion,
        valorNuevo: { estado: "pagada", fechaPago: fecha },
        motivo: "Cuenta por pagar del sueldo marcada como pagada en Finanzas",
      });
    }
    return { ok: true, yaPagada: r.yaPagada };
  } catch (err) {
    console.error("[pagarCuentaNominaAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo registrar el pago. Inténtalo de nuevo.") };
  }
}

"use server";

import { MENSAJE_EDP_BLOQUEADO_EJEMPLO, esIdObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import {
  ROLES_COBRO_EDP,
  esFechaISOReal,
  esIdDocumentoSeguro,
  evaluarCobro,
  montoEsperadoCobro,
} from "@/lib/domain/finanzas/cobroEdp";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

export interface RegistrarCobroEdpEntrada {
  /** Documento que se cobra: la factura emitida o la cuenta por cobrar del EDP. */
  origen: "factura" | "cxc";
  id: string;
  /** YYYY-MM-DD; si falta, hoy en Chile. No puede ser futura. */
  fechaPago?: string;
  /** Monto abonado según el banco. Si falta, el cobro se da por completo. */
  montoCobrado?: number;
  /**
   * Movimiento bancario que se concilia (Tesorería). Con él, el abono se lee
   * del propio movimiento en el servidor y se ACUMULA en el EDP: dos abonos
   * parciales (60 % + 40 %) terminan dejando el cobro pagado, y el mismo
   * movimiento nunca se cuenta dos veces.
   */
  movimientoId?: string;
}

export interface RegistrarCobroEdpResultado {
  ok: boolean;
  /** El cobro ya estaba registrado completo: no se escribió nada. */
  yaCobrado?: boolean;
  /** El abono no cubre lo esperado: no se marcó nada como pagado. */
  parcial?: boolean;
  saldoPendiente?: number;
  error?: string;
}

const NO_ENCONTRADO = "No se encontró el documento de cobro en tu organización.";
const COL_FACTURAS = "finanzas_facturacion";
const COL_CXC = "cuentas_por_cobrar";
const COL_MOVIMIENTOS = "finanzas_movimientos_bancarios";

type Doc = Record<string, unknown>;

/**
 * Registra el cobro de una factura (o cuenta por cobrar) nacida de un estado
 * de pago y deja el EDP como pagado, TODO en una sola transacción con el Admin
 * SDK. Antes el navegador intentaba marcar el EDP aparte y las reglas lo
 * negaban (el EDP solo se modifica desde el servidor), así que la factura
 * quedaba «Pagada» y el EDP «pendiente».
 *
 * - Valida sesión, rol (`ROLES_COBRO_EDP`), plan (módulo Finanzas) y que el
 *   documento, el proyecto y el EDP sean de la organización de quien llama.
 * - Idempotente: repetir la llamada no reescribe nada; si un cobro antiguo
 *   dejó la factura pagada y el EDP pendiente, lo repara.
 * - Mantiene alineados factura, cuenta por cobrar y EDP: si una escritura
 *   falla, la transacción entera se revierte (nunca quedan en estados
 *   distintos) y el usuario ve el error para reintentar.
 * - Un abono menor al líquido esperado (parcial) no marca nada como pagado.
 * - Abonos parciales por movimiento bancario: lo ya abonado queda en el EDP
 *   (`montoAbonado` + `movimientosAbonados`, dentro de la misma transacción) y
 *   cada abono nuevo se evalúa sumado a lo anterior; cuando el acumulado cubre
 *   el líquido esperado, se marca pagado igual que un cobro completo. Un
 *   movimiento ya contado no vuelve a sumar (idempotente).
 */
export async function registrarCobroEdpAction(
  idToken: string,
  entrada: RegistrarCobroEdpEntrada,
): Promise<RegistrarCobroEdpResultado> {
  try {
    const origen = entrada?.origen;
    if (origen !== "factura" && origen !== "cxc") throw new Error("El tipo de documento a cobrar no es válido.");
    if (!esIdDocumentoSeguro(entrada.id)) throw new Error("El identificador del documento no es válido.");
    const hoy = fechaISOChile();
    if (entrada.fechaPago !== undefined) {
      if (!esFechaISOReal(entrada.fechaPago)) throw new Error("La fecha de pago no es válida.");
      if (entrada.fechaPago > hoy) throw new Error("La fecha de pago no puede ser futura.");
    }
    if (
      entrada.montoCobrado !== undefined &&
      (typeof entrada.montoCobrado !== "number" || !Number.isFinite(entrada.montoCobrado) || entrada.montoCobrado < 0)
    ) {
      throw new Error("El monto cobrado no es válido.");
    }
    if (entrada.movimientoId !== undefined && !esIdDocumentoSeguro(entrada.movimientoId)) {
      throw new Error("El identificador del movimiento bancario no es válido.");
    }

    const auth = await verificarSesionStaffPorIdToken(idToken, ROLES_COBRO_EDP);
    if (!auth.ok) throw new Error(auth.error);
    const { sesion } = auth;
    if (!sesion.organizationId) throw new Error("No autorizado: la sesión no tiene organización asociada.");
    if (sesion.role === "lector") throw new Error("No autorizado: tu rol es de solo lectura.");

    const modulo = await verificarModuloDelPlan(sesion.organizationId, "finanzas");
    if (!modulo.ok) throw new Error(modulo.error);

    const db = adminDb();
    const fechaPago = entrada.fechaPago ?? hoy;
    const principalRef = db.collection(origen === "factura" ? COL_FACTURAS : COL_CXC).doc(entrada.id);

    return await db.runTransaction(async (tx): Promise<RegistrarCobroEdpResultado> => {
      const principalSnap = await tx.get(principalRef);
      const principal = principalSnap.exists ? (principalSnap.data() as Doc) : undefined;
      if (!principal || principal.organizationId !== sesion.organizationId) throw new Error(NO_ENCONTRADO);

      const projectId = principal.projectId ?? principal.proyectoId;
      const edpId = principal.edpId;
      if (!esIdDocumentoSeguro(projectId) || !esIdDocumentoSeguro(edpId)) {
        throw new Error("Este documento no proviene de un estado de pago.");
      }
      if (esIdObraEjemplo(projectId)) throw new Error(MENSAJE_EDP_BLOQUEADO_EJEMPLO);
      if (origen === "factura") {
        if (principal.origen !== "edp") throw new Error("Esta factura no proviene de un estado de pago.");
        if (!String(principal.tipo ?? "").toLowerCase().startsWith("emitida")) {
          throw new Error("Solo una factura emitida puede registrar un cobro.");
        }
        if (principal.estado === "Anulada") throw new Error("La factura está anulada y no puede cobrarse.");
      }

      const proyectoSnap = await tx.get(db.collection("proyectos").doc(projectId));
      if (!proyectoSnap.exists || (proyectoSnap.data() as Doc).organizationId !== sesion.organizationId) {
        throw new Error(NO_ENCONTRADO);
      }
      const edpRef = db.collection("proyectos").doc(projectId).collection("estados_de_pago").doc(edpId);
      const edpSnap = await tx.get(edpRef);
      if (!edpSnap.exists) throw new Error("El estado de pago no existe en este proyecto.");
      const edp = edpSnap.data() as Doc;
      if (edp.organizationId && edp.organizationId !== sesion.organizationId) throw new Error(NO_ENCONTRADO);
      if (edp.flujoEstado === "anulado") {
        throw new Error("El estado de pago está anulado y no puede cobrarse.");
      }
      if (edp.flujoEstado === "borrador" || edp.flujoEstado === "enviado") {
        throw new Error("El estado de pago aún no está aprobado por el mandante.");
      }

      // Documento hermano: la cuenta por cobrar del EDP y/o su factura. Se
      // cobran juntos para que la pantalla de Cuentas por cobrar no vuelva a
      // mostrar como pendiente lo que ya se pagó por el otro camino.
      const hermanoRef =
        origen === "factura"
          ? db.collection(COL_CXC).doc(`edp_${projectId}_${edpId}`)
          : esIdDocumentoSeguro(edp.facturaId)
            ? db.collection(COL_FACTURAS).doc(edp.facturaId)
            : null;
      const hermanoSnap = hermanoRef ? await tx.get(hermanoRef) : null;
      const hermano = hermanoSnap?.exists ? (hermanoSnap.data() as Doc) : undefined;
      const hermanoValido =
        hermano !== undefined &&
        hermano.organizationId === sesion.organizationId &&
        hermano.edpId === edpId &&
        hermano.estado !== "Anulada";

      const principalPagado = origen === "factura" ? principal.estado === "Pagada" : principal.estadoCobranza === "cobrado";
      const hermanoPagado = (h: Doc) => (origen === "factura" ? h.estadoCobranza === "cobrado" : h.estado === "Pagada");
      const edpPagado = edp.estadoPago === "pagado";

      // Movimiento bancario conciliado: el abono sale del movimiento (no del
      // navegador). Se lee aquí, antes de cualquier escritura de la transacción.
      let abonoMovimiento: number | undefined;
      if (entrada.movimientoId !== undefined) {
        const movSnap = await tx.get(db.collection(COL_MOVIMIENTOS).doc(entrada.movimientoId));
        const mov = movSnap.exists ? (movSnap.data() as Doc) : undefined;
        if (!mov || mov.organizationId !== sesion.organizationId) {
          throw new Error("No se encontró el movimiento bancario en tu organización.");
        }
        if (mov.tipo === "cargo") throw new Error("El movimiento bancario es un cargo, no un abono.");
        if (typeof mov.monto !== "number" || !Number.isFinite(mov.monto) || mov.monto < 0) {
          throw new Error("El monto del movimiento bancario no es válido.");
        }
        abonoMovimiento = mov.monto;
      }

      // Lo ya abonado por movimientos anteriores (vive en el EDP: factura y CxC
      // del mismo EDP comparten un solo acumulado).
      const abonadoPrevio =
        typeof edp.montoAbonado === "number" && Number.isFinite(edp.montoAbonado) ? edp.montoAbonado : 0;
      const movimientosPrevios = Array.isArray(edp.movimientosAbonados)
        ? (edp.movimientosAbonados as unknown[]).filter((m): m is string => typeof m === "string")
        : [];
      const movimientoYaContado =
        entrada.movimientoId !== undefined && movimientosPrevios.includes(entrada.movimientoId);
      const abonoNuevo = movimientoYaContado ? 0 : (abonoMovimiento ?? entrada.montoCobrado);
      const acumulado =
        abonoNuevo === undefined
          ? undefined // sin monto: «marcar como cobrada» = cobro completo
          : abonadoPrevio + abonoNuevo;
      // Solo un movimiento bancario deja huella en el acumulado: sin él no hay
      // con qué impedir que un reintento cuente dos veces el mismo abono.
      const registraAbono =
        entrada.movimientoId !== undefined && !movimientoYaContado && acumulado !== undefined;
      const datosAbono = registraAbono
        ? { montoAbonado: acumulado, movimientosAbonados: [...movimientosPrevios, entrada.movimientoId] }
        : {};

      // Un cobro ya registrado completo no se vuelve a evaluar contra el abono.
      if (!principalPagado) {
        const esperado = montoEsperadoCobro({
          montoLiquidoCobro: principal.montoLiquidoCobro,
          monto: principal.monto,
          montoTotal: principal.montoTotal,
          montoRetencionGarantia: principal.montoRetencionGarantia ?? edp.montoRetencionGarantia,
          edpMontoLiquidoAPagar: edp.montoLiquidoAPagar,
        });
        const evaluacion = evaluarCobro(esperado, acumulado);
        if (!evaluacion.completo) {
          if (registraAbono) tx.update(edpRef, { ...datosAbono, actualizadoEn: new Date() });
          return { ok: true, parcial: true, saldoPendiente: evaluacion.saldoPendiente };
        }
      }

      const fechaEfectiva =
        principalPagado && typeof principal.fechaPago === "string" ? principal.fechaPago : fechaPago;
      const ahora = new Date();
      let escribio = false;

      if (!principalPagado) {
        tx.update(
          principalRef,
          origen === "factura"
            ? { estado: "Pagada", fechaPago: fechaEfectiva, updatedAt: ahora.toISOString(), cobradoPor: sesion.uid }
            : { estadoCobranza: "cobrado", fechaPago: fechaEfectiva, cobradoPor: sesion.uid },
        );
        escribio = true;
      }
      if (hermanoRef && hermanoValido && hermano && !hermanoPagado(hermano)) {
        tx.update(
          hermanoRef,
          origen === "factura"
            ? { estadoCobranza: "cobrado", fechaPago: fechaEfectiva, cobradoPor: sesion.uid }
            : { estado: "Pagada", fechaPago: fechaEfectiva, updatedAt: ahora.toISOString(), cobradoPor: sesion.uid },
        );
        escribio = true;
      }
      if (!edpPagado) {
        tx.update(edpRef, { estadoPago: "pagado", fechaPago: fechaEfectiva, ...datosAbono, actualizadoEn: ahora });
        escribio = true;
      } else if (registraAbono) {
        tx.update(edpRef, { ...datosAbono, actualizadoEn: ahora });
        escribio = true;
      }
      return { ok: true, yaCobrado: !escribio };
    });
  } catch (err) {
    console.error("[registrarCobroEdpAction]", err);
    return { ok: false, error: mensajeErrorUsuario(err, "No se pudo registrar el cobro. Inténtalo de nuevo.") };
  }
}

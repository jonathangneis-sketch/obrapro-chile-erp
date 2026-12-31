"use server";

import { MENSAJE_EDP_BLOQUEADO_EJEMPLO, esIdObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { adminDb } from "@/lib/firebaseAdmin";
import { assertAccesoProyecto } from "@/lib/auth/assertAccesoProyecto";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { validarRUT } from "@/lib/security/rut";
import {
  errorTipoFacturaEdp,
  generarBorradorDteDesdeEdp,
  type ReceptorMandanteInput,
  type BorradorDteEdp,
} from "@/lib/domain/finanzas/edpDte";
import { validarFechaDevolucion } from "@/lib/domain/finanzas/retencionesGarantia";
import type { EstadoDePago } from "@/types/finanzas";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

/**
 * Roles que pueden originar un documento tributario. Es el mismo criterio que
 * exige `/api/integraciones/sii-dte` para emitir: el borrador local no puede
 * quedar en manos de un rol de solo lectura ni de un invitado de otra empresa.
 */
const ROLES_FACTURACION = ["SUPER_ADMIN", "ADMIN", "CONTADOR"] as const;

export interface GenerarFacturaEdpResultado {
  ok: boolean;
  facturaId?: string;
  numeroFactura?: string;
  borrador?: BorradorDteEdp;
  /** true cuando el borrador ya existía (doble clic o reintento): no se creó otro. */
  yaExistia?: boolean;
  error?: string;
}

/**
 * Crea el BORRADOR local de la factura de un EDP aprobado. NO emite al SII:
 * la emisión electrónica es un segundo paso explícito (`/api/integraciones/sii-dte`)
 * y solo se hace si la organización tiene proveedor configurado.
 *
 * Idempotencia:
 *  - el documento `finanzas_facturacion` tiene id determinístico por EDP, así que
 *    dos clics simultáneos no pueden crear dos borradores;
 *  - la transacción vuelve a leer el EDP y verifica que siga aprobado y sin
 *    facturar antes de escribir;
 *  - se persiste la clave de idempotencia y el borrador completo para que el
 *    paso de emisión use exactamente los mismos montos.
 */
export async function generarFacturaDesdeEdpAction(
  idToken: string,
  projectId: string,
  edpId: string,
  mandante: ReceptorMandanteInput,
  afecta = true,
): Promise<GenerarFacturaEdpResultado> {
  try {
    if (!idToken) throw new Error("No autorizado: falta token de sesión.");
    if (!projectId || !edpId) throw new Error("Parámetros de proyecto o EDP inválidos.");
    // Obra de ejemplo: nunca genera documentos tributarios ni movimientos de dinero.
    if (esIdObraEjemplo(projectId)) throw new Error(MENSAJE_EDP_BLOQUEADO_EJEMPLO);
    if (!mandante?.rut?.trim()) throw new Error("El RUT del mandante es obligatorio.");
    if (!validarRUT(mandante.rut)) {
      throw new Error("El RUT del mandante no es válido (revisa el dígito verificador).");
    }
    if (typeof afecta !== "boolean") throw new Error("El tipo de documento indicado no es válido.");

    const sesion = await assertAccesoProyecto(idToken, projectId, ROLES_FACTURACION);
    if (sesion.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }
    // La factura vive en Finanzas: mismo candado de plan que las demás rutas de facturación.
    const modulo = await verificarModuloDelPlan(sesion.organizationId, "finanzas");
    if (!modulo.ok) throw new Error(modulo.error);
    const db = adminDb();

    const edpRef = db
      .collection("proyectos")
      .doc(projectId)
      .collection("estados_de_pago")
      .doc(edpId);

    // El id del borrador deriva del EDP: la base de datos misma impide duplicar.
    const facturaRef = db
      .collection("finanzas_facturacion")
      .doc(`dte_edp_${projectId}_${edpId}`);

    const resultado = await db.runTransaction(async (tx) => {
      const edpSnap = await tx.get(edpRef);
      if (!edpSnap.exists) {
        throw new Error("El estado de pago no existe en este proyecto.");
      }

      const facturaSnap = await tx.get(facturaRef);
      const edpData = edpSnap.data() as EstadoDePago;
      const edp: EstadoDePago = { ...edpData, id: edpSnap.id, projectId };

      if (facturaSnap.exists) {
        const existente = facturaSnap.data() ?? {};
        if (
          existente.organizationId !== sesion.organizationId ||
          existente.projectId !== projectId ||
          existente.edpId !== edpId
        ) {
          throw new Error("Ya existe un documento con este identificador en otra obra.");
        }

        // Reparación tolerante: si el borrador quedó escrito pero el EDP no se
        // marcó (proceso interrumpido), se completa la marca sin duplicar nada.
        if (!edp.facturado) {
          tx.update(edpRef, {
            facturado: true,
            flujoEstado: "facturado",
            folioFacturaVenta: String(existente.numeroFactura ?? ""),
            facturaId: facturaRef.id,
            actualizadoEn: new Date(),
          });
        }

        return {
          yaExistia: true,
          facturaId: facturaRef.id,
          numeroFactura: String(existente.numeroFactura ?? ""),
          borrador: existente.borradorDTE as BorradorDteEdp | undefined,
        };
      }

      if (edp.facturado) {
        throw new Error(
          `Este estado de pago ya fue facturado previamente (Folio: ${edp.folioFacturaVenta || "Registrado"}).`,
        );
      }
      if (edp.flujoEstado !== "aprobado_mandante") {
        throw new Error(
          "Solo un estado de pago aprobado por el mandante puede originar una factura.",
        );
      }
      if (!Number.isFinite(edp.montoNetoCobrado) || edp.montoNetoCobrado <= 0) {
        throw new Error("El estado de pago no tiene un monto neto cobrable mayor que cero.");
      }
      // El tipo de documento llega del navegador: la factura debe cobrar el
      // mismo IVA que el EDP, o su total no cuadra con el líquido del EDP.
      const errorTipo = errorTipoFacturaEdp(edp, afecta);
      if (errorTipo) throw new Error(errorTipo);

      const borrador = generarBorradorDteDesdeEdp({ edp, mandante, afecta });
      const ahora = new Date();
      const numeroFactura = `EDP-${edp.numeroEdp}`;

      // Campos opcionales del receptor (ciudad, email) llegan vacíos: Firestore
      // rechaza `undefined` y la factura no se podía crear nunca sin ciudad.
      tx.set(facturaRef, sinUndefined({
        organizationId: sesion.organizationId,
        projectId,
        numeroFactura,
        entidad: borrador.entidad,
        tipo: "Emitida",
        monto: borrador.montoTotal,
        montoNeto: borrador.montoNeto,
        montoExento: borrador.montoExento,
        montoIva: borrador.montoIva,
        montoRetencionGarantia: borrador.montoRetencionGarantia,
        montoLiquidoCobro: borrador.montoLiquidoCobro,
        fechaEmision: borrador.fechaEmision,
        fechaVencimiento: borrador.fechaVencimiento,
        estado: "Pendiente",
        tipoDTE: borrador.tipoDocumento,
        receptorDTE: borrador.receptor,
        descripcionDTE: borrador.descripcion,
        origen: "edp",
        edpId: edp.id,
        claveIdempotencia: borrador.claveIdempotencia,
        // Borrador completo: el paso de emisión no recalcula montos.
        borradorDTE: borrador,
        creadoPor: sesion.uid,
        creadoEn: ahora,
        actualizadoEn: ahora,
      }));

      tx.update(edpRef, {
        facturado: true,
        flujoEstado: "facturado",
        folioFacturaVenta: numeroFactura,
        facturaId: facturaRef.id,
        actualizadoEn: ahora,
      });

      return {
        yaExistia: false,
        facturaId: facturaRef.id,
        numeroFactura,
        borrador,
      };
    });

    return {
      ok: true,
      facturaId: resultado.facturaId,
      numeroFactura: resultado.numeroFactura,
      borrador: resultado.borrador,
      yaExistia: resultado.yaExistia,
    };
  } catch (err) {
    console.error("[generarFacturaDesdeEdpAction]", err);
    return {
      ok: false,
      error: mensajeErrorUsuario(err, "No se pudo generar la factura. Inténtalo de nuevo."),
    };
  }
}

export interface DevolverRetencionEdpResultado {
  ok: boolean;
  yaDevuelta?: boolean;
  fechaDevolucion?: string;
  error?: string;
}

/**
 * Registra la devolución de la retención de garantía de un EDP facturado.
 *
 * No calcula plazos ni genera el documento legal: solo deja el hecho
 * auditado (fecha, UID) para que CxC y la ficha de obra no sigan mostrando
 * como retenido un dinero que ya se devolvió. La transacción impide registrar
 * dos veces la misma devolución.
 */
export async function devolverRetencionEdpAction(
  idToken: string,
  projectId: string,
  edpId: string,
  fechaDevolucion: string,
): Promise<DevolverRetencionEdpResultado> {
  try {
    if (!idToken) throw new Error("No autorizado: falta token de sesión.");
    if (!projectId || !edpId) throw new Error("Parámetros de proyecto o EDP inválidos.");
    // Obra de ejemplo: nunca genera documentos tributarios ni movimientos de dinero.
    if (esIdObraEjemplo(projectId)) throw new Error(MENSAJE_EDP_BLOQUEADO_EJEMPLO);
    if (!validarFechaDevolucion(fechaDevolucion)) {
      throw new Error("La fecha de devolución no es válida (usa una fecha real YYYY-MM-DD).");
    }

    const sesion = await assertAccesoProyecto(idToken, projectId, ROLES_FACTURACION);
    if (sesion.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }
    const db = adminDb();
    const edpRef = db
      .collection("proyectos")
      .doc(projectId)
      .collection("estados_de_pago")
      .doc(edpId);

    const resultado = await db.runTransaction(async (tx) => {
      const snap = await tx.get(edpRef);
      if (!snap.exists) throw new Error("El estado de pago no existe en este proyecto.");

      const edp = snap.data() as EstadoDePago;
      if (edp.organizationId && edp.organizationId !== sesion.organizationId) {
        throw new Error("El estado de pago pertenece a otra organización.");
      }
      if (!edp.facturado) {
        throw new Error("Solo un EDP facturado puede registrar la devolución de su retención.");
      }
      const retenido = Number(edp.montoRetencionGarantia) || 0;
      if (retenido <= 0) {
        throw new Error("Este estado de pago no registra retención de garantía.");
      }
      if (edp.retencionDevuelta === true) {
        return { yaDevuelta: true, fecha: edp.fechaDevolucionRetencion ?? fechaDevolucion };
      }

      tx.update(edpRef, {
        retencionDevuelta: true,
        fechaDevolucionRetencion: fechaDevolucion,
        devueltaPor: sesion.uid,
        actualizadoEn: new Date(),
      });

      return { yaDevuelta: false, fecha: fechaDevolucion };
    });

    return {
      ok: true,
      yaDevuelta: resultado.yaDevuelta,
      fechaDevolucion: resultado.fecha,
    };
  } catch (err) {
    console.error("[devolverRetencionEdpAction]", err);
    return {
      ok: false,
      error: mensajeErrorUsuario(err, "No se pudo registrar la devolución. Inténtalo de nuevo."),
    };
  }
}

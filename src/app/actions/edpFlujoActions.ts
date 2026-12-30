"use server";

import { MENSAJE_EDP_BLOQUEADO_EJEMPLO, esIdObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { FieldValue, type Firestore, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { assertAccesoProyecto } from "@/lib/auth/assertAccesoProyecto";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { edpToCxc } from "@/lib/domain/finanzas/edpToCxc";
import { esIdDocumentoSeguro } from "@/lib/domain/finanzas/cobroEdp";
import {
  ROLES_ANULAR_EDP,
  ROLES_AVANZAR_FLUJO_EDP,
  esDestinoFlujoEdp,
  motivoAnulacionEdpInvalida,
  motivoTransicionEdpInvalida,
  validarMotivoAnulacion,
} from "@/lib/domain/finanzas/flujoEdp";
import type { EstadoDePago } from "@/types/finanzas";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const ERROR_GENERICO = "No se pudo avanzar el estado de pago. La operación no se completó — vuelve a intentarlo.";
const ERROR_GENERICO_ANULAR = "No se pudo anular el estado de pago. No se cambió nada — vuelve a intentarlo.";

export type AvanzarFlujoEdpResultado =
  | { ok: true; flujoEstado: "enviado" | "aprobado_mandante" }
  | { ok: false; error: string };

/**
 * Avanza el flujo de un EDP (enviar al mandante o aprobar) desde el servidor.
 *
 * La organización, el uid y el rol salen del token verificado, nunca de los
 * parámetros. Al aprobar, en UNA transacción: se aplica el bloqueo de F30-1
 * (Ley 20.123), se sella `cantidadFacturada` en cada partida cobrada y se crea
 * la cuenta por cobrar, que se arma aquí con los montos guardados en el EDP (el
 * navegador ya no la envía). La bitácora de auditoría se escribe después de
 * confirmar; si esa línea falla no se deshace la operación (queda en el log).
 */
export async function avanzarFlujoEdpAction(
  idToken: string,
  proyectoId: string,
  edpId: string,
  destino: string,
): Promise<AvanzarFlujoEdpResultado> {
  try {
    if (!esIdDocumentoSeguro(proyectoId) || !esIdDocumentoSeguro(edpId)) {
      throw new Error("Parámetros de proyecto o EDP inválidos.");
    }
    if (!esDestinoFlujoEdp(destino)) throw new Error("El estado de destino no es válido.");
    // Obra de ejemplo: aprobar crearía una cuenta por cobrar real en Finanzas.
    if (esIdObraEjemplo(proyectoId)) throw new Error(MENSAJE_EDP_BLOQUEADO_EJEMPLO);

    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_AVANZAR_FLUJO_EDP);
    if (acceso.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }

    const db = adminDb();
    const edpRef = db.collection("proyectos").doc(proyectoId).collection("estados_de_pago").doc(edpId);

    const anterior = await db.runTransaction(async (tx) => {
      const edpSnap = await tx.get(edpRef);
      if (!edpSnap.exists) throw new Error("El estado de pago no existe en este proyecto.");
      const edp = edpSnap.data() as EstadoDePago;
      if (edp.organizationId && edp.organizationId !== acceso.organizationId) {
        throw new Error("El estado de pago pertenece a otra organización.");
      }

      const flujoActual = edp.flujoEstado ?? "borrador";
      const invalido = motivoTransicionEdpInvalida(flujoActual, destino);
      if (invalido) throw new Error(invalido);

      if (destino === "enviado") {
        tx.update(edpRef, {
          flujoEstado: "enviado",
          _ts: FieldValue.serverTimestamp(),
        });
        return flujoActual;
      }

      // Aprobación. Primero todas las lecturas.
      // Compliance laboral (F30-1) — bloqueo duro por Responsabilidad Solidaria.
      // La ficha del subcontratista vive hoy en la colección plana
      // `subcontratos` con id `{proyecto}__{RUT}` (ver `subcontratoId()` en
      // SubcontratoRepo); se buscan también el id plano y la subcolección
      // antigua `proyectos/{id}/subcontratos`, igual que la aprobación de pago.
      // Antes solo se miraba la subcolección antigua y, si no existía, se
      // aprobaba sin verificar nada.
      if (edp.subcontratoId) {
        const ficha = await leerFichaSubcontrato(tx, db, proyectoId, edp.subcontratoId, acceso.organizationId);
        // Un subcontrato referenciado que no se encuentra (borrado o id
        // erróneo) no permite verificar el F30-1: se bloquea igual (fail-closed).
        if (!ficha) {
          throw new Error(
            "ComplianceError: El subcontrato asociado a este estado de pago no existe, así que no se puede verificar el Certificado F30-1. Corrige el subcontrato del EDP antes de aprobarlo.",
          );
        }
        if (!ficha.tieneF30_1AlDia) {
          throw new Error(
            "ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. Pago bloqueado por Responsabilidad Solidaria.",
          );
        }
      }

      // Escrituras.
      tx.update(edpRef, {
        flujoEstado: "aprobado_mandante",
        aprobadoPor: acceso.uid,
        aprobadoEn: new Date().toISOString(),
        _ts: FieldValue.serverTimestamp(),
      });

      const cxc = edpToCxc(
        {
          id: edpId,
          organizationId: acceso.organizationId,
          proyectoId,
          monto: edp.montoNetoCobrado,
          montoNeto: edp.montoNetoCobrado,
          montoTotal: edp.montoTotalCobrado,
          montoRetencionGarantia: edp.montoRetencionGarantia,
          montoLiquidoAPagar: edp.montoLiquidoAPagar,
          numeroEdp: edp.numeroEdp,
          nombreCorto: edp.nombreCorto,
        },
        edp.mandanteId || proyectoId,
      );
      tx.set(db.collection("cuentas_por_cobrar").doc(`edp_${proyectoId}_${edpId}`), {
        ...cxc,
        organizationId: acceso.organizationId,
        _ts: FieldValue.serverTimestamp(),
      });

      for (const linea of edp.lineas ?? []) {
        tx.update(
          db.collection("proyectos").doc(proyectoId).collection("presupuesto_partidas").doc(linea.partidaId),
          {
            cantidadFacturada: FieldValue.increment(linea.cantidadEjecutadaPeriodo),
            _ts: FieldValue.serverTimestamp(),
          },
        );
      }
      return flujoActual;
    });

    await registrarAuditoria({
      organizationId: acceso.organizationId,
      entidad: "estado_de_pago",
      entidadId: edpId,
      accion: destino === "enviado" ? "enviado_al_mandante" : "aprobado_mandante",
      realizadoPor: acceso.uid,
      rolUsuario: acceso.rolAplicacion ?? null,
      valorAnterior: { flujoEstado: anterior },
      valorNuevo: { flujoEstado: destino, proyectoId },
    });

    return { ok: true, flujoEstado: destino };
  } catch (err) {
    console.error("[avanzarFlujoEdpAction]", err);
    return { ok: false, error: mensajeParaPantalla(err) };
  }
}

export type AnularEdpResultado =
  | { ok: true; flujoEstado: "anulado"; anuladoEn: string }
  | { ok: false; error: string };

/**
 * Anula un EDP creado por error, desde el servidor (Admin SDK).
 *
 * Solo en Borrador o Enviado: hasta ahí el EDP no selló `cantidadFacturada` en
 * las partidas ni creó la cuenta por cobrar o la factura (eso ocurre al aprobar
 * y al facturar), y crearlo solo avanzó el contador correlativo. Por eso no hay
 * reservas que revertir: el contador NO retrocede (el número anulado no se
 * reutiliza, igual que un folio) y el documento se conserva como rastro con
 * `flujoEstado: "anulado"`, `anuladoPor`, `anuladoEn` y `motivoAnulacion`.
 *
 * En UNA transacción: se vuelve a leer el EDP, se comprueba organización y
 * estado y, por seguridad, que no exista ya una cuenta por cobrar ni una factura
 * con su id determinista (datos inconsistentes: se rechaza en vez de dejar un
 * cobro huérfano). La bitácora de auditoría se escribe después de confirmar.
 *
 * Un EDP anulado no bloquea el siguiente (`motivoBloqueoPorEdpAnterior`) ni
 * cuenta en totales, retenciones ni libros (`edpsVigentes`).
 */
export async function anularEdpAction(
  idToken: string,
  proyectoId: string,
  edpId: string,
  motivo: string,
): Promise<AnularEdpResultado> {
  try {
    if (!esIdDocumentoSeguro(proyectoId) || !esIdDocumentoSeguro(edpId)) {
      throw new Error("Parámetros de proyecto o EDP inválidos.");
    }
    // Obra de ejemplo: sus EDP no se tocan (datos ficticios fijos).
    if (esIdObraEjemplo(proyectoId)) throw new Error(MENSAJE_EDP_BLOQUEADO_EJEMPLO);
    const motivoLimpio = validarMotivoAnulacion(motivo);

    const acceso = await assertAccesoProyecto(idToken, proyectoId, ROLES_ANULAR_EDP);
    if (acceso.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }

    const db = adminDb();
    const edpRef = db.collection("proyectos").doc(proyectoId).collection("estados_de_pago").doc(edpId);
    const cxcRef = db.collection("cuentas_por_cobrar").doc(`edp_${proyectoId}_${edpId}`);
    const facturaRef = db.collection("finanzas_facturacion").doc(`dte_edp_${proyectoId}_${edpId}`);
    const anuladoEn = new Date().toISOString();

    const anterior = await db.runTransaction(async (tx) => {
      // Lecturas.
      const edpSnap = await tx.get(edpRef);
      if (!edpSnap.exists) throw new Error("El estado de pago no existe en este proyecto.");
      const edp = edpSnap.data() as EstadoDePago;
      if (edp.organizationId && edp.organizationId !== acceso.organizationId) {
        throw new Error("El estado de pago pertenece a otra organización.");
      }
      const flujoActual = edp.flujoEstado ?? "borrador";
      const invalido = motivoAnulacionEdpInvalida(flujoActual);
      if (invalido) throw new Error(invalido);
      if (edp.facturado === true) {
        throw new Error(motivoAnulacionEdpInvalida("facturado") ?? ERROR_GENERICO_ANULAR);
      }
      const [cxcSnap, facturaSnap] = await Promise.all([tx.get(cxcRef), tx.get(facturaRef)]);
      if (cxcSnap.exists || facturaSnap.exists) {
        throw new Error(
          "Este estado de pago ya tiene una cuenta por cobrar o una factura asociada, así que no se puede anular. Revísalo con Contabilidad.",
        );
      }

      // Escritura: se marca, nunca se borra.
      tx.update(edpRef, {
        flujoEstado: "anulado",
        anuladoPor: acceso.uid,
        anuladoEn,
        motivoAnulacion: motivoLimpio,
        _ts: FieldValue.serverTimestamp(),
      });
      return flujoActual;
    });

    await registrarAuditoria({
      organizationId: acceso.organizationId,
      entidad: "estado_de_pago",
      entidadId: edpId,
      accion: "anulado",
      realizadoPor: acceso.uid,
      rolUsuario: acceso.rolAplicacion ?? null,
      valorAnterior: { flujoEstado: anterior },
      valorNuevo: { flujoEstado: "anulado", proyectoId, motivo: motivoLimpio },
    });

    return { ok: true, flujoEstado: "anulado", anuladoEn };
  } catch (err) {
    console.error("[anularEdpAction]", err);
    return { ok: false, error: mensajeParaPantalla(err, ERROR_GENERICO_ANULAR) };
  }
}

/**
 * Busca la ficha del subcontratista del EDP en sus tres ubicaciones posibles
 * (en este orden): `subcontratos/{proyecto}__{RUT}`, `subcontratos/{id}` y la
 * subcolección antigua `proyectos/{proyecto}/subcontratos/{id}`. Una ficha de
 * la colección plana que declara otra organización no cuenta. `null` si no se
 * encuentra ninguna.
 */
async function leerFichaSubcontrato(
  tx: Transaction,
  db: Firestore,
  proyectoId: string,
  subId: string,
  organizationId: string,
): Promise<Record<string, unknown> | null> {
  const idNormalizado = subId.replace(/[.\s]/g, "").toUpperCase();
  const candidatos = [
    // `subId` puede ser ya el id compuesto o solo el RUT del subcontratista.
    subId.startsWith(`${proyectoId}__`) ? null : `${proyectoId}__${idNormalizado}`,
    subId,
  ].filter((id): id is string => id !== null && esIdDocumentoSeguro(id));

  // Todas las lecturas antes de cualquier escritura de la transacción.
  const planos = await Promise.all(
    candidatos.map((id) => tx.get(db.collection("subcontratos").doc(id))),
  );
  for (const snap of planos) {
    if (!snap.exists) continue;
    const data = (snap.data() ?? {}) as Record<string, unknown>;
    if (data.organizationId !== undefined && data.organizationId !== organizationId) continue;
    return data;
  }
  if (!esIdDocumentoSeguro(subId)) return null;
  const legado = await tx.get(
    db.collection("proyectos").doc(proyectoId).collection("subcontratos").doc(subId),
  );
  return legado.exists ? ((legado.data() ?? {}) as Record<string, unknown>) : null;
}

/**
 * Los errores del Admin SDK llegan como «5 NOT_FOUND: No document to update:
 * <ruta>» (código numérico gRPC): dejan ver rutas internas y
 * `mensajeErrorUsuario` no los reconoce como técnicos. Esos se reemplazan por
 * el mensaje genérico; los mensajes propios (en español) se respetan.
 */
function mensajeParaPantalla(err: unknown, generico: string = ERROR_GENERICO): string {
  const texto = err instanceof Error ? err.message : "";
  const codigo = (err as { code?: unknown } | null)?.code;
  if (typeof codigo === "number" || /^\d+\s+[A-Z_]+/.test(texto) || /^[A-Z_]{3,}$/.test(texto)) {
    return generico;
  }
  return mensajeErrorUsuario(err, generico);
}

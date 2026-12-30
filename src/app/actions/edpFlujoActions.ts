"use server";

import { MENSAJE_EDP_BLOQUEADO_EJEMPLO, esIdObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { assertAccesoProyecto } from "@/lib/auth/assertAccesoProyecto";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { edpToCxc } from "@/lib/domain/finanzas/edpToCxc";
import { esIdDocumentoSeguro } from "@/lib/domain/finanzas/cobroEdp";
import {
  ROLES_AVANZAR_FLUJO_EDP,
  esDestinoFlujoEdp,
  motivoTransicionEdpInvalida,
} from "@/lib/domain/finanzas/flujoEdp";
import type { EstadoDePago } from "@/types/finanzas";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

const ERROR_GENERICO = "No se pudo avanzar el estado de pago. La operación no se completó — vuelve a intentarlo.";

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
      if (edp.subcontratoId) {
        const subSnap = await tx.get(
          db.collection("proyectos").doc(proyectoId).collection("subcontratos").doc(edp.subcontratoId),
        );
        if (subSnap.exists && !subSnap.data()?.tieneF30_1AlDia) {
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

/**
 * Los errores del Admin SDK llegan como «5 NOT_FOUND: No document to update:
 * <ruta>» (código numérico gRPC): dejan ver rutas internas y
 * `mensajeErrorUsuario` no los reconoce como técnicos. Esos se reemplazan por
 * el mensaje genérico; los mensajes propios (en español) se respetan.
 */
function mensajeParaPantalla(err: unknown): string {
  const texto = err instanceof Error ? err.message : "";
  const codigo = (err as { code?: unknown } | null)?.code;
  if (typeof codigo === "number" || /^\d+\s+[A-Z_]+/.test(texto) || /^[A-Z_]{3,}$/.test(texto)) {
    return ERROR_GENERICO;
  }
  return mensajeErrorUsuario(err, ERROR_GENERICO);
}

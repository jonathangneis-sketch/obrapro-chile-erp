"use server";

import type { DocumentReference } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import { desglosarBruto } from "@/lib/domain/financial/money";
import { propuestaAceptada } from "@/lib/domain/proyectos/origenProyecto";
import { crearProyectoDesdeOrigen } from "@/lib/services/proyectoDesdeOrigen";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

export type ResultadoProyectoDesdePropuesta =
  | {
      success: true;
      proyectoId: string;
      /** true si la propuesta ya tenía proyecto y se devolvió ese mismo. */
      yaExistia: boolean;
      clienteId?: string;
      clienteCreado: boolean;
      avisos: string[];
    }
  | { success: false; error: string; upgrade?: boolean };

/**
 * Crea (o devuelve) el proyecto de una propuesta aceptada del CRM.
 *
 * Todo sale del servidor: el nombre, el monto y el cliente se leen de la
 * propuesta guardada, nunca del navegador. Solo roles con acceso al CRM
 * (SUPER_ADMIN, ADMIN, GERENTE_PROYECTO); el rol "lector" y el portal quedan
 * fuera. Si la propuesta viene de una oportunidad del pipeline, el proyecto se
 * identifica por la oportunidad: dos propuestas de la misma oportunidad no
 * generan dos obras.
 */
export async function crearProyectoDesdePropuestaAction({
  idToken,
  propuestaId,
}: {
  idToken: string;
  propuestaId: string;
}): Promise<ResultadoProyectoDesdePropuesta> {
  try {
    if (!idToken) return { success: false, error: "Sesión inválida o expirada. Vuelve a iniciar sesión." };
    let decoded;
    try {
      decoded = await verificarTokenConRevocacion(idToken);
    } catch {
      return { success: false, error: "Sesión inválida o expirada. Vuelve a iniciar sesión." };
    }
    if (decoded.portal === true) {
      return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
    }
    const orgId = decoded.organizationId as string | undefined;
    if (!orgId) return { success: false, error: "Tu cuenta no tiene una organización activa." };
    if (decoded.role === "lector") {
      return { success: false, error: "No autorizado: tu rol es de solo lectura." };
    }
    const rolAplicacion = decoded.rolAplicacion as string | undefined;
    if (!rolAplicacion || !(PERMISSIONS.crm as string[]).includes(rolAplicacion)) {
      return { success: false, error: "Tu rol no tiene acceso al CRM, así que no puede crear el proyecto desde una propuesta." };
    }
    if (typeof propuestaId !== "string" || !propuestaId.trim() || propuestaId.length > 200 || propuestaId.includes("/")) {
      return { success: false, error: "Propuesta inválida." };
    }

    const db = adminDb();
    const propuestaRef = db.collection("crm_propuestas").doc(propuestaId);
    const snap = await propuestaRef.get();
    const p = snap.data();
    // Misma respuesta para "no existe" y "es de otra organización": no revela datos ajenos.
    if (!snap.exists || !p || p.organizationId !== orgId) {
      return { success: false, error: "No se encontró la propuesta." };
    }
    if (!propuestaAceptada(p.estado)) {
      return { success: false, error: "Solo se puede crear el proyecto de una propuesta aceptada." };
    }

    const oportunidadId =
      typeof p.oportunidadId === "string" && p.oportunidadId && !p.oportunidadId.includes("/") ? p.oportunidadId : undefined;
    let oportunidadRef: DocumentReference | undefined;
    let oportunidad: Record<string, unknown> | undefined;
    if (oportunidadId) {
      const ref = db.collection("crm_oportunidades").doc(oportunidadId);
      const o = await ref.get();
      if (o.exists && o.data()?.organizationId === orgId) {
        oportunidadRef = ref;
        oportunidad = o.data();
      }
    }

    const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const clienteObj = p.cliente && typeof p.cliente === "object" ? (p.cliente as Record<string, unknown>) : {};
    const nombreCliente = texto(p.clienteNombre) || texto(clienteObj.nombre) || texto(oportunidad?.clienteRazonSocial);
    const nombre =
      (texto(p.proyecto) || texto(oportunidad?.nombreProyecto) || texto(p.descripcion) || `Proyecto ${nombreCliente}`.trim())
        .slice(0, 500);
    // La propuesta guarda el TOTAL con IVA (`precioVenta`), pero `presupuestoVenta` del proyecto es
    // el NETO del contrato: los estados de pago le suman el IVA al facturar. Guardar el bruto
    // inflaba 19 % el contrato y la facturación se pasaba del presupuesto.
    const totalConIva = Number(p.precioVenta ?? p.montoTotal ?? 0);
    const monto = Number.isFinite(totalConIva) && totalConIva > 0 ? desglosarBruto(totalConIva).neto : 0;

    const r = await crearProyectoDesdeOrigen({
      organizationId: orgId,
      uid: decoded.uid,
      origen: oportunidadId ? { tipo: "oportunidad", id: oportunidadId } : { tipo: "propuesta", id: propuestaId },
      vinculos: { propuestaId, oportunidadId },
      nombre,
      monto,
      cliente: {
        nombre: nombreCliente,
        rut: texto(clienteObj.rut) || texto(oportunidad?.rutCliente),
        clienteId: texto(p.clienteId) || undefined,
      },
      puedeUsarCRM: true,
      alCrear: (tx, { proyectoId, ahora }) => {
        // Aviso en el CRM de que esta propuesta (y su oportunidad) ya tienen obra.
        tx.set(propuestaRef, { proyectoId, actualizadoEn: ahora }, { merge: true });
        if (oportunidadRef) tx.set(oportunidadRef, { proyectoId }, { merge: true });
      },
    });
    if (!r.ok) return { success: false, error: r.error, ...(r.upgrade ? { upgrade: true } : {}) };

    // Propuesta que ya tenía proyecto pero sin el aviso (creada antes de este cambio): se completa.
    if (r.yaExistia && p.proyectoId !== r.proyectoId) {
      await propuestaRef.set({ proyectoId: r.proyectoId }, { merge: true });
    }
    return {
      success: true,
      proyectoId: r.proyectoId,
      yaExistia: r.yaExistia,
      clienteId: r.clienteId,
      clienteCreado: r.clienteCreado,
      avisos: r.avisos,
    };
  } catch (error) {
    console.error("[crearProyectoDesdePropuesta] fallo:", error);
    return { success: false, error: mensajeErrorUsuario(error, "No se pudo crear el proyecto. Inténtalo de nuevo.") };
  }
}

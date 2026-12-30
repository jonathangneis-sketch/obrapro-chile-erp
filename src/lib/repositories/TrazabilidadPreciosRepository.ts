/**
 * OBRAPRO CHILE — Repositorio de Trazabilidad de Precios Unitarios y Adicionales
 *
 * SERVER-ONLY. Utiliza Firebase Admin SDK para garantizar la integridad append-only
 * y evitar que el cliente de navegador pueda mutar o adulterar la auditoría de precios.
 *
 * Colecciones:
 * - `presupuestos/{id}/historialPrecios` (append-only)
 * - `proyectos/{id}/adicionales` (adicionales pactados y aprobaciones)
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type {
  AdicionalObra,
  EstadoAdicional,
  HistorialPrecioItem,
} from "@/lib/domain/precios/trazabilidadPrecios";
import {
  ESTADOS_ADICIONAL,
  validarAdicional,
  validarCambioPrecio,
} from "@/lib/domain/precios/trazabilidadPrecios";

function tieneToDate(v: object): v is { toDate: () => Date } {
  return "toDate" in v && typeof (v as { toDate?: unknown }).toDate === "function";
}

/** Convierte Timestamps de Firestore a ISO para que el objeto sea serializable en JSON. */
function serializarValor(valor: unknown): unknown {
  if (valor === null || typeof valor !== "object") return valor;
  if (Array.isArray(valor)) return valor.map(serializarValor);
  if (tieneToDate(valor)) {
    return valor.toDate().toISOString();
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(valor)) {
    out[k] = serializarValor(v);
  }
  return out;
}

function serializarItem<T>(datos: Record<string, unknown>): T {
  return serializarValor(datos) as T;
}

export class TrazabilidadPreciosRepository {
  /**
   * Registra un nuevo cambio de precio unitario en la subcolección historialPrecios.
   * Es una operación append-only: nunca sobreescribe registros anteriores.
   */
  async registrarCambioPrecio(
    presupuestoId: string,
    organizationId: string,
    item: Omit<HistorialPrecioItem, "id">,
  ): Promise<string> {
    const validacion = validarCambioPrecio(item);
    if (!validacion.valido) {
      throw new Error(`Datos inválidos para cambio de precio: ${validacion.error}`);
    }

    const db = adminDb();
    const presupuestoRef = db.collection("presupuestos").doc(presupuestoId);
    const presDoc = await presupuestoRef.get();

    if (!presDoc.exists) {
      throw new Error(`El presupuesto ${presupuestoId} no existe.`);
    }

    const presData = presDoc.data();
    if (presData?.organizationId && presData.organizationId !== organizationId) {
      throw new Error("No tienes permisos sobre este presupuesto (mismatch de organización).");
    }

    const docData: Record<string, unknown> = {
      partidaId: item.partidaId,
      precioAnterior: item.precioAnterior,
      precioNuevo: item.precioNuevo,
      fecha: item.fecha,
      usuarioId: item.usuarioId,
      motivo: item.motivo.trim(),
    };

    if (item.respaldoUrl?.trim()) {
      docData.respaldoUrl = item.respaldoUrl.trim();
    }

    const ref = await presupuestoRef.collection("historialPrecios").add(docData);
    return ref.id;
  }

  /**
   * Obtiene el historial de precios unitarios de un presupuesto, opcionalmente filtrado por partida.
   * Ordenado cronológicamente por fecha ascendente.
   */
  async obtenerHistorialPrecios(
    presupuestoId: string,
    organizationId: string,
    partidaId?: string,
  ): Promise<HistorialPrecioItem[]> {
    const db = adminDb();
    const presupuestoRef = db.collection("presupuestos").doc(presupuestoId);
    const presDoc = await presupuestoRef.get();

    if (!presDoc.exists) {
      return [];
    }

    const presData = presDoc.data();
    if (presData?.organizationId && presData.organizationId !== organizationId) {
      throw new Error("No tienes permisos sobre este presupuesto (mismatch de organización).");
    }

    let q = presupuestoRef.collection("historialPrecios").orderBy("fecha", "asc");
    if (partidaId) {
      q = q.where("partidaId", "==", partidaId);
    }

    const snap = await q.get();
    return snap.docs.map((d) => ({
      id: d.id,
      ...serializarItem<Omit<HistorialPrecioItem, "id">>(d.data()),
    })) as HistorialPrecioItem[];
  }

  /**
   * Registra un nuevo adicional de obra en la subcolección `proyectos/{id}/adicionales`.
   */
  async crearAdicional(
    proyectoId: string,
    organizationId: string,
    adicional: Omit<AdicionalObra, "id">,
  ): Promise<string> {
    const validacion = validarAdicional(adicional);
    if (!validacion.valido) {
      throw new Error(`Datos inválidos para adicional: ${validacion.error}`);
    }

    const db = adminDb();
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const proyDoc = await proyectoRef.get();

    if (!proyDoc.exists) {
      throw new Error(`El proyecto ${proyectoId} no existe.`);
    }

    const proyData = proyDoc.data();
    if (proyData?.organizationId && proyData.organizationId !== organizationId) {
      throw new Error("No tienes permisos sobre este proyecto (mismatch de organización).");
    }

    const docData: Record<string, unknown> = {
      numero: adicional.numero,
      descripcion: adicional.descripcion.trim(),
      montoNeto: Math.round(adicional.montoNeto),
      fechaPactada: adicional.fechaPactada,
      estado: adicional.estado,
    };

    if (adicional.actaPdfUrl?.trim()) {
      docData.actaPdfUrl = adicional.actaPdfUrl.trim();
    }
    if (adicional.aprobadoPor?.trim()) {
      docData.aprobadoPor = adicional.aprobadoPor.trim();
    }

    const ref = await proyectoRef.collection("adicionales").add(docData);
    return ref.id;
  }

  /**
   * Actualiza el estado de un adicional (solicitado, aprobado, rechazado).
   * Solo administradores o directores de obra deben invocar este método con estado 'aprobado'.
   */
  async cambiarEstadoAdicional(
    proyectoId: string,
    adicionalId: string,
    organizationId: string,
    nuevoEstado: EstadoAdicional,
    aprobadoPor?: string,
    opciones: { puedeCambiarAprobado?: boolean } = {},
  ): Promise<void> {
    if (!ESTADOS_ADICIONAL.includes(nuevoEstado)) {
      throw new Error("Estado de adicional no válido.");
    }
    const db = adminDb();
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const proyDoc = await proyectoRef.get();

    if (!proyDoc.exists) {
      throw new Error(`El proyecto ${proyectoId} no existe.`);
    }

    const proyData = proyDoc.data();
    if (proyData?.organizationId && proyData.organizationId !== organizationId) {
      throw new Error("No tienes permisos sobre este proyecto (mismatch de organización).");
    }

    const adicionalRef = proyectoRef.collection("adicionales").doc(adicionalId);
    const adDoc = await adicionalRef.get();
    if (!adDoc.exists) {
      throw new Error(`El adicional ${adicionalId} no existe.`);
    }

    // Sacar de «aprobado» un adicional cambia el monto proyectado del contrato
    // igual que aprobarlo: lo decide quien puede aprobar.
    const estadoActual = (adDoc.data() as { estado?: unknown } | undefined)?.estado;
    if (estadoActual === "aprobado" && nuevoEstado !== "aprobado" && opciones.puedeCambiarAprobado === false) {
      throw new Error(
        "No tienes permisos para cambiar un adicional ya aprobado. Se requiere rol administrador o director de obra.",
      );
    }

    const updateData: Record<string, unknown> = {
      estado: nuevoEstado,
    };

    if (nuevoEstado === "aprobado" && aprobadoPor) {
      updateData.aprobadoPor = aprobadoPor;
    } else if (nuevoEstado !== "aprobado") {
      // Un adicional que deja de estar aprobado no conserva a su aprobador.
      updateData.aprobadoPor = null;
    }

    await adicionalRef.update(updateData);
  }

  /**
   * Obtiene la lista de adicionales de un proyecto ordenados por número.
   */
  async obtenerAdicionales(
    proyectoId: string,
    organizationId: string,
  ): Promise<AdicionalObra[]> {
    const db = adminDb();
    const proyectoRef = db.collection("proyectos").doc(proyectoId);
    const proyDoc = await proyectoRef.get();

    if (!proyDoc.exists) {
      return [];
    }

    const proyData = proyDoc.data();
    if (proyData?.organizationId && proyData.organizationId !== organizationId) {
      throw new Error("No tienes permisos sobre este proyecto (mismatch de organización).");
    }

    const snap = await proyectoRef.collection("adicionales").orderBy("numero", "asc").get();
    return snap.docs.map((d) => ({
      id: d.id,
      ...serializarItem<Omit<AdicionalObra, "id">>(d.data()),
    })) as AdicionalObra[];
  }
}

export const trazabilidadPreciosRepository = new TrazabilidadPreciosRepository();


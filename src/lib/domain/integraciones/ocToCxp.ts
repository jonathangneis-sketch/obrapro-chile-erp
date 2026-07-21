import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface OrdenCompraMinima {
  id: string;
  numeroOC: string;
  proveedor: string;
  rutProveedor?: string;
  proyecto: string;
  fechaEmision: string;
  montoNeto: number;
  montoIva: number;
  montoTotal: number;
  organizationId: string;
}

function vencimiento30d(fechaEmision: string): string {
  const d = new Date(fechaEmision);
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

/**
 * Convierte una Orden de Compra recibida en una Cuenta por Pagar (CxP).
 * Se invoca cuando el estado de la OC pasa a "Recibida" (mercadería en obra).
 */
export async function ocToCxp(oc: OrdenCompraMinima): Promise<string> {
  if (!oc.organizationId) {
    throw new Error("La OC no tiene un organizationId asociado.");
  }

  const docData = {
    organizationId: oc.organizationId,
    tipo: "Recibida" as const,
    origen: "ORDEN_DE_COMPRA",
    referenciaId: oc.id,

    // Campos que espera la vista finanzas/cxp (interfaz Factura)
    numeroFactura: oc.numeroOC || `OC-${oc.id.slice(0, 6)}`,
    entidad: oc.proveedor,
    monto: oc.montoTotal,
    fechaEmision: oc.fechaEmision,
    fechaVencimiento: vencimiento30d(oc.fechaEmision),
    estado: "Pendiente" as const,

    // Detalle económico
    montoNeto: oc.montoNeto,
    montoIva: oc.montoIva,
    rutProveedor: oc.rutProveedor ?? "",
    proyectoNombre: oc.proyecto,

    _ts: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, "finanzas_facturacion"), docData);
    return ref.id;
  } catch (error) {
    console.error("Error al registrar CxP desde OC:", error);
    throw new Error("No se pudo registrar la Cuenta por Pagar.");
  }
}

export interface SubcontratoMinimo {
  id: string;
  empresa: string;
  rut: string;
  montoContrato: number;
  fechaInicio: string;
  fechaTermino: string;
  organizationId: string;
}

/**
 * Registra una Cuenta por Pagar desde un subcontrato activo.
 * Acción manual: el usuario decide cuándo emitir el documento de cobro.
 */
export async function subcontratoToCxp(
  sub: SubcontratoMinimo,
): Promise<string> {
  if (!sub.organizationId) {
    throw new Error("El subcontrato no tiene un organizationId asociado.");
  }

  const montoNeto = Math.round(sub.montoContrato / 1.19);
  const montoIva = sub.montoContrato - montoNeto;

  const docData = {
    organizationId: sub.organizationId,
    tipo: "Recibida" as const,
    origen: "SUBCONTRATO",
    referenciaId: sub.id,

    numeroFactura: `SUB-${sub.id.slice(0, 6)}`,
    entidad: sub.empresa,
    monto: sub.montoContrato,
    fechaEmision: sub.fechaInicio,
    fechaVencimiento: sub.fechaTermino,
    estado: "Pendiente" as const,

    montoNeto,
    montoIva,
    rutProveedor: sub.rut,

    _ts: serverTimestamp(),
  };

  try {
    const ref = await addDoc(collection(db, "finanzas_facturacion"), docData);
    return ref.id;
  } catch (error) {
    console.error("Error al registrar CxP desde Subcontrato:", error);
    throw new Error("No se pudo registrar la Cuenta por Pagar.");
  }
}

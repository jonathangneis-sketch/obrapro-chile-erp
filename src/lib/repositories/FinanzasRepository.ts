import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Query,
  DocumentData,
  onSnapshot,
} from "firebase/firestore";
import { Gasto, EstadoDePago } from "@/types/finanzas";
import { EstadoPago } from "@/types/edp";

// ─── Tipos locales de facturación ─────────────────────────────────────────────

export interface FacturaFinanzas {
  id: string;
  organizationId: string;
  numeroFactura: string;
  entidad: string;
  tipo: string; // "Emitida" | "Recibida" | "Emitida (Venta)" | "Recibida (Compra)"
  monto: number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  /** Discriminador de colección origen (solo en CxC) */
  _fuente?: "finanzas_facturacion" | "cuentas_por_cobrar";
}

export interface FacturaCxC extends FacturaFinanzas {
  _fuente: "finanzas_facturacion" | "cuentas_por_cobrar";
}

export type FacturaInput = Omit<FacturaFinanzas, "id" | "_fuente">;

/**
 * Cuenta por Cobrar — creada por `edpToCxc()` cuando un EDP de proyecto es
 * aprobado por el mandante (ver EstadosPagoView.tsx). Claves reales escritas
 * por ese puente (corregido jul-2026, ver comentario en edpToCxc.ts).
 */
export interface CuentaPorCobrar {
  id: string;
  organizationId: string;
  edpId: string;
  proyectoId: string;
  projectId: string;
  mandanteId: string;
  numeroEdp: number | null;
  nombreCorto: string | null;
  monto: number;
  montoNeto: number;
  montoTotal: number;
  fechaEmisionCxC: string;
  estadoCobranza: "pendiente" | "cobrado";
}

export interface Presupuesto {
  id: string;
  organizationId: string;
  proyecto: string;
  montoTotal: number;
  montoConsumido: number;
  fechaInicio: string;
  estado: "Aprobado" | "En Revisión" | "Sobrepasado";
}

export type PresupuestoInput = Omit<Presupuesto, "id">;

// ─── Colecciones ──────────────────────────────────────────────────────────────

const COL_FACT = "finanzas_facturacion";
const COL_CXC = "cuentas_por_cobrar";
const COL_PRES = "finanzas_presupuestos";

// ─── Repository ───────────────────────────────────────────────────────────────

export class FinanzasRepository {
  // ── Gastos de proyecto (legacy — usados por pantallas de proyecto) ───────────

  async listGastos(projectId: string): Promise<Gasto[]> {
    const q = query(
      collection(db, "proyectos", projectId, "gastos"),
      orderBy("fechaEmision", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Gasto);
  }

  async addGasto(
    projectId: string,
    data: Omit<Gasto, "id" | "_ts">,
  ): Promise<string> {
    const ref = await addDoc(collection(db, "proyectos", projectId, "gastos"), {
      ...data,
      _ts: serverTimestamp(),
    });
    return ref.id;
  }

  async updateGasto(
    projectId: string,
    gastoId: string,
    data: Partial<Omit<Gasto, "id" | "_ts">>,
  ): Promise<void> {
    await updateDoc(doc(db, "proyectos", projectId, "gastos", gastoId), {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async deleteGasto(projectId: string, gastoId: string): Promise<void> {
    await deleteDoc(doc(db, "proyectos", projectId, "gastos", gastoId));
  }

  // ── Estados de Pago de proyecto ───────────────────────────────────────────

  async listEstadosDePago(projectId: string): Promise<EstadoDePago[]> {
    const q = query(
      collection(db, "proyectos", projectId, "estados_de_pago"),
      orderBy("numeroEdp", "desc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as EstadoDePago);
  }

  async addEstadoDePago(
    projectId: string,
    data: Omit<EstadoDePago, "id" | "_ts">,
  ): Promise<string> {
    const ref = await addDoc(
      collection(db, "proyectos", projectId, "estados_de_pago"),
      {
        ...data,
        _ts: serverTimestamp(),
      },
    );
    return ref.id;
  }

  async updateEstadoDePago(
    projectId: string,
    edpId: string,
    data: Partial<Omit<EstadoDePago, "id" | "_ts">>,
  ): Promise<void> {
    await updateDoc(doc(db, "proyectos", projectId, "estados_de_pago", edpId), {
      ...data,
      _ts: serverTimestamp(),
    });
  }

  async deleteEstadoDePago(projectId: string, edpId: string): Promise<void> {
    await deleteDoc(doc(db, "proyectos", projectId, "estados_de_pago", edpId));
  }

  // ── Estados de Pago ────────────────────────────────────────────────────────
  // ⚠ FIX BUG (21-jul-2026): leía de obras/{orgId}/proyectos/{id}/estados_pago
  // (path legado), pero edpService.guardarBorradorEDP ESCRIBE en el canónico
  // proyectos/{id}/estados_de_pago. Resultado: creabas un EDP en edp/crear y
  // NUNCA aparecía en la lista (edp/page.tsx). Ahora lee del mismo path donde
  // se escribe. Mismo tipo EstadoPago (edpService y este reader lo comparten).
  // `orgId` se mantiene en la firma por compatibilidad (proyectos es raíz).
  static subscribeEstadosPago(
    orgId: string,
    projectId: string,
    callback: (edps: EstadoPago[]) => void,
  ): () => void {
    void orgId;
    const q = query(
      collection(db, "proyectos", projectId, "estados_de_pago"),
      orderBy("numeroEDP", "desc"),
    );
    return onSnapshot(q, (snap) => {
      const data = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as EstadoPago,
      );
      callback(data);
    });
  }

  // ── Facturación (finanzas_facturacion) ────────────────────────────────────

  /** Lista todas las facturas de la organización (para Facturación, Tesorería, Tributario) */
  static async getFacturas(orgId: string): Promise<FacturaFinanzas[]> {
    const q = query(
      collection(db, COL_FACT),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FacturaFinanzas);
  }

  /** Lista solo facturas recibidas (tipo Recibida*) — para CxP */
  static async getFacturasRecibidas(orgId: string): Promise<FacturaFinanzas[]> {
    const all = await FinanzasRepository.getFacturas(orgId);
    return all.filter((f) => f.tipo.toLowerCase().startsWith("recibida"));
  }

  /**
   * Suscribe a facturas emitidas.
   */
  static subscribeFacturasEmitidas(
    orgId: string,
    callback: (docs: DocumentData[]) => void,
  ): () => void {
    const q = query(
      collection(db, COL_FACT),
      where("organizationId", "==", orgId),
      where("tipo", "==", "Emitida"),
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs);
    });
  }

  /**
   * Suscribe a cuentas por cobrar (EDPs).
   */
  static subscribeCuentasPorCobrar(
    orgId: string,
    callback: (docs: DocumentData[]) => void,
  ): () => void {
    const q = query(
      collection(db, COL_CXC),
      where("organizationId", "==", orgId),
    );
    return onSnapshot(q, (snap) => {
      callback(snap.docs);
    });
  }

  /** Crea una factura nueva (addDoc — Firestore asigna el id) */
  static async crearFactura(
    orgId: string,
    data: Omit<FacturaInput, "organizationId">,
  ): Promise<FacturaFinanzas> {
    const payload = {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, COL_FACT), payload);
    return { id: ref.id, ...data, organizationId: orgId };
  }

  /** Actualiza campos de una factura (estado, fechaCobro, etc.) */
  static async actualizarFactura(
    id: string,
    data: Partial<Omit<FacturaFinanzas, "id" | "_fuente">>,
  ): Promise<void> {
    await updateDoc(doc(db, COL_FACT, id), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  }

  /** Actualiza una cuenta por cobrar (EDP) */
  static async actualizarCuentaPorCobrar(
    id: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    await updateDoc(doc(db, COL_CXC, id), data);
  }

  /** Crea una cuenta por cobrar nueva */
  static async addCuentaPorCobrar(data: any): Promise<void> {
    await addDoc(collection(db, COL_CXC), data);
  }

  // ── Presupuestos (finanzas_presupuestos) ──────────────────────────────────

  /** Lista presupuestos de la organización */
  static async getPresupuestos(orgId: string): Promise<Presupuesto[]> {
    try {
      const q = query(
        collection(db, COL_PRES),
        where("organizationId", "==", orgId),
        orderBy("fechaInicio", "desc"),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Presupuesto);
    } catch {
      // Fallback sin orderBy si falta índice compuesto
      const q = query(
        collection(db, COL_PRES),
        where("organizationId", "==", orgId),
      );
      const snap = await getDocs(q);
      const docs = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Presupuesto,
      );
      return docs.sort(
        (a, b) =>
          new Date(b.fechaInicio).getTime() - new Date(a.fechaInicio).getTime(),
      );
    }
  }

  /** Crea un presupuesto nuevo */
  static async crearPresupuesto(
    orgId: string,
    data: Omit<PresupuestoInput, "organizationId">,
  ): Promise<Presupuesto> {
    const payload = {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, COL_PRES), payload);
    return { id: ref.id, ...data, organizationId: orgId };
  }

  // ── Trabajadores activos (lectura para proyección de nómina en Flujo de Caja) ─

  /**
   * Lee trabajadores activos de la colección raíz `trabajadores` (flat tenancy).
   * Distinta de `organizaciones/{orgId}/trabajadores` usada por RRHHRepo.
   * Se usa solo para calcular costo de nómina proyectada en Flujo de Caja.
   *
   * ⚠ FIX BUG (23-jul-2026): filtraba `estado == "Activo"` (mayúscula) y leía
   * `sueldo_base` (snake_case) — el modelo canónico Trabajador (@/types/rrhh,
   * usado por el módulo Capital Humano) usa `estado: "activo"` (minúscula) y
   * `sueldoBase` (camelCase). La query nunca matcheaba nada: la proyección de
   * nómina en Flujo de Caja estaba silenciosamente vacía siempre.
   */
  static async getTrabajadoresActivos(
    orgId: string,
  ): Promise<{ id: string; sueldoBase?: number }[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
      where("estado", "==", "activo"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      sueldoBase: d.data()?.sueldoBase as number | undefined,
    }));
  }
}

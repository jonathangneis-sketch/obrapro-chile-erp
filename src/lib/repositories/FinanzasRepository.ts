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

// ─── Tesorería — cuentas bancarias y conciliación ──────────────────────────────

export interface CuentaBancaria {
  id: string;
  organizationId: string;
  banco: string;
  numeroCuenta: string;
  tipoCuenta: "corriente" | "vista" | "ahorro";
  saldoInicial: number;
}

export type CuentaBancariaInput = Omit<CuentaBancaria, "id" | "organizationId">;

export interface MovimientoBancario {
  id: string;
  organizationId: string;
  cuentaId: string;
  fecha: string; // ISO 8601
  glosa: string;
  monto: number; // siempre positivo; el signo lo da `tipo`
  tipo: "cargo" | "abono"; // cargo = sale dinero de la cuenta, abono = entra dinero
  conciliado: boolean;
  conciliadoRefId?: string;
  conciliadoRefTipo?: "factura" | "cxc";
}

export type MovimientoBancarioInput = Omit<
  MovimientoBancario,
  "id" | "organizationId" | "conciliado" | "conciliadoRefId" | "conciliadoRefTipo"
>;

// NOTA (jul-2026): existió aquí un CRUD manual de "Presupuesto" (proyecto en
// texto libre + montoConsumido tipeado a mano) totalmente desconectado del
// Presupuesto Maestro real (proyectos/{id}/presupuesto_partidas). La página
// que lo usaba (finanzas/presupuestos) ahora consolida en tiempo real desde
// presupuestoMaestroService + FinanzasRepository.listGastos + Órdenes de
// Compra — ver ese archivo. Se eliminó para no tener dos presupuestos que no
// se hablan entre sí.

// ─── Colecciones ──────────────────────────────────────────────────────────────

const COL_FACT = "finanzas_facturacion";
const COL_CXC = "cuentas_por_cobrar";
const COL_CUENTAS_BANCARIAS = "finanzas_cuentas_bancarias";
const COL_MOVIMIENTOS = "finanzas_movimientos_bancarios";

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

  /** Lista (lectura única) las cuentas por cobrar de la organización — usado para sugerencias de conciliación en Tesorería */
  static async getCuentasPorCobrar(orgId: string): Promise<CuentaPorCobrar[]> {
    const q = query(
      collection(db, COL_CXC),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CuentaPorCobrar);
  }

  // ── Tesorería (cuentas bancarias, movimientos y conciliación) ────────────────

  /** Lista las cuentas bancarias de la organización */
  static async getCuentasBancarias(orgId: string): Promise<CuentaBancaria[]> {
    const q = query(
      collection(db, COL_CUENTAS_BANCARIAS),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CuentaBancaria);
  }

  /** Crea una cuenta bancaria nueva */
  static async crearCuentaBancaria(
    orgId: string,
    data: CuentaBancariaInput,
  ): Promise<CuentaBancaria> {
    const payload = {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, COL_CUENTAS_BANCARIAS), payload);
    return { id: ref.id, ...data, organizationId: orgId };
  }

  /** Lista los movimientos bancarios de una cuenta (más reciente primero) */
  static async getMovimientos(
    orgId: string,
    cuentaId: string,
  ): Promise<MovimientoBancario[]> {
    const q = query(
      collection(db, COL_MOVIMIENTOS),
      where("organizationId", "==", orgId),
      where("cuentaId", "==", cuentaId),
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as MovimientoBancario,
    );
    return docs.sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime(),
    );
  }

  /** Registra un movimiento bancario manual (carga manual — sin integración con el banco) */
  static async crearMovimiento(
    orgId: string,
    data: MovimientoBancarioInput,
  ): Promise<MovimientoBancario> {
    const payload = {
      ...data,
      organizationId: orgId,
      conciliado: false,
      creadoEn: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, COL_MOVIMIENTOS), payload);
    return { id: ref.id, ...data, organizationId: orgId, conciliado: false };
  }

  /**
   * Concilia un movimiento bancario contra una factura o cuenta por cobrar.
   * Requiere confirmación manual del usuario (el sistema solo sugiere candidatos
   * por monto — nunca concilia automáticamente). Al confirmar, además de marcar
   * el movimiento como conciliado, cascada el estado del documento referenciado:
   * factura → "Pagada", cuenta por cobrar → estadoCobranza "cobrado".
   */
  static async conciliarMovimiento(
    movimientoId: string,
    refId: string,
    refTipo: "factura" | "cxc",
  ): Promise<void> {
    await updateDoc(doc(db, COL_MOVIMIENTOS, movimientoId), {
      conciliado: true,
      conciliadoRefId: refId,
      conciliadoRefTipo: refTipo,
    });
    if (refTipo === "factura") {
      await FinanzasRepository.actualizarFactura(refId, { estado: "Pagada" });
    } else {
      await FinanzasRepository.actualizarCuentaPorCobrar(refId, {
        estadoCobranza: "cobrado",
      });
    }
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

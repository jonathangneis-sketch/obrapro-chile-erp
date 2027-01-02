import { db, auth } from "../firebase";
import { registrarCobroEdpAction } from "@/app/actions/cobroEdpActions";
import { pagarCuentaNominaAction } from "@/app/actions/pagoNominaActions";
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
  DocumentData,
  onSnapshot,
} from "firebase/firestore";
import { Gasto, EstadoDePago, NotaDTE, NotaDTEInput, CamposDTE } from "@/types/finanzas";

// ─── Tipos locales de facturación ─────────────────────────────────────────────

export interface FacturaFinanzas extends CamposDTE {
  id: string;
  organizationId: string;
  numeroFactura: string;
  entidad: string;
  tipo: string; // "Emitida" | "Recibida" | "Emitida (Venta)" | "Recibida (Compra)"
  monto: number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  /**
   * Orden de Compra asociada. 
   * Requerido para el 3-way match (Factura contra Recepción de Bodega y OC).
   */
  ocId?: string;
  /** Número legible de la OC (OC-2026-0001), desnormalizado para la UI. */
  ocNumero?: string;
  /**
   * Origen del registro.
   *   - `"manual"` (o ausente): factura real registrada por el usuario o DTE.
   *   - `"recepcion_oc"`: CxP PROVISORIA generada automáticamente al recibir una
   *     OC en bodega. Refleja la obligación con el proveedor, pero NO es un
   *     documento tributario: no entra al Libro de Compras ni da crédito fiscal
   *     hasta que se registre la factura real del proveedor, que la reemplaza.
   *   - `"nomina"`: obligación generada por una liquidación (sueldo líquido,
   *     Previred) o un finiquito. Es una cuenta por pagar, no una compra con IVA: jamás entra
   *     al Libro de Compras ni al crédito fiscal.
   *   - `"edp"`: borrador de factura de VENTA creado desde un EDP aprobado
   *     (`edpFacturacionActions.ts`). Aún no es un DTE emitido: `estadoDTE`
   *     queda ausente hasta que el usuario confirma la emisión electrónica.
   */
  origen?: "manual" | "recepcion_oc" | "nomina" | "edp";
  /** EDP que originó la factura (solo `origen: "edp"`). */
  edpId?: string;
  /** Periodo YYYY-MM de la obligación (solo `origen: "nomina"`). */
  periodo?: string;
  /**
   * Liquidación que originó la obligación (solo `origen: "nomina"` generada al
   * liquidar). Es la clave de idempotencia: re-guardar la misma liquidación
   * actualiza la CxP en vez de crear otra.
   */
  liquidacionId?: string;
  /** La liquidación sigue en borrador: la cuenta se muestra, pero no se paga hasta emitirla. */
  liquidacionBorrador?: boolean;
  /** Qué obligación de la liquidación representa esta fila. */
  concepto?: "sueldo_liquido" | "previred_liquidacion" | "finiquito";
  /**
   * Fecha ISO (YYYY-MM-DD) en que se registró el pago efectivo. Se estampa al
   * marcar la factura como "Pagada" (ver `FinanzasApplicationService`); ausente
   * en facturas creadas antes del 2026-08-13 o que aún no se han pagado.
   */
  fechaPago?: string;
  /** Discriminador de colección origen (solo en CxC) */
  _fuente?: "finanzas_facturacion" | "cuentas_por_cobrar";
  /**
   * URL del DTE (PDF o XML) adjunto
   */
  archivoURL?: string;
  /**
   * Snapshot del receptor con que se emitió el DTE (solo facturas emitidas por
   * el proveedor externo). Las notas NC/ND lo reutilizan: el SII exige los
   * mismos datos del receptor del documento que corrigen.
   */
  receptorDTE?: {
    rut: string;
    razonSocial: string;
    giro: string;
    direccion: string;
    comuna: string;
    ciudad?: string;
    email?: string;
  };
  /**
   * Documento virtual SOLO para la proyección de flujo de caja (p. ej. la
   * nómina estimada de los próximos meses). No está persistido: se descarta al
   * recargar y no debe confundirse con una obligación real en CxP.
   */
  esProyectado?: boolean;
}

export interface FacturaCxC extends FacturaFinanzas {
  _fuente: "finanzas_facturacion" | "cuentas_por_cobrar";
}

/** Resultado de registrar un cobro: un abono menor al esperado no cierra la factura ni el EDP. */
export interface ResultadoCobroEdp {
  cobroCompleto: boolean;
  saldoPendiente: number;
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
  /** Retención de garantía y líquido del EDP (solo en cuentas creadas desde dic-2026). */
  montoRetencionGarantia?: number;
  montoLiquidoAPagar?: number;
  /** Fecha estimada de pago YYYY-MM-DD; hoy ninguna pantalla la escribe. */
  fechaPagoEstimada?: string;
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
const COL_NOTAS_DTE = "finanzas_notas_dte";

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

  /**
   * @deprecated Crea el EDP desde el navegador, con el correlativo y los montos
   * que traiga `data` (sin numeración atómica ni validación del EDP anterior).
   * Usa `crearEdpAction` (`src/app/actions/edpActions.ts`): numera con un
   * contador transaccional, valida el EDP anterior y recalcula los montos en el
   * servidor. Se conserva solo por compatibilidad con otros llamadores.
   */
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

  /**
   * @deprecated No cambiar `flujoEstado` desde aquí (escritura directa desde el
   * navegador, sin validar rol ni transición ni bitácora): usa
   * `avanzarFlujoEdpAction` (`src/app/actions/edpFlujoActions.ts`).
   */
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
    return all.filter((f) => (f.tipo ?? "").toLowerCase().startsWith("recibida"));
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
    /**
     * Falla de la suscripción (permisos, red, índice). Sin este callback el
     * error de Firestore se perdía y la pantalla mostraba CxC sin los EDP,
     * como si no hubiera nada por cobrar.
     */
    onError?: (error: unknown) => void,
  ): () => void {
    const q = query(
      collection(db, COL_CXC),
      where("organizationId", "==", orgId),
    );
    return onSnapshot(
      q,
      (snap) => {
        callback(snap.docs);
      },
      (error) => {
        if (onError) onError(error);
        else console.error("Error en la suscripción a cuentas por cobrar:", error);
      },
    );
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

  /**
   * Crea o actualiza la CxP de nómina de UNA liquidación, sin duplicar.
   *
   * La clave es `(organizationId, liquidacionId, concepto)`. Se busca con una
   * query de igualdad (no con `getDoc` sobre un id fijo: las reglas de
   * Firestore dependen de `resource.data`, así que leer un documento que aún
   * no existe da permission-denied). Si la CxP existe y ya no está Pendiente
   * (pagada o anulada) no se toca: re-guardar una liquidación no puede
   * "des-pagar" una deuda.
   */
  static async upsertObligacionNomina(
    orgId: string,
    clave: { liquidacionId: string; concepto: NonNullable<FacturaFinanzas["concepto"]> },
    data: Omit<FacturaInput, "organizationId" | "liquidacionId" | "concepto">,
  ): Promise<"creada" | "actualizada" | "omitida"> {
    const q = query(
      collection(db, COL_FACT),
      where("organizationId", "==", orgId),
      where("liquidacionId", "==", clave.liquidacionId),
      where("concepto", "==", clave.concepto),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const existente = snap.docs[0];
      if (existente.data().estado !== "Pendiente") return "omitida";
      await updateDoc(existente.ref, {
        monto: data.monto,
        fechaVencimiento: data.fechaVencimiento,
        entidad: data.entidad,
        updatedAt: new Date().toISOString(),
      });
      return "actualizada";
    }
    await addDoc(collection(db, COL_FACT), {
      ...data,
      ...clave,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return "creada";
  }

  /**
   * ¿Ya existe la CxP AGREGADA de Previred del período (la que genera el
   * archivo Previred)? Si existe, las CxP de Previred por liquidación
   * duplicarían la misma obligación.
   */
  static async existeObligacionPreviredAgregada(
    orgId: string,
    periodo: string,
  ): Promise<boolean> {
    const q = query(
      collection(db, COL_FACT),
      where("organizationId", "==", orgId),
      where("periodo", "==", periodo),
      where("numeroFactura", "==", `PREVIRED-${periodo}`),
    );
    const snap = await getDocs(q);
    return snap.docs.some((d) => d.data().estado !== "Anulada");
  }

  /** Actualiza campos de una factura (estado, fechaCobro, etc.) */
  static async actualizarFactura(
    id: string,
    data: Partial<Omit<FacturaFinanzas, "id" | "_fuente">>,
  ): Promise<void> {
    // Cobrar la factura de un EDP: el servidor deja factura y EDP pagados en
    // una sola transacción (el EDP no se puede tocar desde el navegador).
    if (data.estado === "Pagada" && (await FinanzasRepository.esCobroDeEdp(COL_FACT, id))) {
      await FinanzasRepository.cobrarEdpEnServidor("factura", id, data.fechaPago);
      const resto = Object.fromEntries(
        Object.entries(data).filter(([k]) => k !== "estado" && k !== "fechaPago"),
      );
      if (Object.keys(resto).length > 0) {
        await updateDoc(doc(db, COL_FACT, id), { ...resto, updatedAt: new Date().toISOString() });
      }
      return;
    }
    // Pagar un sueldo: el servidor comprueba que la liquidación esté emitida y
    // deja cuenta y liquidación pagadas juntas.
    if (data.estado === "Pagada" && (await FinanzasRepository.esCuentaDeNomina(id))) {
      await FinanzasRepository.pagarNominaEnServidor(id, data.fechaPago);
      return;
    }
    await updateDoc(doc(db, COL_FACT, id), {
      ...data,
      updatedAt: new Date().toISOString(),
    });
  }

  /** ¿La cuenta por pagar nació de una liquidación de sueldo? */
  private static async esCuentaDeNomina(id: string): Promise<boolean> {
    const snap = await getDoc(doc(db, COL_FACT, id));
    if (!snap.exists()) return false;
    const d = snap.data() as Partial<FacturaFinanzas>;
    return d.origen === "nomina" && typeof d.liquidacionId === "string" && d.liquidacionId !== "";
  }

  private static async pagarNominaEnServidor(id: string, fechaPago?: string): Promise<void> {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Tu sesión expiró. Vuelve a entrar.");
    const r = await pagarCuentaNominaAction(idToken, id, fechaPago);
    if (!r.ok) throw new Error(r.error);
  }

  /** Actualiza una cuenta por cobrar (EDP) */
  static async actualizarCuentaPorCobrar(
    id: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    if (data.estadoCobranza === "cobrado" && (await FinanzasRepository.esCobroDeEdp(COL_CXC, id))) {
      await FinanzasRepository.cobrarEdpEnServidor("cxc", id);
      const resto = Object.fromEntries(Object.entries(data).filter(([k]) => k !== "estadoCobranza"));
      if (Object.keys(resto).length > 0) await updateDoc(doc(db, COL_CXC, id), resto);
      return;
    }
    await updateDoc(doc(db, COL_CXC, id), data);
  }

  /** ¿El documento nació de un estado de pago? (la CxC siempre; la factura si `origen: "edp"`). */
  private static async esCobroDeEdp(coleccion: string, id: string): Promise<boolean> {
    const snap = await getDoc(doc(db, coleccion, id));
    if (!snap.exists()) return false;
    const d = snap.data() as Record<string, unknown>;
    const proyectoId = typeof d.projectId === "string" ? d.projectId : d.proyectoId;
    return (
      (coleccion === COL_CXC || d.origen === "edp") &&
      typeof d.edpId === "string" && d.edpId !== "" &&
      typeof proyectoId === "string" && proyectoId !== ""
    );
  }

  /**
   * Registra el cobro en el servidor: factura/CxC y EDP quedan pagados juntos
   * o ninguno (ver `registrarCobroEdpAction`). Si falla lanza un error con
   * mensaje para el usuario, y nada queda a medias.
   */
  private static async cobrarEdpEnServidor(
    origen: "factura" | "cxc",
    id: string,
    fechaPago?: string,
    montoCobrado?: number,
    movimientoId?: string,
  ): Promise<ResultadoCobroEdp> {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Tu sesión expiró. Vuelve a entrar.");
    const r = await registrarCobroEdpAction(idToken, {
      origen,
      id,
      ...(fechaPago ? { fechaPago } : {}),
      ...(montoCobrado !== undefined ? { montoCobrado } : {}),
      ...(movimientoId ? { movimientoId } : {}),
    });
    if (!r.ok) throw new Error(r.error || "No se pudo registrar el cobro. Inténtalo de nuevo.");
    return { cobroCompleto: !r.parcial, saldoPendiente: r.saldoPendiente ?? 0 };
  }

  /** Crea una cuenta por cobrar nueva */
  static async addCuentaPorCobrar<T extends Record<string, unknown>>(
    data: T,
  ): Promise<void> {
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
  ): Promise<ResultadoCobroEdp> {
    // Primero el cobro (si el servidor lo rechaza, el movimiento no queda
    // conciliado contra un documento que sigue pendiente por error).
    const coleccion = refTipo === "factura" ? COL_FACT : COL_CXC;
    let resultado: ResultadoCobroEdp = { cobroCompleto: true, saldoPendiente: 0 };
    if (await FinanzasRepository.esCobroDeEdp(coleccion, refId)) {
      // El abono real del banco decide si el cobro es completo o parcial. Se
      // manda el id del movimiento: el servidor relee su monto y lo ACUMULA con
      // los abonos anteriores (60 % + 40 % deja el cobro pagado) sin contar dos
      // veces el mismo movimiento.
      const mov = await getDoc(doc(db, COL_MOVIMIENTOS, movimientoId));
      const abono = mov.exists() ? (mov.data() as { monto?: unknown }).monto : undefined;
      resultado = await FinanzasRepository.cobrarEdpEnServidor(
        refTipo,
        refId,
        undefined,
        typeof abono === "number" ? abono : undefined,
        movimientoId,
      );
    } else if (refTipo === "factura") {
      await FinanzasRepository.actualizarFactura(refId, { estado: "Pagada" });
    } else {
      await FinanzasRepository.actualizarCuentaPorCobrar(refId, { estadoCobranza: "cobrado" });
    }
    await updateDoc(doc(db, COL_MOVIMIENTOS, movimientoId), {
      conciliado: true,
      conciliadoRefId: refId,
      conciliadoRefTipo: refTipo,
    });
    return resultado;
  }

  // ── Trabajadores activos (lectura para proyección de nómina en Flujo de Caja) ─
  // ── Notas de Crédito / Débito (DTE 61 y 56) ──────────────────────────────

  /** Lista todas las notas DTE de la organización, más recientes primero */
  static async getNotasDTE(orgId: string): Promise<NotaDTE[]> {
    // Se ordena en cliente: `where + orderBy` exigiría un índice compuesto que
    // habría que desplegar aparte, y el volumen de notas por organización es bajo.
    const q = query(
      collection(db, COL_NOTAS_DTE),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as NotaDTE)
      .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision));
  }

  /** Obtiene una nota DTE por su id */
  static async getNotaDTE(notaId: string): Promise<NotaDTE | null> {
    const snap = await getDoc(doc(db, COL_NOTAS_DTE, notaId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as NotaDTE;
  }

  /** Crea una nota DTE (Crédito o Débito) */
  static async crearNotaDTE(
    orgId: string,
    data: Omit<NotaDTEInput, "organizationId">,
  ): Promise<NotaDTE> {
    const payload = {
      ...data,
      organizationId: orgId,
      _ts: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, COL_NOTAS_DTE), payload);
    return { id: ref.id, ...data, organizationId: orgId };
  }

  /** Anula una nota DTE (estado terminal — no se puede revertir) */
  static async anularNotaDTE(notaId: string): Promise<void> {
    await updateDoc(doc(db, COL_NOTAS_DTE, notaId), {
      estado: "anulada",
      updatedAt: new Date().toISOString(),
    });
  }

  /**
   * Lista notas DTE que referencian una factura específica.
   * Usado por el 3-way match y para calcular el monto neto vigente de una
   * factura (monto original − suma de notas de crédito + notas de débito).
   */
  static async getNotasPorFactura(
    orgId: string,
    facturaId: string,
  ): Promise<NotaDTE[]> {
    const q = query(
      collection(db, COL_NOTAS_DTE),
      where("organizationId", "==", orgId),
      where("facturaReferenciaId", "==", facturaId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as NotaDTE);
  }
}

import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import type {
  FacturaFinanzas,
  FacturaInput,
  CuentaPorCobrar,
  CuentaBancaria,
  CuentaBancariaInput,
  MovimientoBancario,
  MovimientoBancarioInput,
} from "@/lib/repositories/FinanzasRepository";
import type { DocumentData } from "firebase/firestore";
import type {
  NotaDTE,
  NotaDTEInput,
  Gasto,
  EstadoDePago,
  LibroResumen,
} from "@/types/finanzas";
import type { OrdenCompra } from "@/types/abastecimiento";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import {
  buildLibroCompras,
  buildLibroVentas,
} from "@/lib/domain/finanzas/libroComprasVentas";
import {
  validarThreeWayMatch,
  validarThreeWayMatchBatch,
  type ThreeWayMatchResult,
} from "@/lib/domain/finanzas/threeWayMatch";

export type EstadoFactura = FacturaFinanzas["estado"];

/**
 * Datos mínimos que el service necesita de una factura para poder validar una
 * transición de estado. Es un `Pick` y no la entidad completa a propósito: las
 * vistas de Finanzas trabajan con modelos de presentación (`FilaCxC`,
 * `FacturaRecibida`) y exigirles la entidad entera las obligaría a arrastrar
 * campos que no usan, o peor, a castear.
 *
 * `estado` es obligatorio porque sin él no se puede comprobar la regla de
 * estado terminal — que es justamente lo que este service existe para impedir.
 */
export type FacturaRef = Pick<
  FacturaFinanzas,
  "id" | "numeroFactura" | "estado"
>;

/** Datos mínimos de una CxC para validar su inmutabilidad. */
export type CuentaPorCobrarRef = Pick<CuentaPorCobrar, "id" | "estadoCobranza">;

/** Resultado de una operación en lote, con el detalle de lo que falló. */
export interface ResultadoLote {
  exitosas: string[];
  fallidas: { id: string; motivo: string }[];
}

/**
 * Finanzas Application Service
 *
 * Responsabilidades:
 * - Encapsular las reglas de negocio de facturación y cuentas por cobrar, que
 *   antes no existían: `FinanzasRepository` expone métodos `static` que
 *   persisten lo que reciban, sin validar nada.
 * - Ser el único punto por el que la UI de Finanzas escribe. Antes las cuatro
 *   pantallas (`facturacion`, `cxc`, `cxp`, `tesoreria`) llamaban al
 *   repositorio directo, de modo que la misma operación ("marcar pagada") se
 *   implementaba cuatro veces con criterios distintos.
 */
export class FinanzasApplicationService {
  /** Instancia privada — Gastos y Estados de Pago son métodos de instancia en FinanzasRepository. */
  private repo = new FinanzasRepository();

  // ── Lecturas ───────────────────────────────────────────────────────────────
  // Se exponen para que las vistas no necesiten importar el repositorio, y así
  // el acoplamiento UI → Repository quede realmente cortado y no a medias.

  async listarFacturas(organizationId: string): Promise<FacturaFinanzas[]> {
    return FinanzasRepository.getFacturas(organizationId);
  }

  async listarFacturasRecibidas(
    organizationId: string,
  ): Promise<FacturaFinanzas[]> {
    return FinanzasRepository.getFacturasRecibidas(organizationId);
  }

  async listarCuentasPorCobrar(
    organizationId: string,
  ): Promise<CuentaPorCobrar[]> {
    return FinanzasRepository.getCuentasPorCobrar(organizationId);
  }

  // ── Escrituras ─────────────────────────────────────────────────────────────

  /**
   * Valida y crea una factura.
   *
   * Reglas:
   * - `numeroFactura` no puede ir vacío: es el identificador con el que la
   *   factura se cruza contra el SII y contra la cartola bancaria; sin él el
   *   documento es inconciliable.
   * - `monto > 0`. Una factura en 0 descuadra los KPI de cartera sin que nadie
   *   lo note, porque no aparece como error en ninguna parte.
   * - `fechaVencimiento >= fechaEmision`: una factura que vence antes de
   *   emitirse envejece mal la deuda y corrompe la proyección de flujo de caja.
   */
  async crearFacturaValidada(
    data: Omit<FacturaInput, "organizationId">,
    organizationId: string,
  ): Promise<FacturaFinanzas> {
    if (!data.numeroFactura || data.numeroFactura.trim() === "") {
      throw new Error("La factura debe tener un número de factura.");
    }
    if (!(data.monto > 0)) {
      throw new Error(
        `El monto de la factura ${data.numeroFactura} debe ser mayor a 0 (recibido: ${data.monto}).`,
      );
    }
    if (data.fechaEmision && data.fechaVencimiento) {
      const emision = new Date(data.fechaEmision);
      const vencimiento = new Date(data.fechaVencimiento);
      if (
        !isNaN(emision.getTime()) &&
        !isNaN(vencimiento.getTime()) &&
        vencimiento < emision
      ) {
        throw new Error(
          `La fecha de vencimiento (${data.fechaVencimiento}) de la factura ` +
            `${data.numeroFactura} no puede ser anterior a la fecha de emisión (${data.fechaEmision}).`,
        );
      }
    }
    // Una factura registrada ya como Pagada debe llevar su fecha de pago, igual
    // que cuando se marca pagada después (`actualizarEstadoFactura`).
    const datos =
      data.estado === "Pagada" && !data.fechaPago
        ? { ...data, fechaPago: fechaISOLocal() }
        : data;
    const creada = await FinanzasRepository.crearFactura(organizationId, datos);

    // La factura real del proveedor reemplaza a las CxP provisorias que la
    // recepción de bodega generó para la misma OC; si no, la deuda quedaría
    // duplicada (la provisoria + la factura) en CxP y en el flujo de caja.
    if (
      data.ocId &&
      data.origen !== "recepcion_oc" &&
      data.tipo.toLowerCase().startsWith("recibida")
    ) {
      await this.reemplazarCxpProvisorias(organizationId, data.ocId, creada.id);
    }
    return creada;
  }

  /**
   * Anula las CxP provisorias pendientes de una OC. Devuelve cuántas anuló.
   * Las ya pagadas no se tocan (el pago real ocurrió y requiere revisión manual).
   */
  async reemplazarCxpProvisorias(
    organizationId: string,
    ocId: string,
    facturaRealId: string,
  ): Promise<number> {
    const recibidas =
      await FinanzasRepository.getFacturasRecibidas(organizationId);
    const provisorias = recibidas.filter(
      (f) =>
        f.ocId === ocId &&
        f.origen === "recepcion_oc" &&
        f.estado === "Pendiente" &&
        f.id !== facturaRealId,
    );
    for (const f of provisorias) {
      await FinanzasRepository.actualizarFactura(f.id, { estado: "Anulada" });
    }
    return provisorias.length;
  }

  /**
   * Cambia el estado de una factura.
   *
   * Regla dura: `"Anulada"` es terminal. Una factura anulada ya salió del
   * circuito tributario; revivirla a Pendiente o marcarla Pagada produciría un
   * ingreso que no existe. Antes esto no estaba impedido en ninguna de las
   * cuatro pantallas.
   *
   * Al pasar a `"Pagada"` se estampa `fechaPago`. Si el llamador no la entrega
   * se usa la fecha de hoy, pero se permite pasarla explícitamente porque en
   * conciliación bancaria la fecha del pago es la del movimiento en la cartola,
   * no la del día en que se concilia.
   */
  async actualizarEstadoFactura(
    factura: FacturaRef,
    nuevoEstado: EstadoFactura,
    fechaPago?: string,
  ): Promise<void> {
    if (factura.estado === "Anulada") {
      throw new Error(
        `La factura ${factura.numeroFactura} está Anulada (estado terminal) y no puede cambiar de estado.`,
      );
    }
    if (factura.estado === nuevoEstado) return;

    const patch: Partial<Omit<FacturaFinanzas, "id" | "_fuente">> = {
      estado: nuevoEstado,
    };
    if (nuevoEstado === "Pagada") {
      patch.fechaPago = fechaPago ?? fechaISOLocal();
    }
    await FinanzasRepository.actualizarFactura(factura.id, patch);
  }

  /** Atajo de `actualizarEstadoFactura` para el caso más frecuente. */
  async marcarFacturaPagada(
    factura: FacturaRef,
    fechaPago?: string,
  ): Promise<void> {
    await this.actualizarEstadoFactura(factura, "Pagada", fechaPago);
  }

  /**
   * Marca varias facturas como pagadas (conciliación bancaria en lote).
   *
   * No corta al primer error y NO lanza: devuelve qué se aplicó y qué no.
   * Es deliberado. El código anterior recorría las facturas con un `for` y un
   * `await` que abortaba en la primera excepción, dejando parte del lote
   * pagado, y luego mostraba al usuario "las facturas NO se marcaron como
   * pagadas" — un mensaje falso que le hacía reintentar y volver a conciliar lo
   * que ya estaba conciliado. En una mutación de dinero, informar el resultado
   * parcial real vale más que la ilusión de atomicidad.
   */
  async marcarFacturasPagadas(
    facturas: FacturaRef[],
    fechaPago?: string,
  ): Promise<ResultadoLote> {
    const resultado: ResultadoLote = { exitosas: [], fallidas: [] };
    for (const factura of facturas) {
      try {
        await this.marcarFacturaPagada(factura, fechaPago);
        resultado.exitosas.push(factura.id);
      } catch (error) {
        resultado.fallidas.push({
          id: factura.id,
          motivo: error instanceof Error ? error.message : "Error desconocido",
        });
      }
    }
    return resultado;
  }

  /**
   * Marca una Cuenta por Cobrar como cobrada.
   *
   * Regla: una CxC en `"cobrado"` es inmutable. Refleja dinero que ya entró a
   * la cuenta bancaria y que normalmente quedó amarrado a un movimiento en la
   * conciliación; volver a tocarla descuadra esa conciliación ya cerrada.
   */
  async marcarCuentaPorCobrarCobrada(
    cuenta: CuentaPorCobrarRef,
  ): Promise<void> {
    if (cuenta.estadoCobranza === "cobrado") {
      throw new Error(
        `La cuenta por cobrar ${cuenta.id} ya está cobrada y no puede modificarse.`,
      );
    }
    await FinanzasRepository.actualizarCuentaPorCobrar(cuenta.id, {
      estadoCobranza: "cobrado",
    });
  }

  /** Actualización genérica de una CxC, con la misma guardia de inmutabilidad. */
  async actualizarCuentaPorCobrar(
    cuenta: CuentaPorCobrarRef,
    data: Record<string, unknown>,
  ): Promise<void> {
    if (cuenta.estadoCobranza === "cobrado") {
      throw new Error(
        `La cuenta por cobrar ${cuenta.id} ya está cobrada y no puede modificarse.`,
      );
    }
    await FinanzasRepository.actualizarCuentaPorCobrar(cuenta.id, data);
  }

  // ── Notas de Crédito / Débito ─────────────────────────────────────────────
  //
  // Documentos tributarios electrónicos regulados por el SII (Res. Ex. 61/2017).
  // Una Nota de Crédito (DTE 61) anula total o parcialmente una factura; una
  // Nota de Débito (DTE 56) la recarga. Ambas DEBEN referenciar la factura
  // original por folio y fecha — sin esa referencia el SII rechaza la
  // declaración del F29.

  /** Lista notas DTE de la organización */
  async listarNotasDTE(organizationId: string): Promise<NotaDTE[]> {
    return FinanzasRepository.getNotasDTE(organizationId);
  }

  /** Obtiene una nota DTE por id */
  async obtenerNotaDTE(notaId: string): Promise<NotaDTE | null> {
    return FinanzasRepository.getNotaDTE(notaId);
  }

  /** Lista notas que referencian una factura (para calcular monto vigente) */
  async listarNotasPorFactura(
    organizationId: string,
    facturaId: string,
  ): Promise<NotaDTE[]> {
    return FinanzasRepository.getNotasPorFactura(organizationId, facturaId);
  }

  /**
   * Valida y crea una Nota de Crédito o Débito.
   *
   * Reglas SII:
   * - Debe referenciar una factura existente (por id, folio y fecha).
   * - La factura referenciada no puede estar anulada.
   * - El monto de una nota de crédito no puede exceder el monto vigente de la
   *   factura (monto original − créditos anteriores + débitos anteriores).
   * - `folio` obligatorio (identificador ante el SII).
   * - `glosa` obligatoria (el SII la exige y es parte de la auditoría interna).
   * - `montoTotal > 0`.
   * - `fechaEmision` no puede ser anterior a la fecha de la factura original.
   */
  async crearNotaDTEValidada(
    data: Omit<NotaDTEInput, "organizationId" | "ambito">,
    organizationId: string,
  ): Promise<NotaDTE> {
    // ── Validaciones de campo ─────────────────────────────────────────────
    if (!data.folio || String(data.folio).trim() === "") {
      throw new Error("La nota debe tener un folio (obligatorio SII).");
    }
    if (!data.glosa || data.glosa.trim() === "") {
      throw new Error(
        "La glosa es obligatoria (exigida por el SII para auditoría).",
      );
    }
    if (!(data.montoTotal > 0)) {
      throw new Error(
        `El monto total de la nota (folio ${data.folio}) debe ser mayor a 0 (recibido: ${data.montoTotal}).`,
      );
    }
    if (!data.facturaReferenciaId) {
      throw new Error(
        "La nota debe referenciar una factura existente (obligatorio SII).",
      );
    }
    if (
      !data.facturaReferenciaFolio ||
      String(data.facturaReferenciaFolio).trim() === ""
    ) {
      throw new Error("El folio de la factura referenciada es obligatorio.");
    }
    if (!data.facturaReferenciaFecha) {
      throw new Error("La fecha de la factura referenciada es obligatoria.");
    }

    // ── Validación de fecha ───────────────────────────────────────────────
    const fechaNota = new Date(data.fechaEmision);
    const fechaFactura = new Date(data.facturaReferenciaFecha);
    if (
      !isNaN(fechaNota.getTime()) &&
      !isNaN(fechaFactura.getTime()) &&
      fechaNota < fechaFactura
    ) {
      throw new Error(
        `La fecha de emisión de la nota (${data.fechaEmision}) no puede ser ` +
          `anterior a la fecha de la factura referenciada (${data.facturaReferenciaFecha}).`,
      );
    }

    // ── Validación contra la factura original ─────────────────────────────
    // Buscamos la factura entre las de la organización para verificar que
    // existe y que no está anulada.
    const facturas = await FinanzasRepository.getFacturas(organizationId);
    const facturaOriginal = facturas.find(
      (f) => f.id === data.facturaReferenciaId,
    );

    if (!facturaOriginal) {
      throw new Error(
        `No se encontró la factura referenciada (id: ${data.facturaReferenciaId}) ` +
          `en la organización.`,
      );
    }
    if (facturaOriginal.estado === "Anulada") {
      throw new Error(
        `La factura ${facturaOriginal.numeroFactura} está anulada — no se ` +
          `pueden emitir notas contra una factura anulada.`,
      );
    }

    // ── Para notas de crédito: verificar que no exceda el monto vigente ──
    if (data.tipo === "nota_credito") {
      const notasExistentes = await FinanzasRepository.getNotasPorFactura(
        organizationId,
        data.facturaReferenciaId,
      );

      // Monto vigente = monto original − créditos emitidos + débitos emitidos
      // Solo cuentan las notas en estado "emitida" (las anuladas no afectan).
      let ajuste = 0;
      for (const nota of notasExistentes) {
        if (nota.estado === "anulada") continue;
        if (nota.tipo === "nota_credito") {
          ajuste -= nota.montoTotal;
        } else {
          ajuste += nota.montoTotal;
        }
      }
      const montoVigente = facturaOriginal.monto + ajuste;

      if (data.montoTotal > montoVigente) {
        throw new Error(
          `El monto de la nota de crédito (${formatCLPCanonical(data.montoTotal)}) ` +
            `excede el monto vigente de la factura ${facturaOriginal.numeroFactura} ` +
            `(${formatCLPCanonical(montoVigente)}). No se puede acreditar más ` +
            `de lo que queda por cobrar/pagar.`,
        );
      }
    }

    // El libro se deduce de la factura referenciada, no lo elige el usuario.
    const ambito: NotaDTE["ambito"] = facturaOriginal.tipo
      .toLowerCase()
      .startsWith("emitida")
      ? "ventas"
      : "compras";

    return FinanzasRepository.crearNotaDTE(organizationId, { ...data, ambito });
  }

  /**
   * Anula una nota DTE. Estado terminal — una nota anulada no puede revertirse.
   *
   * Regla: solo se anulan notas en estado "emitida". Una nota ya anulada no
   * se puede volver a anular (idempotencia: no lanza, simplemente retorna).
   */
  async anularNotaDTE(notaId: string): Promise<void> {
    const nota = await FinanzasRepository.getNotaDTE(notaId);
    if (!nota) {
      throw new Error(`Nota DTE ${notaId} no encontrada.`);
    }
    if (nota.estado === "anulada") {
      return; // Idempotente — ya está anulada
    }
    await FinanzasRepository.anularNotaDTE(notaId);
  }

  /**
   * Calcula el monto vigente de una factura considerando todas sus notas
   * de crédito y débito emitidas. Es un VIEW, no persiste nada.
   *
   * montoVigente = factura.monto − Σ(NC emitidas) + Σ(ND emitidas)
   */
  async calcularMontoVigenteFactura(
    organizationId: string,
    facturaId: string,
    montoOriginal: number,
  ): Promise<{
    montoVigente: number;
    notasCredito: number;
    notasDebito: number;
  }> {
    const notas = await FinanzasRepository.getNotasPorFactura(
      organizationId,
      facturaId,
    );

    let notasCredito = 0;
    let notasDebito = 0;
    for (const nota of notas) {
      if (nota.estado === "anulada") continue;
      if (nota.tipo === "nota_credito") {
        notasCredito += nota.montoTotal;
      } else {
        notasDebito += nota.montoTotal;
      }
    }

    return {
      montoVigente: montoOriginal - notasCredito + notasDebito,
      notasCredito,
      notasDebito,
    };
  }

  // ── Libro de Compras y Ventas (VIEW calculado) ────────────────────────────
  //
  // No es una colección de Firestore. Se calcula al vuelo desde las fuentes
  // ya existentes. Regulado por Art. 59 DL 825.

  /**
   * Genera el Libro de Compras para un periodo mensual.
   *
   * Orquesta las fuentes: gastos de proyecto(s) + facturas recibidas de org
   * + notas DTE. El llamador pasa los gastos de los proyectos que le
   * interesan (o de todos).
   */
  async generarLibroCompras(
    organizationId: string,
    periodo: string,
    gastos: Gasto[],
  ): Promise<LibroResumen> {
    const [facturasRecibidas, notasDTE] = await Promise.all([
      FinanzasRepository.getFacturasRecibidas(organizationId),
      FinanzasRepository.getNotasDTE(organizationId),
    ]);
    return buildLibroCompras(periodo, gastos, facturasRecibidas, notasDTE);
  }

  /**
   * Genera el Libro de Ventas para un periodo mensual.
   *
   * Orquesta las fuentes: EDPs facturados + facturas emitidas de org +
   * notas DTE. El llamador pasa los EDPs de los proyectos que le interesan.
   */
  async generarLibroVentas(
    organizationId: string,
    periodo: string,
    edps: EstadoDePago[],
  ): Promise<LibroResumen> {
    const [facturas, notasDTE] = await Promise.all([
      FinanzasRepository.getFacturas(organizationId),
      FinanzasRepository.getNotasDTE(organizationId),
    ]);
    // Filtrar solo facturas emitidas (ventas, no compras)
    const facturasEmitidas = facturas.filter((f) =>
      f.tipo.toLowerCase().startsWith("emitida"),
    );
    return buildLibroVentas(periodo, edps, facturasEmitidas, notasDTE);
  }

  // ── 3-Way Match: Factura ↔ OC ↔ Recepción ────────────────────────────────
  //
  // Valida que la factura del proveedor coincida con lo pedido (OC) y lo
  // recibido (bodega). Resultado de lectura — no bloquea ni persiste nada.

  /**
   * Ejecuta el 3-way match para una factura individual.
   * El llamador pasa la OC si la tiene; si no, pasa null.
   */
  validarThreeWayMatch(
    factura: FacturaFinanzas,
    oc: OrdenCompra | null,
  ): ThreeWayMatchResult {
    return validarThreeWayMatch(factura, oc);
  }

  /**
   * Ejecuta el 3-way match para un lote de facturas.
   * Ideal para la vista de CxP que muestra un badge por fila.
   */
  validarThreeWayMatchBatch(
    facturas: FacturaFinanzas[],
    ocs: Map<string, OrdenCompra>,
  ): Map<string, ThreeWayMatchResult> {
    return validarThreeWayMatchBatch(facturas, ocs);
  }

  /** --- Gastos de proyecto (legacy) --- */

  async listGastos(projectId: string): Promise<Gasto[]> {
    return await this.repo.listGastos(projectId);
  }

  async addGasto(
    projectId: string,
    data: Omit<Gasto, "id" | "_ts">,
  ): Promise<string> {
    return await this.repo.addGasto(projectId, data);
  }

  async updateGasto(
    projectId: string,
    gastoId: string,
    data: Partial<Omit<Gasto, "id" | "_ts">>,
  ): Promise<void> {
    await this.repo.updateGasto(projectId, gastoId, data);
  }

  async deleteGasto(projectId: string, gastoId: string): Promise<void> {
    await this.repo.deleteGasto(projectId, gastoId);
  }

  /** --- Estados de Pago de proyecto --- */

  async listEstadosDePago(projectId: string): Promise<EstadoDePago[]> {
    return await this.repo.listEstadosDePago(projectId);
  }

  /**
   * @deprecated Ver `FinanzasRepository.addEstadoDePago`: usa `crearEdpAction`
   * (`src/app/actions/edpActions.ts`) para crear un EDP.
   */
  async addEstadoDePago(
    projectId: string,
    data: Omit<EstadoDePago, "id" | "_ts">,
  ): Promise<string> {
    return await this.repo.addEstadoDePago(projectId, data);
  }

  async updateEstadoDePago(
    projectId: string,
    edpId: string,
    data: Partial<Omit<EstadoDePago, "id" | "_ts">>,
  ): Promise<void> {
    await this.repo.updateEstadoDePago(projectId, edpId, data);
  }

  async deleteEstadoDePago(projectId: string, edpId: string): Promise<void> {
    await this.repo.deleteEstadoDePago(projectId, edpId);
  }

  /** --- Cuentas por cobrar (tiempo real / alta directa) --- */

  subscribeCuentasPorCobrar(
    orgId: string,
    callback: (docs: DocumentData[]) => void,
  ): () => void {
    return FinanzasRepository.subscribeCuentasPorCobrar(orgId, callback);
  }

  async addCuentaPorCobrar<T extends Record<string, unknown>>(
    data: T,
  ): Promise<void> {
    await FinanzasRepository.addCuentaPorCobrar<T>(data);
  }

  /** --- Trabajadores activos (proyección de nómina en Flujo de Caja) --- */

  async getTrabajadoresActivos(
    orgId: string,
  ): Promise<{ id: string; sueldoBase?: number; proyectoId?: string }[]> {
    return await FinanzasRepository.getTrabajadoresActivos(orgId);
  }

  /** --- Tesorería: cuentas bancarias y movimientos --- */

  async getCuentasBancarias(orgId: string): Promise<CuentaBancaria[]> {
    return await FinanzasRepository.getCuentasBancarias(orgId);
  }

  async crearCuentaBancaria(
    orgId: string,
    data: CuentaBancariaInput,
  ): Promise<CuentaBancaria> {
    return await FinanzasRepository.crearCuentaBancaria(orgId, data);
  }

  async getMovimientos(
    orgId: string,
    cuentaId: string,
  ): Promise<MovimientoBancario[]> {
    return await FinanzasRepository.getMovimientos(orgId, cuentaId);
  }

  async crearMovimiento(
    orgId: string,
    data: MovimientoBancarioInput,
  ): Promise<MovimientoBancario> {
    return await FinanzasRepository.crearMovimiento(orgId, data);
  }

  async conciliarMovimiento(
    movimientoId: string,
    refId: string,
    refTipo: "factura" | "cxc",
  ): Promise<void> {
    await FinanzasRepository.conciliarMovimiento(movimientoId, refId, refTipo);
  }
}

export const finanzasApplicationService = new FinanzasApplicationService();

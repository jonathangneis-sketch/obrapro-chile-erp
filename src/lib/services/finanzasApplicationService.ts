import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import type {
  FacturaFinanzas,
  FacturaInput,
  CuentaPorCobrar,
} from "@/lib/repositories/FinanzasRepository";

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
export type CuentaPorCobrarRef = Pick<
  CuentaPorCobrar,
  "id" | "estadoCobranza"
>;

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
    return FinanzasRepository.crearFactura(organizationId, data);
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
      patch.fechaPago = fechaPago ?? new Date().toISOString().split("T")[0];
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
          motivo:
            error instanceof Error ? error.message : "Error desconocido",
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
}

export const finanzasApplicationService = new FinanzasApplicationService();

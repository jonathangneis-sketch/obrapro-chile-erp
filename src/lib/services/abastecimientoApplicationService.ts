import {
  createOrdenCompra,
  updateOrdenCompra,
  getOrdenCompra,
} from "@/lib/repositories/abastecimientoRepository";
import {
  calcularItemOC,
  calcularTotalesOC,
  procesarAprobacionCascade,
  reversarCompromiso,
} from "@/lib/services/abastecimientoService";
import { evaluarDesviacionOC } from "@/lib/domain/abastecimiento/desviacionOC";
import { evaluarSegregacionAprobacionOC } from "@/lib/domain/abastecimiento/segregacionOC";
import { organizacionService } from "@/lib/services/organizacionService";
import { presupuestoMaestroService } from "@/lib/services/presupuestoMaestroService";
import { TRANSICIONES_OC } from "@/types/abastecimiento";
import type {
  OrdenCompra,
  OrdenCompraInput,
  EstadoOC,
  ItemOC,
  MonedaOC,
  TotalesOC,
} from "@/types/abastecimiento";

/**
 * Abastecimiento Application Service
 *
 * Responsabilidades:
 * - Orquestar el ciclo de vida de las Órdenes de Compra (creación, transiciones de estado)
 * - Encapsular las reglas de negocio: máquina de estados válida (TRANSICIONES_OC),
 *   recálculo de totales del lado del servidor y compromiso presupuestario idempotente
 *   al aprobar
 * - Ocultar el repositorio (`abastecimientoRepository`) y el servicio de cálculo puro
 *   (`abastecimientoService`) a la capa de UI, siguiendo el mismo patrón que
 *   `RRHHApplicationService`
 */
export class AbastecimientoApplicationService {
  /**
   * Transiciona el estado de una OC validando la máquina de estados definida en
   * `TRANSICIONES_OC`. Lanza un Error descriptivo si la transición no es legal.
   *
   * Regla de negocio crítica: al pasar a "APROBADA" por primera vez
   * (`oc.compromisoAplicado` ausente o `false`), compromete el monto en el
   * presupuesto vía `procesarAprobacionCascade` (Cost Ledger + rollup legacy
   * sobre `presupuesto_partidas`). Es idempotente: si la OC ya fue aprobada
   * antes (`compromisoAplicado === true`), no se vuelve a comprometer el monto,
   * aunque la transición de estado en sí se sigue aplicando.
   *
   * `procesarAprobacionCascade` ya deja `compromisoAplicado`/`montoComprometido`
   * escritos en el documento de la OC (batch propio); esta función persiste
   * además el cambio de `estado` y, si corresponde, `aprobadoPor`.
   *
   * Regla simétrica: al pasar a "ANULADA" una OC que ya tenía el compromiso
   * aplicado (`oc.compromisoAplicado === true`), se revierte vía
   * `reversarCompromiso` (reversa en el Cost Ledger + rollup legacy) antes de
   * marcar la OC como anulada, para que el presupuesto no quede mostrando
   * dinero comprometido que en realidad ya se liberó. `ANULADA` es un estado
   * terminal (`TRANSICIONES_OC.ANULADA === []`), así que no hay riesgo de que
   * esta reversa se vuelva a aplicar dos veces sobre la misma OC.
   *
   * Antes de anular se relee la OC desde Firestore (la que entrega la UI puede
   * venir de una lista desactualizada) y se rechaza si algún ítem ya tiene
   * recepciones: cada recepción liberó su parte del compromiso y la reversa
   * descuenta el compromiso completo, lo que dejaba la partida con
   * `costoComprometido` negativo (30-dic-2026).
   */
  async transicionarEstadoOC(
    ocEntrada: OrdenCompra,
    nuevoEstado: EstadoOC,
    aprobadorUid: string,
  ): Promise<void> {
    let oc = ocEntrada;
    if (nuevoEstado === "ANULADA") {
      const actual = await getOrdenCompra(ocEntrada.organizationId, ocEntrada.id);
      if (!actual) {
        throw new Error(
          "La orden de compra ya no existe; recarga la lista e intenta de nuevo.",
        );
      }
      oc = actual;
      const conRecepciones = (oc.items ?? []).some(
        (i) => (Number(i.cantidadRecibidaAcumulada) || 0) > 0,
      );
      if (conRecepciones) {
        throw new Error(
          `No se puede anular la ${oc.numero || "orden de compra"}: ya tiene material recepcionado. ` +
            "Anularla revertiría el compromiso completo y dejaría el presupuesto descuadrado; " +
            "completa la recepción o gestiona la diferencia con el proveedor.",
        );
      }
    }

    const transicionesPermitidas = TRANSICIONES_OC[oc.estado] ?? [];
    if (!transicionesPermitidas.includes(nuevoEstado)) {
      throw new Error(
        `Transición de estado inválida: "${oc.estado}" → "${nuevoEstado}". ` +
          `Transiciones permitidas desde "${oc.estado}": ${
            transicionesPermitidas.length > 0
              ? transicionesPermitidas.join(", ")
              : "ninguna (estado terminal)"
          }.`,
      );
    }

    const patch: Partial<OrdenCompra> = { estado: nuevoEstado };

    if (nuevoEstado === "APROBADA") {
      // Segregación de funciones: el creador no aprueba su propia OC si hay
      // otra persona que pueda hacerlo (ver evaluarSegregacionAprobacionOC).
      // Se valida ANTES de comprometer el presupuesto.
      if (oc.creadoPor && oc.creadoPor === aprobadorUid) {
        const org = await organizacionService.obtener(oc.organizationId);
        const segregacion = evaluarSegregacionAprobacionOC(
          oc.creadoPor,
          aprobadorUid,
          org?.members,
        );
        if (!segregacion.permitido) throw new Error(segregacion.motivo);
        patch.autoaprobada = segregacion.autoaprobada;
      }
      // Una OC en UF o USD no se compromete: el presupuesto está en CLP y aquí no hay tipo de
      // cambio. Sumar `item.total` en UF como si fueran pesos dejaba "$500" comprometidos para
      // una OC de UF 500 (y, al recibir, la recepción ya omitía la imputación no CLP).
      // El wizard de OC ya avisa de esto al usuario.
      if (!oc.compromisoAplicado && (oc.moneda ?? "CLP") === "CLP") {
        await procesarAprobacionCascade(
          oc.id,
          oc.numero,
          oc.proyectoId,
          oc.organizationId,
          { subtotal: oc.subtotal, iva: oc.iva, total: oc.total },
          oc.items,
          aprobadorUid,
        );
      }
      patch.aprobadoPor = aprobadorUid;
    }

    if (nuevoEstado === "ANULADA" && oc.compromisoAplicado) {
      await reversarCompromiso(
        oc.id,
        oc.numero,
        oc.proyectoId,
        oc.organizationId,
        aprobadorUid,
      );
      patch.compromisoAplicado = false;
      patch.montoComprometido = 0;
    }

    await updateOrdenCompra(oc.organizationId, oc.id, patch);
  }

  /**
   * Valida y crea una nueva Orden de Compra.
   *
   * - Exige al menos un ítem, con `cantidad > 0` y `precioUnitario >= 0` en cada uno;
   *   lanza un Error descriptivo apuntando al ítem que falla.
   * - Nunca confía en los totales que vengan del cliente: recalcula el `total` de
   *   cada ítem con `calcularItemOC` y luego los totales globales con
   *   `calcularTotalesOC` antes de guardar.
   * - El número correlativo (`OC-YYYY-NNNN`) lo genera el repositorio de forma
   *   atómica, en una transacción sobre `empresas/{orgId}/counters/oc`. Esa
   *   transacción no se reimplementa aquí (aunque `generarNumeroOC` esté disponible
   *   como formateador puro en `abastecimientoService.ts`) para no arriesgar un
   *   doble incremento del contador — los repositorios son los únicos que deben
   *   tocar Firestore directamente.
   * - `OrdenCompraInput` omite a propósito `subtotal`/`iva`/`total` (nunca se
   *   aceptan calculados por el cliente): se pasan como parámetro aparte a
   *   `createOrdenCompra`, que los escribe en la MISMA escritura que crea el
   *   documento (una sola operación atómica — antes eran dos escrituras
   *   separadas y un fallo entre ambas dejaba la OC sin totales; corregido
   *   2026-08-13).
   */
  async crearOCValidada(
    input: OrdenCompraInput,
    organizationId: string,
    creadoPorUid: string,
  ): Promise<OrdenCompra> {
    if (!input.items || input.items.length === 0) {
      throw new Error("La orden de compra debe tener al menos un ítem.");
    }

    input.items.forEach((item, i) => {
      if (item.cantidad <= 0) {
        throw new Error(
          `Ítem ${i + 1} ("${item.descripcion}"): la cantidad debe ser mayor a 0.`,
        );
      }
      if (item.precioUnitario < 0) {
        throw new Error(
          `Ítem ${i + 1} ("${item.descripcion}"): el precio unitario no puede ser negativo.`,
        );
      }
      if (!item.descripcion || !item.descripcion.trim()) {
        throw new Error(`Ítem ${i + 1}: falta la descripción.`);
      }
      if (item.descuento < 0 || item.descuento > 100) {
        throw new Error(
          `Ítem ${i + 1} ("${item.descripcion}"): el descuento debe estar entre 0 y 100%.`,
        );
      }
    });
    if (!input.proveedorId) {
      throw new Error("Selecciona un proveedor para la orden de compra.");
    }
    if (!input.proyectoId) {
      throw new Error(
        "Selecciona el proyecto de la orden de compra: sin proyecto no se puede imputar el costo.",
      );
    }

    const itemsRecalculados: ItemOC[] = input.items.map((item) => ({
      ...item,
      total: calcularItemOC(
        item.cantidad,
        item.precioUnitario,
        item.descuento,
        input.moneda,
      ),
    }));
    const totales = this.recalcularTotales(itemsRecalculados, input.moneda);

    // Escudo financiero: marca la OC si sobrepasa el presupuesto de alguna
    // partida referenciada. Es una advertencia para el aprobador, no un
    // bloqueo: si no se pueden leer las partidas, la OC se crea igual.
    let desviacion: { tieneDesviacion: boolean; mensajeDesviacion?: string } = {
      tieneDesviacion: false,
    };
    if (itemsRecalculados.some((i) => i.partidaId)) {
      try {
        const partidas = await presupuestoMaestroService.listPartidas(
          input.proyectoId,
        );
        const r = evaluarDesviacionOC(itemsRecalculados, partidas, input.moneda);
        desviacion = {
          tieneDesviacion: r.tieneDesviacion,
          mensajeDesviacion: r.mensajeDesviacion,
        };
      } catch (e) {
        console.warn("[abastecimiento] no se pudo evaluar la desviación de la OC", e);
      }
    }

    const ocId = await createOrdenCompra(
      organizationId,
      creadoPorUid,
      { ...input, ...desviacion, items: itemsRecalculados },
      totales,
    );

    const ocCreada = await getOrdenCompra(organizationId, ocId);
    if (!ocCreada) {
      throw new Error(
        `La orden de compra ${ocId} se creó pero no se pudo releer desde Firestore.`,
      );
    }
    return ocCreada;
  }

  /**
   * Recalcula subtotal/IVA/total a partir de los ítems. Wrapper puro sobre
   * `calcularTotalesOC` (sin side effects), para que la capa de UI no tenga
   * que importar directamente el servicio de cálculo.
   */
  recalcularTotales(items: ItemOC[], moneda: MonedaOC = "CLP"): TotalesOC {
    return calcularTotalesOC(items, moneda);
  }
}

export const abastecimientoApplicationService =
  new AbastecimientoApplicationService();

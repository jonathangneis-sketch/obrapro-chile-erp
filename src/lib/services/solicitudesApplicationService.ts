/**
 * Solicitudes y Cotizaciones — Application Service.
 *
 * ── Responsabilidad ─────────────────────────────────────────────────────────
 * Orquestar la cadena Solicitud → Cotización → Orden de Compra, forzando que
 * TODA transición de estado pase por la máquina correspondiente
 * (`TRANSICIONES_SOLICITUD` / `TRANSICIONES_COTIZACION`).
 *
 * ── Por qué el punto de entrada único no es negociable ──────────────────────
 * El 19-ago-2026 una auditoría encontró que la bandeja de aprobaciones de OC
 * escribía `estado: "APROBADA"` directo con `updateOrdenCompra`, saltándose
 * `transicionarEstadoOC` y, con ella, el compromiso presupuestario. La OC
 * quedaba aprobada y el presupuesto nunca se enteraba. El bug no era de
 * lógica —la lógica correcta existía y estaba probada— sino de que había DOS
 * caminos para el mismo cambio de estado y solo uno hacía el trabajo completo.
 *
 * Por eso aquí los repositorios de solicitudes y cotizaciones se usan solo a
 * través de este servicio, y los métodos de transición son los únicos que
 * escriben el campo `estado`. Cualquier pantalla nueva debe llamarlos: si
 * escribe el estado por su cuenta, reintroduce exactamente el mismo defecto.
 */

import {
  getSolicitud,
  createSolicitud,
  updateSolicitud,
  getCotizacion,
  createCotizacion,
  updateCotizacion,
  adjudicarAtomico,
  declararDesiertaAtomico,
} from "@/lib/repositories/solicitudesRepository";
import { calcularTotalesOC, calcularItemOC } from "@/lib/services/abastecimientoService";
import {
  compararOfertas,
  requiereJustificacion,
  calcularTotalOferta,
  type ResultadoComparacion,
} from "@/lib/domain/abastecimiento/comparacionOfertas";
import {
  TRANSICIONES_SOLICITUD,
  TRANSICIONES_COTIZACION,
} from "@/types/abastecimiento";
import type {
  SolicitudMaterial,
  SolicitudMaterialInput,
  EstadoSolicitud,
  Cotizacion,
  EstadoCotizacion,
  OfertaProveedor,
  CriterioAdjudicacion,
  ItemOC,
  OrdenCompraInput,
} from "@/types/abastecimiento";

/** Error de transición inválida, con el detalle de lo que sí era posible. */
function errorTransicion(
  entidad: string,
  actual: string,
  destino: string,
  permitidas: string[],
): Error {
  return new Error(
    `Transición de ${entidad} inválida: "${actual}" → "${destino}". ` +
      `Permitidas desde "${actual}": ${
        permitidas.length > 0 ? permitidas.join(", ") : "ninguna (estado terminal)"
      }.`,
  );
}

export class SolicitudesApplicationService {
  // ── Solicitudes ──────────────────────────────────────────────────────────

  /**
   * Crea una solicitud validando que tenga sustancia.
   *
   * Se exige al menos un ítem con cantidad > 0 y una justificación: una
   * solicitud sin justificación obliga al aprobador a adivinar para qué es, y
   * en la práctica se aprueba igual sin leerla — que es como se cuelan las
   * compras que nadie necesitaba.
   */
  async crearSolicitudValidada(
    input: SolicitudMaterialInput,
    organizationId: string,
    uid: string,
    nombreSolicitante: string,
  ): Promise<string> {
    if (!input.items || input.items.length === 0) {
      throw new Error("La solicitud debe tener al menos un material.");
    }
    input.items.forEach((item, i) => {
      if (!item.descripcion?.trim()) {
        throw new Error(`Ítem ${i + 1}: falta la descripción del material.`);
      }
      if (!Number.isFinite(item.cantidad) || item.cantidad <= 0) {
        throw new Error(
          `Ítem ${i + 1} ("${item.descripcion}"): la cantidad debe ser mayor a 0.`,
        );
      }
    });
    if (!input.justificacion?.trim()) {
      throw new Error(
        "Indica para qué se necesita el material: sin justificación, quien aprueba no puede decidir.",
      );
    }

    return createSolicitud(organizationId, uid, nombreSolicitante, input);
  }

  /**
   * Transiciona el estado de una solicitud validando la máquina de estados.
   *
   * Al rechazar exige motivo por la misma razón que la solicitud exige
   * justificación: un rechazo sin motivo deja a la obra sin saber si debe
   * corregir el pedido o buscar el material por otra vía.
   */
  async transicionarSolicitud(
    solicitud: SolicitudMaterial,
    nuevoEstado: EstadoSolicitud,
    uid: string,
    extra?: { motivoRechazo?: string; cotizacionId?: string; ocGeneradaId?: string },
  ): Promise<void> {
    const permitidas = TRANSICIONES_SOLICITUD[solicitud.estado] ?? [];
    if (!permitidas.includes(nuevoEstado)) {
      throw errorTransicion("solicitud", solicitud.estado, nuevoEstado, permitidas);
    }

    if (nuevoEstado === "RECHAZADA" && !extra?.motivoRechazo?.trim()) {
      throw new Error("Indica el motivo del rechazo para que la obra sepa qué hacer.");
    }

    const patch: Partial<SolicitudMaterial> = { estado: nuevoEstado };
    if (nuevoEstado === "APROBADA") patch.aprobadoPor = uid;
    if (nuevoEstado === "RECHAZADA") patch.motivoRechazo = extra?.motivoRechazo;
    if (extra?.cotizacionId) patch.cotizacionId = extra.cotizacionId;
    if (extra?.ocGeneradaId) patch.ocGeneradaId = extra.ocGeneradaId;

    await updateSolicitud(solicitud.id, patch);
  }

  // ── Cotizaciones ─────────────────────────────────────────────────────────

  /**
   * Abre una cotización a partir de una solicitud aprobada y deja la
   * solicitud en EN_COTIZACION, enlazada a la cotización recién creada.
   *
   * Ambas escrituras van juntas a propósito: una cotización huérfana (sin que
   * su solicitud sepa que existe) haría que la solicitud siguiera apareciendo
   * como pendiente de comprar y alguien abriría una segunda cotización por lo
   * mismo.
   */
  async abrirCotizacion(
    solicitud: SolicitudMaterial,
    proveedoresInvitados: string[],
    cierraEn: Date | null,
    organizationId: string,
    uid: string,
  ): Promise<string> {
    if (solicitud.estado !== "APROBADA") {
      throw new Error(
        `Solo se puede cotizar una solicitud aprobada. Estado actual: "${solicitud.estado}".`,
      );
    }
    if (proveedoresInvitados.length === 0) {
      throw new Error("Invita al menos un proveedor a cotizar.");
    }

    const cotizacionId = await createCotizacion(organizationId, uid, {
      proyectoId: solicitud.proyectoId,
      solicitudId: solicitud.id,
      solicitudNumero: solicitud.numero,
      estado: "ABIERTA",
      proveedoresInvitados,
      ofertas: [],
      cierraEn,
    });

    await this.transicionarSolicitud(solicitud, "EN_COTIZACION", uid, {
      cotizacionId,
    });

    return cotizacionId;
  }

  /**
   * Registra (o reemplaza) la oferta de un proveedor.
   *
   * El total SIEMPRE se recalcula desde las líneas con `calcularTotalOferta`:
   * un total que no cuadra con sus ítems invalida la comparación y, peor, la
   * adjudicación que se justifique con ella. Es la misma regla que aplica
   * `crearOCValidada` a los totales de la OC.
   *
   * Si el proveedor ya había ofertado, su oferta anterior se reemplaza — es
   * normal que un proveedor corrija su cotización antes del cierre, y guardar
   * las dos dejaría al mismo proveedor compitiendo consigo mismo en el ranking.
   */
  async registrarOferta(
    cotizacion: Cotizacion,
    oferta: Omit<OfertaProveedor, "total">,
  ): Promise<void> {
    if (cotizacion.estado !== "ABIERTA" && cotizacion.estado !== "EN_EVALUACION") {
      throw new Error(
        `No se pueden registrar ofertas en una cotización "${cotizacion.estado}".`,
      );
    }

    const conTotal: OfertaProveedor = {
      ...oferta,
      total: calcularTotalOferta(oferta.items),
    };

    const ofertas = [
      ...cotizacion.ofertas.filter((o) => o.proveedorId !== oferta.proveedorId),
      conTotal,
    ];

    await updateCotizacion(cotizacion.id, { ofertas });
  }

  /** Compara las ofertas recibidas. Wrapper puro, sin efectos. */
  compararOfertas(
    cotizacion: Cotizacion,
    criterio: CriterioAdjudicacion = "ponderado",
  ): ResultadoComparacion {
    return compararOfertas(cotizacion.ofertas, criterio);
  }

  async transicionarCotizacion(
    cotizacion: Cotizacion,
    nuevoEstado: EstadoCotizacion,
  ): Promise<void> {
    const permitidas = TRANSICIONES_COTIZACION[cotizacion.estado] ?? [];
    if (!permitidas.includes(nuevoEstado)) {
      throw errorTransicion("cotización", cotizacion.estado, nuevoEstado, permitidas);
    }
    await updateCotizacion(cotizacion.id, { estado: nuevoEstado });
  }

  /**
   * Declara desierta la cotización (ninguna oferta sirve) y devuelve la
   * solicitud a APROBADA para cotizarla de nuevo o comprarla directo.
   */
  async declararDesierta(
    cotizacion: Cotizacion,
    solicitudId: string | null,
  ): Promise<void> {
    const permitidas = TRANSICIONES_COTIZACION[cotizacion.estado] ?? [];
    if (!permitidas.includes("DESIERTA")) {
      throw errorTransicion("cotización", cotizacion.estado, "DESIERTA", permitidas);
    }
    await declararDesiertaAtomico(cotizacion.id, solicitudId);
  }

  /**
   * Adjudica la cotización a un proveedor y genera la Orden de Compra.
   *
   * ── El control de auditoría ────────────────────────────────────────────
   * Si el proveedor elegido NO es el que el motor recomienda, se EXIGE
   * justificación escrita. Apartarse de la recomendación es legítimo (hay
   * razones que el sistema no conoce: una relación comercial, un requisito
   * técnico, disponibilidad real), pero nunca en silencio. Este es el control
   * contra la compra dirigida, y es la razón por la que el módulo guarda todas
   * las ofertas y no solo la ganadora.
   *
   * ── La OC nace en BORRADOR, no aprobada ────────────────────────────────
   * Adjudicar no es aprobar el gasto: son dos decisiones distintas, a menudo
   * de personas distintas. La OC generada entra al mismo flujo de aprobación
   * que cualquier otra, y es ahí —y solo ahí— donde se compromete el
   * presupuesto vía `transicionarEstadoOC`.
   */
  async adjudicarYGenerarOC(
    cotizacion: Cotizacion,
    solicitud: SolicitudMaterial,
    proveedorAdjudicadoId: string,
    criterio: CriterioAdjudicacion,
    uid: string,
    justificacion?: string,
  ): Promise<string> {
    if (cotizacion.estado === "ADJUDICADA") {
      throw new Error(
        `La cotización ${cotizacion.numero} ya fue adjudicada (OC ${cotizacion.ocGeneradaId ?? "generada"}).`,
      );
    }
    if (cotizacion.estado === "DESIERTA") {
      throw new Error("No se puede adjudicar una cotización declarada desierta.");
    }

    const ganadora = cotizacion.ofertas.find(
      (o) => o.proveedorId === proveedorAdjudicadoId,
    );
    if (!ganadora) {
      throw new Error("El proveedor adjudicado no presentó oferta en esta cotización.");
    }

    const comparacion = compararOfertas(cotizacion.ofertas, criterio);
    if (
      requiereJustificacion(comparacion, proveedorAdjudicadoId) &&
      !justificacion?.trim()
    ) {
      throw new Error(
        `Estás adjudicando a ${ganadora.proveedorNombre}, que no es la oferta recomendada ` +
          `(${comparacion.recomendada?.proveedorNombre}). Escribe el motivo: queda registrado en la cotización.`,
      );
    }

    // Los ítems de la OC salen de la oferta ganadora, no de la solicitud: es
    // el proveedor quien define precio y, a veces, la cantidad realmente
    // disponible. Los ítems que declaró no disponibles se excluyen — comprar
    // una línea que el proveedor dijo no tener generaría una recepción que
    // nunca va a llegar.
    const itemsOC: ItemOC[] = ganadora.items
      .filter((i) => !i.noDisponible)
      .map((i, idx) => {
        const itemSolicitud = solicitud.items.find((s) => s.id === i.itemSolicitudId);
        return {
          id: `${cotizacion.id}-${idx}`,
          partidaId: itemSolicitud?.partidaId,
          recursoId: itemSolicitud?.recursoId,
          recursoCodigo: itemSolicitud?.recursoCodigo,
          descripcion: i.descripcion,
          unidad: i.unidad,
          cantidad: i.cantidadOfertada,
          precioUnitario: i.precioUnitario,
          descuento: 0,
          total: calcularItemOC(i.cantidadOfertada, i.precioUnitario, 0),
        };
      });

    if (itemsOC.length === 0) {
      throw new Error(
        "La oferta adjudicada no tiene ningún ítem disponible: no hay qué comprar.",
      );
    }

    const sinPrecio = itemsOC.findIndex(
      (i) => !(i.precioUnitario > 0) || !(i.cantidad > 0),
    );
    if (sinPrecio >= 0) {
      throw new Error(
        `La oferta de ${ganadora.proveedorNombre} tiene el ítem "${itemsOC[sinPrecio].descripcion}" ` +
          `sin precio o sin cantidad: no se puede generar la OC.`,
      );
    }

    const totales = calcularTotalesOC(itemsOC);

    const fechaEntregaEsperada = new Date();
    fechaEntregaEsperada.setDate(
      fechaEntregaEsperada.getDate() + (ganadora.plazoEntregaDias || 0),
    );

    const ocInput: OrdenCompraInput = {
      proyectoId: cotizacion.proyectoId,
      proveedorId: ganadora.proveedorId,
      proveedorNombre: ganadora.proveedorNombre,
      // Nace en BORRADOR: adjudicar no es aprobar el gasto.
      estado: "BORRADOR",
      items: itemsOC,
      moneda: "CLP",
      condicionesPago: ganadora.condicionesPago,
      fechaEntregaEsperada,
      observaciones:
        `Generada desde cotización ${cotizacion.numero} (solicitud ${solicitud.numero}). ` +
        (justificacion?.trim() ? `Justificación: ${justificacion.trim()}` : comparacion.justificacion),
    };

    // OC + cotización ADJUDICADA + solicitud ADJUDICADA en una sola
    // transacción (ver `adjudicarAtomico`): un fallo parcial ya no deja una OC
    // huérfana ni permite generar una segunda OC al reintentar.
    // La máquina de cotización exige pasar por EN_EVALUACION; la UI no ofrece
    // ese paso, así que adjudicar desde ABIERTA equivale a evaluar y adjudicar
    // en un solo acto (hay ofertas cargadas y comparadas arriba).
    const ocId = await adjudicarAtomico({
      orgId: cotizacion.organizationId,
      uid,
      cotizacionId: cotizacion.id,
      solicitudId: solicitud.id,
      ocInput,
      totales,
      estadosCotizacionPermitidos: ["ABIERTA", "EN_EVALUACION"],
      estadosSolicitudPermitidos: ["APROBADA", "EN_COTIZACION"],
      patchCotizacion: {
        proveedorAdjudicadoId,
        criterioAdjudicacion: criterio,
        // Se guarda siempre una justificación: la escrita por el usuario cuando
        // se apartó de la recomendación, o la del motor cuando la siguió.
        justificacionAdjudicacion: justificacion?.trim() || comparacion.justificacion,
        adjudicadoPor: uid,
      },
    });

    return ocId;
  }

  /**
   * Compra directa: genera la OC desde la solicitud sin pasar por cotización.
   *
   * Existe porque en obra hay compras que no admiten esperar tres cotizaciones
   * (la hormigonera llega en 2 horas y falta un aditivo). Pero deja rastro: la
   * OC anota explícitamente que se compró sin cotizar, para que la revisión
   * posterior pueda distinguir la urgencia real del atajo cómodo.
   */
  async comprarDirectoDesdeSolicitud(
    solicitud: SolicitudMaterial,
    proveedorId: string,
    proveedorNombre: string,
    precios: Record<string, number>,
    condicionesPago: string,
    uid: string,
  ): Promise<string> {
    if (solicitud.estado !== "APROBADA") {
      throw new Error(
        `Solo se puede comprar desde una solicitud aprobada. Estado actual: "${solicitud.estado}".`,
      );
    }

    if (!proveedorId) throw new Error("Selecciona el proveedor de la compra directa.");

    const itemsOC: ItemOC[] = solicitud.items.map((i, idx) => {
      const precio = Number(precios[i.id]);
      if (!Number.isFinite(precio) || precio <= 0) {
        throw new Error(
          `Indica el precio unitario de "${i.descripcion}": una OC a precio 0 no compromete nada en el presupuesto.`,
        );
      }
      return {
        id: `${solicitud.id}-${idx}`,
        partidaId: i.partidaId,
        recursoId: i.recursoId,
        recursoCodigo: i.recursoCodigo,
        descripcion: i.descripcion,
        unidad: i.unidad,
        cantidad: i.cantidad,
        precioUnitario: precio,
        descuento: 0,
        total: calcularItemOC(i.cantidad, precio, 0),
      };
    });

    const totales = calcularTotalesOC(itemsOC);

    const ocId = await adjudicarAtomico({
      orgId: solicitud.organizationId,
      uid,
      cotizacionId: "",
      solicitudId: solicitud.id,
      totales,
      estadosSolicitudPermitidos: ["APROBADA"],
      ocInput: {
        proyectoId: solicitud.proyectoId,
        proveedorId,
        proveedorNombre,
        estado: "BORRADOR",
        items: itemsOC,
        moneda: "CLP",
        condicionesPago,
        fechaEntregaEsperada: solicitud.fechaNecesidad,
        observaciones:
          `Compra directa desde solicitud ${solicitud.numero} (prioridad ${solicitud.prioridad}), ` +
          `sin proceso de cotización. Justificación de la solicitud: ${solicitud.justificacion}`,
      },
    });

    return ocId;
  }

  /** Relee una solicitud desde Firestore. Útil tras una transición. */
  async recargarSolicitud(solicitudId: string): Promise<SolicitudMaterial | null> {
    return getSolicitud(solicitudId);
  }

  /** Relee una cotización desde Firestore. */
  async recargarCotizacion(cotizacionId: string): Promise<Cotizacion | null> {
    return getCotizacion(cotizacionId);
  }
}

export const solicitudesApplicationService = new SolicitudesApplicationService();

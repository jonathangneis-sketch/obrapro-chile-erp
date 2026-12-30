/**
 * OBRAPRO CHILE — API pública para cotizaciones sin cuenta (proveedores externos).
 *
 * GET: Obtiene la vista mínima y sanitizada de la cotización asociada al token firmado.
 * POST: Registra la oferta formal del proveedor en la cotización, actualizando contadores de intentos.
 */

import { NextRequest, NextResponse } from "next/server";
import { tokenCotizacionRepository } from "@/lib/repositories/tokenCotizacionRepository";
import {
  obtenerCotizacionParaProveedor,
  obtenerSolicitudParaProveedor,
  registrarOfertaProveedor,
} from "@/lib/repositories/cotizacionPublicaAdminRepository";
import {
  validarTokenActivo,
  construirVistaPublicaCotizacion,
  type OfertaProveedorPublicaInput,
} from "@/lib/domain/abastecimiento/tokenCotizacion";
import type { OfertaProveedor, ItemOferta } from "@/types/abastecimiento";

/**
 * Los tokens los genera `generarTokenSeguro` (64 hex). Se exige un formato
 * razonable antes de usarlo como id de documento: un token con "/" haría
 * lanzar al SDK y el proveedor vería un 500 en vez de "enlace inválido".
 */
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{16,200}$/;

const ENLACE_INVALIDO = "Enlace de cotización no encontrado o inválido.";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { error: "Falta el token de cotización." },
        { status: 400 },
      );
    }
    if (!FORMATO_TOKEN.test(token)) {
      return NextResponse.json({ error: ENLACE_INVALIDO }, { status: 404 });
    }

    const tokenData = await tokenCotizacionRepository.obtenerToken(token);
    if (!tokenData) {
      return NextResponse.json(
        { error: "Enlace de cotización no encontrado o inválido." },
        { status: 404 },
      );
    }

    const validacion = validarTokenActivo(tokenData);
    if (!validacion.valido) {
      return NextResponse.json(
        { error: validacion.motivo },
        { status: 403 },
      );
    }

    const cotizacion = await obtenerCotizacionParaProveedor(tokenData.cotizacionId);
    // El token solo vale para una cotización de SU organización.
    if (!cotizacion || cotizacion.organizationId !== tokenData.organizationId) {
      return NextResponse.json(
        { error: "La cotización solicitada no existe o fue archivada." },
        { status: 404 },
      );
    }

    if (cotizacion.estado !== "ABIERTA" && cotizacion.estado !== "EN_EVALUACION") {
      return NextResponse.json(
        { error: `Esta cotización se encuentra ${cotizacion.estado.toLowerCase()} y ya no recibe nuevas ofertas.` },
        { status: 410 },
      );
    }

    const solicitudLeida = await obtenerSolicitudParaProveedor(cotizacion.solicitudId);
    const solicitud =
      solicitudLeida && solicitudLeida.organizationId === tokenData.organizationId
        ? solicitudLeida
        : null;
    const itemsSolicitud = solicitud?.items ?? [];

    const vista = construirVistaPublicaCotizacion(
      {
        titulo: `Cotización ${cotizacion.numero} (${cotizacion.solicitudNumero})`,
        descripcion: solicitud?.justificacion ?? "Cotización de insumos para obra",
        moneda: "CLP",
        fechaLimite: cotizacion.cierraEn
          ? cotizacion.cierraEn.toISOString().slice(0, 10)
          : undefined,
        items: itemsSolicitud.map((i) => ({
          id: i.id,
          descripcion: i.descripcion,
          unidad: i.unidad,
          cantidad: i.cantidad,
        })),
      },
      tokenData.proveedorNombre,
    );

    return NextResponse.json({
      ok: true,
      datos: vista,
      proveedor: {
        id: tokenData.proveedorId,
        nombre: tokenData.proveedorNombre,
      },
      expiraEn: tokenData.fechaExpiracion,
    });
  } catch (err) {
    console.error("[api/cotizaciones/responder GET]", err);
    return NextResponse.json(
      { error: "Error interno al consultar la cotización." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as OfertaProveedorPublicaInput;
    const { token, items, plazoEntregaDias, validezOfertaDias, formaPago, notas } = body;

    if (!token || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Datos incompletos para enviar la cotización." },
        { status: 400 },
      );
    }

    if (
      typeof token !== "string" ||
      token.length > 200 ||
      items.length > 500 ||
      (notas != null && (typeof notas !== "string" || notas.length > 2000)) ||
      (formaPago != null && (typeof formaPago !== "string" || formaPago.length > 200))
    ) {
      return NextResponse.json(
        { error: "Datos inválidos: revisa el largo de las notas, la forma de pago o la cantidad de ítems." },
        { status: 400 },
      );
    }
    for (const dias of [plazoEntregaDias, validezOfertaDias]) {
      if (dias != null && (!Number.isFinite(Number(dias)) || Number(dias) < 0 || Number(dias) > 3650)) {
        return NextResponse.json(
          { error: "Los plazos deben ser números de días válidos." },
          { status: 400 },
        );
      }
    }

    if (!FORMATO_TOKEN.test(token)) {
      return NextResponse.json({ error: ENLACE_INVALIDO }, { status: 404 });
    }

    const tokenData = await tokenCotizacionRepository.obtenerToken(token);
    if (!tokenData) {
      return NextResponse.json(
        { error: ENLACE_INVALIDO },
        { status: 404 },
      );
    }

    const validacion = validarTokenActivo(tokenData);
    if (!validacion.valido) {
      return NextResponse.json(
        { error: validacion.motivo },
        { status: 403 },
      );
    }

    // Registrar intento para protección contra abuso
    await tokenCotizacionRepository.registrarIntento(token);

    const cotizacion = await obtenerCotizacionParaProveedor(tokenData.cotizacionId);
    if (!cotizacion || cotizacion.organizationId !== tokenData.organizationId) {
      return NextResponse.json(
        { error: "La cotización ya no está disponible." },
        { status: 404 },
      );
    }

    if (cotizacion.estado !== "ABIERTA" && cotizacion.estado !== "EN_EVALUACION") {
      return NextResponse.json(
        { error: `Esta cotización ya está ${cotizacion.estado.toLowerCase()} y no admite ofertas.` },
        { status: 410 },
      );
    }

    const solicitud = await obtenerSolicitudParaProveedor(cotizacion.solicitudId);
    if (!solicitud || solicitud.organizationId !== tokenData.organizationId) {
      return NextResponse.json(
        { error: "La solicitud de materiales asociada ya no existe." },
        { status: 404 },
      );
    }

    // Validar ítems
    //
    // La oferta se arma recorriendo TODOS los ítems de la solicitud (30-dic-2026):
    // un ítem sin precio (0) o que el proveedor no envió queda como
    // `noDisponible`, igual que en la carga manual de ofertas. Antes se guardaba
    // la línea en $0 con `noDisponible: false` (o simplemente no aparecía), y
    // la comparación la trataba como oferta "completa": la oferta incompleta
    // era la más barata y ganaba. La cantidad ofertada se topa en la pedida.
    const itemsMap = new Map(solicitud.items.map((i) => [i.id, i]));
    const ofertadosPorItem = new Map<string, { precio: number; cantidad: number }>();

    for (const it of items) {
      if (it === null || typeof it !== "object") continue;
      const enSolicitud = itemsMap.get(it.itemSolicitudId);
      if (!enSolicitud) continue;
      if (ofertadosPorItem.has(it.itemSolicitudId)) continue; // duplicado: vale el primero

      const precio = Number(it.precioUnitario);
      if (!Number.isFinite(precio) || precio < 0) {
        return NextResponse.json(
          { error: `El precio unitario para "${enSolicitud.descripcion}" no es válido.` },
          { status: 400 },
        );
      }

      ofertadosPorItem.set(it.itemSolicitudId, {
        precio,
        cantidad: Number(it.cantidadDisponible ?? enSolicitud.cantidad),
      });
    }

    const ofertaItems: ItemOferta[] = solicitud.items.map((enSolicitud) => {
      const ofertado = ofertadosPorItem.get(enSolicitud.id);
      const pedida = Number(enSolicitud.cantidad);
      if (!ofertado || ofertado.precio <= 0) {
        return {
          itemSolicitudId: enSolicitud.id,
          descripcion: enSolicitud.descripcion,
          unidad: enSolicitud.unidad,
          cantidadOfertada: 0,
          precioUnitario: 0,
          noDisponible: true,
        };
      }
      let cant =
        Number.isFinite(ofertado.cantidad) && ofertado.cantidad > 0
          ? ofertado.cantidad
          : enSolicitud.cantidad;
      // No se puede ofertar más de lo pedido: inflaría el total de la oferta.
      if (Number.isFinite(pedida) && pedida > 0) cant = Math.min(cant, pedida);
      return {
        itemSolicitudId: enSolicitud.id,
        descripcion: enSolicitud.descripcion,
        unidad: enSolicitud.unidad,
        cantidadOfertada: cant,
        precioUnitario: ofertado.precio,
        noDisponible: false,
      };
    });

    if (!ofertaItems.some((i) => !i.noDisponible)) {
      return NextResponse.json(
        { error: "Debes cotizar al menos un ítem con precio unitario mayor a 0." },
        { status: 400 },
      );
    }

    const oferta: Omit<OfertaProveedor, "total"> = {
      proveedorId: tokenData.proveedorId,
      proveedorNombre: tokenData.proveedorNombre,
      recibidaEn: new Date(),
      validezDias: Number(validezOfertaDias ?? 15),
      plazoEntregaDias: Number(plazoEntregaDias ?? 7),
      condicionesPago: formaPago?.trim() || "30 días",
      observaciones: notas?.trim(),
      items: ofertaItems,
    };

    // Registro transaccional con Admin SDK: solo escribe la oferta de ESTE
    // proveedor (el del token) y revalida estado y organización dentro de la
    // transacción. El total lo recalcula el servidor desde las líneas.
    const resultado = await registrarOfertaProveedor(
      cotizacion.id,
      tokenData.organizationId,
      oferta,
    );
    if (resultado === "cerrada") {
      return NextResponse.json(
        { error: "Esta cotización ya no admite ofertas." },
        { status: 410 },
      );
    }
    if (resultado !== "ok") {
      return NextResponse.json(
        { error: "La cotización ya no está disponible." },
        { status: 404 },
      );
    }

    // Marcar token como respondido
    await tokenCotizacionRepository.marcarRespondida(token);

    return NextResponse.json({
      ok: true,
      mensaje: "Oferta registrada exitosamente. Muchas gracias por cotizar.",
    });
  } catch (err) {
    console.error("[api/cotizaciones/responder POST]", err);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar tu cotización. Inténtalo nuevamente." },
      { status: 500 },
    );
  }
}

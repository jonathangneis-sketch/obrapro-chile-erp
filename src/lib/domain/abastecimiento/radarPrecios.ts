/**
 * OBRAPRO CHILE — Dominio de Abastecimiento: Radar de Precios de Insumos
 *
 * Permite contrastar el precio teórico/base de un recurso del catálogo o APU
 * con los precios reales a los que la organización lo compró en sus últimas
 * órdenes de compra aprobadas o ejecutadas en cualquier obra.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import type { OrdenCompra, EstadoOC } from "@/types/abastecimiento";

export interface CompraHistorica {
  ocId: string;
  ocNumero: string;
  proyectoId: string;
  proveedorNombre: string;
  fecha: string;
  precioUnitario: number;
  unidad: string;
  cantidad: number;
}

export interface RadarPreciosInsumo {
  recursoId?: string;
  recursoCodigo?: string;
  descripcion: string;
  precioPromedioHistorico: number;
  precioMinHistorico: number;
  precioMaxHistorico: number;
  ultimasCompras: CompraHistorica[];
}

export interface CriterioBusquedaInsumo {
  recursoId?: string;
  recursoCodigo?: string;
  descripcion?: string;
}

const ESTADOS_VALIDOS_COMPRA: ReadonlySet<EstadoOC> = new Set<EstadoOC>([
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
  "RECEPCIONADA",
]);

function normalizarTexto(txt: string): string {
  return txt.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Extrae las últimas compras reales (hasta 3) de un insumo a partir de un listado de órdenes de compra.
 */
export function extraerRadarPreciosInsumo(
  criterio: CriterioBusquedaInsumo,
  ordenesCompra: OrdenCompra[],
  maxResultados = 3,
): RadarPreciosInsumo | null {
  const recursoIdBuscado = criterio.recursoId?.trim();
  const recursoCodigoBuscado = criterio.recursoCodigo?.trim().toLowerCase();
  const descripcionBuscada = criterio.descripcion ? normalizarTexto(criterio.descripcion) : "";

  if (!recursoIdBuscado && !recursoCodigoBuscado && !descripcionBuscada) {
    return null;
  }

  // Filtrar OCs aprobadas o ejecutadas
  const ocsValidas = ordenesCompra.filter((oc) => ESTADOS_VALIDOS_COMPRA.has(oc.estado));

  // Ordenar de más reciente a más antigua
  const ocsOrdenadas = [...ocsValidas].sort((a, b) => {
    const fechaA = a.creadoEn ? new Date(a.creadoEn).getTime() : 0;
    const fechaB = b.creadoEn ? new Date(b.creadoEn).getTime() : 0;
    return fechaB - fechaA;
  });

  const comprasEncontradas: CompraHistorica[] = [];

  for (const oc of ocsOrdenadas) {
    if (!Array.isArray(oc.items)) continue;

    for (const item of oc.items) {
      if (item.precioUnitario <= 0) continue;

      let coincide = false;

      if (recursoIdBuscado && item.recursoId && item.recursoId === recursoIdBuscado) {
        coincide = true;
      } else if (
        recursoCodigoBuscado &&
        item.recursoCodigo &&
        item.recursoCodigo.trim().toLowerCase() === recursoCodigoBuscado
      ) {
        coincide = true;
      } else if (descripcionBuscada && item.descripcion) {
        const itemDescNorm = normalizarTexto(item.descripcion);
        if (itemDescNorm === descripcionBuscada || itemDescNorm.includes(descripcionBuscada)) {
          coincide = true;
        }
      }

      if (coincide) {
        comprasEncontradas.push({
          ocId: oc.id,
          ocNumero: oc.numero || oc.id,
          proyectoId: oc.proyectoId,
          proveedorNombre: oc.proveedorNombre || "Proveedor",
          fecha: oc.creadoEn
            ? new Date(oc.creadoEn).toISOString().slice(0, 10)
            : fechaISOChile(),
          precioUnitario: item.precioUnitario,
          unidad: item.unidad,
          cantidad: item.cantidad,
        });

        if (comprasEncontradas.length >= maxResultados) {
          break;
        }
      }
    }

    if (comprasEncontradas.length >= maxResultados) {
      break;
    }
  }

  if (comprasEncontradas.length === 0) {
    return null;
  }

  const precios = comprasEncontradas.map((c) => c.precioUnitario);
  const suma = precios.reduce((acc, p) => acc + p, 0);
  const promedio = Math.round(suma / precios.length);
  const min = Math.min(...precios);
  const max = Math.max(...precios);

  return {
    recursoId: recursoIdBuscado,
    recursoCodigo: recursoCodigoBuscado,
    descripcion: criterio.descripcion || comprasEncontradas[0].unidad,
    precioPromedioHistorico: promedio,
    precioMinHistorico: min,
    precioMaxHistorico: max,
    ultimasCompras: comprasEncontradas,
  };
}

/**
 * OBRAPRO CHILE — Puente APU → Itemizado
 * ============================================================================
 * Cierra el eslabón APU → Itemizado de la cadena económica:
 *
 *   Cubicación → APU (precio real analizado) → Itemizado → Presupuesto Maestro
 *
 * El usuario analiza una partida en APU, obtiene el precio unitario real con
 * leyes sociales y materiales cotizados, y la envía directamente al Itemizado
 * sin re-ingresar datos. El Itemizado mantiene el precioUnitario editable
 * para ajustes finales antes de enviar al Presupuesto Maestro.
 */

import { APUEngine, type APUDetallado } from "@/lib/engines/apuEngine";
import { estadoHerramientaService } from "./estadoHerramientaService";
import type { ItemItemizado, ConfigCierre } from "./itemizadoService";
import { calcularSubtotal } from "@/lib/domain/financial/money";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";

interface EstadoItemizado {
  items: ItemItemizado[];
  cierre: ConfigCierre;
  lastSync: string | null;
}

const ESTADO_DEFAULT: EstadoItemizado = {
  items: [],
  cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
  lastSync: null,
};

export interface ResultadoEnvioItemizado {
  item: ItemItemizado;
  totalItems: number;
}

/**
 * Convierte un APU detallado en ítem del Itemizado y lo agrega al estado persistido.
 *
 * @param proyectoId  Proyecto activo.
 * @param apu         Partida APU (se recalcula con APUEngine antes de enviar).
 * @param leyesPct    Factor de leyes sociales decimal vigente en herramienta APU.
 */
export async function enviarAPUAItemizado(
  proyectoId: string,
  apu: APUDetallado,
  leyesPct: number,
): Promise<ResultadoEnvioItemizado> {
  if (!proyectoId)
    throw new Error("enviarAPUAItemizado: se requiere proyecto activo.");

  // Recalcular siempre con el motor — nunca confiar en costos cacheados de UI.
  const calculado = APUEngine.calcularAPUDetallado(apu, leyesPct);

  const precioUnitario = calculado.precioUnitario ?? 0;
  const cantidadTotal = calculado.cantidad ?? 1;

  // El capítulo debe quedar en el mismo formato canónico "{id}. {nombre}"
  // que usa toda la cadena Itemizado (select de capítulo, capMap de
  // enviarItemizadoAPresupuesto, subtotales por capítulo en la UI). Antes se
  // guardaba solo el id crudo (ej. "3") o el string "Otros", que nunca
  // coincidía con ninguna clave real — el ítem quedaba invisible en los
  // subtotales y, peor, se perdía silenciosamente al enviar al Presupuesto
  // Maestro (capMap.get(`${c.id}. ${c.nombre}`) nunca lo encontraba).
  const capId = calculado.codigo?.split(".")[0] ?? "";
  const capInfo =
    CAPITULOS_NCH1156.find((c) => c.id === capId) ??
    CAPITULOS_NCH1156.find((c) => c.id === "4") ??
    CAPITULOS_NCH1156[CAPITULOS_NCH1156.length - 1];

  const item: ItemItemizado = {
    id: crypto.randomUUID(),
    filaId: `apu_${apu.id ?? crypto.randomUUID()}`,
    capitulo: `${capInfo.id}. ${capInfo.nombre}`,
    descripcion: calculado.descripcion || "Partida desde APU",
    unidad: calculado.unidad ?? "gl",
    cantidadTotal,
    precioUnitario,
    totalNeto: calcularSubtotal(cantidadTotal, precioUnitario),
  };

  // Cargar estado actual del itemizado (o vacío).
  const { estado } = await estadoHerramientaService.cargar<EstadoItemizado>(
    proyectoId,
    "itemizado",
  );
  const itemizado: EstadoItemizado = estado?.data
    ? { ...ESTADO_DEFAULT, ...estado.data, items: estado.data.items ?? [] }
    : ESTADO_DEFAULT;

  const items = [...itemizado.items, item];

  await estadoHerramientaService.guardar<EstadoItemizado>(
    proyectoId,
    "itemizado",
    { ...itemizado, items },
    `Partida "${item.descripcion}" enviada desde APU al Itemizado`,
  );

  return { item, totalItems: items.length };
}

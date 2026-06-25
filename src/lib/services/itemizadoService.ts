/**
 * OBRAPRO CHILE — Casos de uso del Itemizado de Obras
 *
 * Lógica de negocio extraída de la página de itemizado:
 *  - Construcción de ítems desde cubicaciones (NCh 353 → NCh 1156).
 *  - Envío del itemizado al Presupuesto Maestro (con auditoría).
 *
 * Persistencia vía estadoHerramientaService (Firestore verdad · caché local).
 */

import {
  CubicacionEngine,
  type ParametrosCubicacion,
  type TipoElement,
} from "@/lib/engines/cubicacion";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";
import { estadoHerramientaService } from "./estadoHerramientaService";

// ── Contratos ────────────────────────────────────────────────────────────────

export interface FilaCubicacion {
  id: string;
  params: ParametrosCubicacion & { tipo: TipoElement };
  capitulo: string;
  descripcionCustom?: string;
}

export interface ItemItemizado {
  id: string;
  filaId: string;          // referencia a FilaCubicacion.id
  capitulo: string;
  descripcion: string;
  unidad: string;
  cantidadTotal: number;   // con merma aplicada (NCh 353)
  precioUnitario: number;  // editable por usuario
  totalNeto: number;       // calculado
}

export interface ConfigCierre {
  gastosGeneralesPct: number;
  utilidadPct: number;
  imprevistosPct: number;
}

// ── Precios referenciales ONDAC 2024 por tipo de elemento ───────────────────
// Fuente: CChC Manual Costos Q3-2024 / ONDAC Tabla Ref. Edificación 2024
// ⚠ Actualizar semestralmente con publicación INCOP/MINVU.
// ⚠ DESFASE VIGENCIA (jun 2026): estos precios tienen ~18 meses. Son SOLO un
//   punto de partida editable — el flujo correcto para precios reales es
//   analizar la partida en la herramienta APU y enviarla al Presupuesto
//   Maestro vía presupuestoMaestroBridge (cadena Cubicación → APU → Presupuesto).
export const PRECIO_REF_2024: Record<TipoElement, number> = {
  losa_hormigon:                185_000,  // H25 losa, m³
  viga_hormigon:                210_000,  // H25 viga, m³
  pilar_hormigon:               230_000,  // H25 pilar, m³
  fundacion_corrida:            220_000,  // H25 fundación, m³
  zapata:                       200_000,  // H25 zapata, m³
  albanileria_ladrillo:          45_000,  // Ladrillo 12cm, m²
  albanileria_bloque:            38_000,  // Bloque hormigón 20cm, m²
  revestimiento_ceramico:        35_000,  // Cerámico interior, m²
  revestimiento_pintura:          8_500,  // Pintura látex 2 manos, m²
  movimiento_tierra_excavacion:  14_000,  // Excavación manual, m³
  movimiento_tierra_relleno:     22_000,  // Relleno comp. máquina, m³
  techumbre_inclinada:           85_000,  // Cubierta metaldeck, m²
  moldaje:                       18_000,  // Moldaje madera pino, m²
};

// ── Casos de uso ─────────────────────────────────────────────────────────────

/** Re-calcula cubicaciones (CubicacionEngine) y genera ítems con precio ref. */
export function construirItemsDesdeCubicaciones(
  filas: FilaCubicacion[]
): ItemItemizado[] {
  return filas.map(f => {
    const res = CubicacionEngine.calcular(f.params);
    const precio = PRECIO_REF_2024[f.params.tipo] ?? 0;
    return {
      id: `it_${f.id}`,
      filaId: f.id,
      capitulo: f.capitulo,
      descripcion: f.descripcionCustom || res.descripcion,
      unidad: res.unidad,
      cantidadTotal: res.cantidadTotal,
      precioUnitario: precio,
      totalNeto: res.cantidadTotal * precio,
    };
  });
}

/** Lee las cubicaciones del proyecto (Firestore → caché) y construye ítems. */
export async function cargarItemsDesdeCubicaciones(
  proyectoId: string
): Promise<ItemItemizado[] | null> {
  const { estado } = await estadoHerramientaService.cargar<{
    filas?: FilaCubicacion[];
  }>(proyectoId, "cubicaciones");
  const filas = estado?.data?.filas;
  if (!Array.isArray(filas) || filas.length === 0) return null;
  return construirItemsDesdeCubicaciones(filas);
}

/**
 * Envía el itemizado al Presupuesto Maestro: agrupa por capítulo NCh 1156
 * y persiste el estado de la herramienta "presupuesto" con auditoría.
 */
export async function enviarItemizadoAPresupuesto(
  proyectoId: string,
  items: ItemItemizado[],
  cierre: ConfigCierre,
  encabezado: { nombreProyecto: string; mandante: string; contratista?: string }
): Promise<void> {
  const capMap = new Map<string, ItemItemizado[]>();
  for (const it of items) {
    const c = capMap.get(it.capitulo);
    if (c) c.push(it);
    else capMap.set(it.capitulo, [it]);
  }

  const capitulos = CAPITULOS_NCH1156.map(c => ({
    id: c.id,
    nombre: c.nombre,
    partidas: (capMap.get(`${c.id}. ${c.nombre}`) ?? []).map(it => ({
      id: it.id,
      codigo: `${c.id}.${it.filaId.replace("item_", "").padStart(3, "0")}`,
      descripcion: it.descripcion,
      unidad: it.unidad,
      cantidad: it.cantidadTotal,
      precioUnitario: it.precioUnitario,
      totalNeto: it.totalNeto,
    })),
  }));

  await estadoHerramientaService.guardar(
    proyectoId,
    "presupuesto",
    {
      capitulos,
      cierre,
      nombreProyecto: encabezado.nombreProyecto,
      mandante: encabezado.mandante,
      contratista: encabezado.contratista ?? "Contratista",
    },
    "Envío de itemizado al Presupuesto Maestro"
  );
}

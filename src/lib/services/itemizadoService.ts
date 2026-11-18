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
import { calcularSubtotal } from "@/lib/domain/financial/money";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";
import { estadoHerramientaService } from "./estadoHerramientaService";
import { presupuestoMaestroService } from "./presupuestoMaestroService";

// ── Contratos ────────────────────────────────────────────────────────────────

export interface FilaCubicacion {
  id: string;
  params: ParametrosCubicacion & { tipo: TipoElement };
  capitulo: string;
  descripcionCustom?: string;
}

export interface ItemItemizado {
  id: string;
  filaId: string; // referencia a FilaCubicacion.id
  capitulo: string;
  descripcion: string;
  unidad: string;
  cantidadTotal: number; // con merma aplicada (NCh 353)
  precioUnitario: number; // editable por usuario
  totalNeto: number; // calculado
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
  losa_hormigon: 185_000,
  viga_hormigon: 210_000,
  pilar_hormigon: 230_000,
  fundacion_corrida: 220_000,
  zapata: 200_000,
  albanileria_ladrillo: 45_000,
  albanileria_bloque: 38_000,
  revestimiento_ceramico: 35_000,
  revestimiento_pintura: 8_500,
  movimiento_tierra_excavacion: 14_000,
  movimiento_tierra_relleno: 22_000,
  techumbre_inclinada: 85_000,
  moldaje: 18_000,
  radier: 42_000,
  muro_contencion: 240_000,
  escalera_hormigon: 260_000,
  excavacion_zanja: 16_000,
  pavimento_capa: 28_000,
  movimiento_tierra_perfiles: 3_500,
  acero_estructural_perfil: 2_800,
};

// ── Casos de uso ─────────────────────────────────────────────────────────────

/** Re-calcula cubicaciones (CubicacionEngine) y genera ítems con precio ref. */
export function construirItemsDesdeCubicaciones(
  filas: FilaCubicacion[],
): ItemItemizado[] {
  return filas.map((f) => {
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
      totalNeto: calcularSubtotal(res.cantidadTotal, precio),
    };
  });
}

/**
 * Fila de la planilla MANUAL de cubicación
 * (`ingenieria/cubicacion` → useEstadoHerramienta, campo `items`).
 * Convive con el modelo geométrico `FilaCubicacion` (campo `filas`) bajo la
 * MISMA herramienta "cubicaciones" — dos contratos históricos distintos.
 */
interface ItemCubicacionManual {
  id: string;
  partida?: string;
  descripcion?: string;
  unidad?: string;
  cantidad?: number;
  precioUnit?: number;
  categoria?: string;
}

/** Convierte filas manuales en ítems de itemizado, respetando el precio del usuario. */
function construirItemsDesdeManual(
  items: ItemCubicacionManual[],
): ItemItemizado[] {
  return items.map((it) => {
    const cantidad = Number(it.cantidad) || 0;
    const precio = Number(it.precioUnit) || 0;
    return {
      id: `it_${it.id}`,
      filaId: it.id,
      capitulo: it.categoria || "Otros",
      descripcion: it.descripcion || it.partida || "Partida sin descripción",
      unidad: it.unidad || "un",
      cantidadTotal: cantidad,
      precioUnitario: precio,
      totalNeto: calcularSubtotal(cantidad, precio),
    };
  });
}

/**
 * Lee las cubicaciones del proyecto (Firestore → caché) y construye ítems.
 *
 * ⚠ FIX (21-jul-2026, recorrido en vivo del wedge): bajo la herramienta
 * "cubicaciones" conviven DOS formatos históricos — `filas` (modelo
 * geométrico con CubicacionEngine) e `items` (planilla manual de
 * ingenieria/cubicacion, que es justamente adonde esta página enlaza al
 * usuario). Solo se leía `filas`, por lo que la cadena manual
 * Cubicación → Itemizado quedaba SIEMPRE en "sin datos". Ahora se aceptan
 * ambos: el geométrico recalcula con motor y precio referencial; el manual
 * respeta cantidad y precio ingresados por el usuario.
 */
export async function cargarItemsDesdeCubicaciones(
  proyectoId: string,
): Promise<ItemItemizado[] | null> {
  const { estado } = await estadoHerramientaService.cargar<{
    filas?: FilaCubicacion[];
    items?: ItemCubicacionManual[];
  }>(proyectoId, "cubicaciones");
  const filas = estado?.data?.filas;
  if (Array.isArray(filas) && filas.length > 0) {
    return construirItemsDesdeCubicaciones(filas);
  }
  const manuales = estado?.data?.items;
  if (Array.isArray(manuales) && manuales.length > 0) {
    return construirItemsDesdeManual(manuales);
  }
  return null;
}

/**
 * Envía el itemizado al Presupuesto Maestro: agrupa por capítulo NCh 1156
 * y persiste el estado de la herramienta "presupuesto" con auditoría.
 */
export async function enviarItemizadoAPresupuesto(
  proyectoId: string,
  items: ItemItemizado[],
  cierre: ConfigCierre,
  encabezado: {
    nombreProyecto: string;
    mandante: string;
    contratista?: string;
  },
): Promise<{ partidasEscritas: number }> {
  const capMap = new Map<string, ItemItemizado[]>();
  for (const it of items) {
    const c = capMap.get(it.capitulo);
    if (c) c.push(it);
    else capMap.set(it.capitulo, [it]);
  }

  // Código correlativo por capítulo (ej. "1.001", "1.002"). Antes se
  // intentaba derivar el correlativo de it.filaId quitando el prefijo
  // "item_", pero el id real generado en la página de cubicación tiene
  // formato "i<timestamp>-<n>" (ver ingenieria/cubicacion/page.tsx, uid()),
  // por lo que el replace() nunca coincidía y el código resultante era el
  // id completo sin sentido (ej. "1.i1737123456789-3"). Se usa ahora un
  // índice correlativo real dentro del capítulo.
  const mapPartidas = (arr: ItemItemizado[], capId: string) =>
    arr.map((it, idx) => ({
      id: it.id,
      codigo: `${capId}.${String(idx + 1).padStart(3, "0")}`,
      descripcion: it.descripcion,
      unidad: it.unidad,
      cantidad: it.cantidadTotal,
      precioUnitario: it.precioUnitario,
      totalNeto: it.totalNeto,
    }));

  // ⚠ FIX (21-jul-2026, recorrido en vivo): antes SOLO se buscaban las claves
  // canónicas "N. Nombre" de CAPITULOS_NCH1156. Los ítems provenientes de la
  // planilla manual traen como capítulo su categoría ("Obras de Hormigón",
  // "Terminaciones", …) — ninguna calzaba, TODAS las partidas se descartaban
  // en silencio y el botón igual mostraba "✓ Enviado" (éxito falso).
  // REGLA: ningún ítem del usuario se descarta jamás — todo capítulo no
  // reconocido se agrega como capítulo adicional después de los NCh 1156.
  const clavesUsadas = new Set<string>();
  const capitulos = CAPITULOS_NCH1156.map((c) => {
    const clave = `${c.id}. ${c.nombre}`;
    const arr = capMap.get(clave) ?? [];
    if (arr.length > 0) clavesUsadas.add(clave);
    return { id: c.id, nombre: c.nombre, partidas: mapPartidas(arr, c.id) };
  });
  let extraId = CAPITULOS_NCH1156.length;
  for (const [clave, arr] of capMap) {
    if (clavesUsadas.has(clave) || arr.length === 0) continue;
    const id = String(extraId++);
    capitulos.push({ id, nombre: clave, partidas: mapPartidas(arr, id) });
  }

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
    "Envío de itemizado al Presupuesto Maestro",
  );

  // ── Persistencia en la colección REAL del Presupuesto Maestro ──────────
  // El paso anterior solo deja el envío en el blob "presupuesto" de
  // estadoHerramientaService, que nada más en la app consulta. La página
  // "Presupuesto General" (PanelPresupuestoMaestro.tsx) — y con ella Gantt,
  // BIM 5D, Bodega, RRHH y el motor legal de Estados de Pago (retención +
  // bloqueo F30-1) — leen todos de proyectos/{id}/presupuesto_partidas vía
  // presupuestoMaestroService. Sin este paso las partidas del itemizado
  // jamás llegaban al Presupuesto Maestro real ni eran facturables.
  // ⚠ CORREGIDO 2026-09-16 — este reenvío se ejecuta cada vez que alguien
  // resincroniza el itemizado con el Presupuesto Maestro, usando IDs
  // deterministas (`it_${filaId}`) que SÍ pueden coincidir con una partida
  // que ya existe y ya tiene avance físico registrado. Antes se mandaba
  // `avancePct: 0` sin condición en cada reenvío, borrando ese avance con
  // `merge: true` (que sí sobrescribe un valor explícito, aunque sea 0). Se
  // consulta primero qué partidas ya existen para no volver a inicializarlas.
  const partidasExistentes = new Set(
    (await presupuestoMaestroService.listPartidas(proyectoId)).map((p) => p.id),
  );

  let partidasEscritas = 0;
  for (const c of capitulos) {
    for (const p of c.partidas) {
      const esNueva = !partidasExistentes.has(p.id);
      await presupuestoMaestroService.savePartida(proyectoId, {
        id: p.id,
        codigo: p.codigo,
        descripcion: p.descripcion,
        unidad: p.unidad,
        cantidad: p.cantidad,
        precioUnitario: p.precioUnitario,
        subtotal: p.totalNeto,
        itemId: "",
        // Solo se inicializa en 0 la PRIMERA vez — en un reenvío posterior
        // se omite el campo para no pisar el avance físico ya registrado.
        ...(esNueva ? { avancePct: 0 } : {}),
      });
      partidasEscritas++;
    }
  }
  // El llamador DEBE verificar este conteo: un envío que escribió 0
  // partidas no es un éxito y no debe mostrarse como tal.
  return { partidasEscritas };
}

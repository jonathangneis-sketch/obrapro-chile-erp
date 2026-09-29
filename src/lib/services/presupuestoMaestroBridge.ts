/**
 * OBRAPRO CHILE — Puente APU → Presupuesto Maestro
 * ============================================================================
 * Cierra el eslabón roto de la cadena económica:
 *
 *   Cubicación → APU (precio real del usuario) → Presupuesto Maestro
 *
 * Antes el presupuesto solo recibía partidas del Itemizado con precios
 * referenciales; los APUs analizados por el usuario no llegaban a ninguna
 * parte. Este caso de uso inserta (merge-append) una partida calculada por
 * APUEngine en el capítulo NCh 1156 correspondiente del estado "presupuesto",
 * con versionado y auditoría vía estadoHerramientaService.
 *
 * Coherencia constructiva: la partida llega con cantidad, unidad y precio
 * unitario YA calculados por el motor APU (leyes sociales incluidas en MO).
 */

import {
  APUEngine,
  type APUDetallado,
  type PartidaAPU,
} from "@/lib/engines/apuEngine";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";
import { estadoHerramientaService } from "./estadoHerramientaService";
import { presupuestoMaestroService } from "./presupuestoMaestroService";
import type { BOMItem } from "@/lib/engines/electric";

// Forma del estado de la herramienta "presupuesto" (la define su página).
interface CapituloPresupuesto {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

interface EstadoPresupuesto {
  capitulos: CapituloPresupuesto[];
  cierre: {
    gastosGeneralesPct: number;
    utilidadPct: number;
    imprevistosPct: number;
  };
  mandante: string;
  contratista: string;
  nombreProyecto?: string;
}

const ESTADO_PRESUPUESTO_BASE: EstadoPresupuesto = {
  capitulos: CAPITULOS_NCH1156.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    partidas: [],
  })),
  cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
  mandante: "Mandante",
  contratista: "Contratista",
};

export interface ResultadoEnvio {
  capituloId: string;
  codigoAsignado: string;
  partida: PartidaAPU;
}

/**
 * Convierte un APU detallado en partida y la agrega al Presupuesto Maestro.
 *
 * @param proyectoId  Proyecto activo.
 * @param apu         Partida APU (se recalcula SIEMPRE con APUEngine antes de enviar).
 * @param leyesPct    Factor de leyes sociales decimal vigente en la herramienta APU.
 * @returns           Capítulo destino, código asignado y partida enviada.
 */
export async function enviarAPUAPresupuesto(
  proyectoId: string,
  apu: APUDetallado,
  leyesPct: number,
): Promise<ResultadoEnvio> {
  if (!proyectoId) {
    throw new Error("enviarAPUAPresupuesto: se requiere un proyecto activo.");
  }

  // 1. Recalcular con el motor — nunca confiar en costos cacheados de UI.
  const calculado = APUEngine.calcularAPUDetallado(apu, leyesPct);

  // 2. Cargar estado actual del presupuesto (o base NCh 1156 vacía).
  const { estado } = await estadoHerramientaService.cargar<EstadoPresupuesto>(
    proyectoId,
    "presupuesto",
  );
  const presupuesto: EstadoPresupuesto = estado?.data
    ? {
        ...ESTADO_PRESUPUESTO_BASE,
        ...estado.data,
        capitulos: estado.data.capitulos?.length
          ? estado.data.capitulos
          : ESTADO_PRESUPUESTO_BASE.capitulos,
      }
    : ESTADO_PRESUPUESTO_BASE;

  // 3. Resolver capítulo destino desde el código del APU ("3.2" → capítulo "3").
  const capituloId = calculado.codigo?.split(".")[0] ?? "";
  const capitulo =
    presupuesto.capitulos.find((c) => c.id === capituloId) ??
    // Fallback NCh 1156: Obras Complementarias / Otros.
    presupuesto.capitulos.find((c) => c.id === "4") ??
    presupuesto.capitulos[presupuesto.capitulos.length - 1];

  // 4. Código único dentro del capítulo (no pisar partidas existentes).
  const codigoAsignado = APUEngine.getSiguienteCodigo(
    capitulo.id,
    capitulo.partidas,
  );

  const partida: PartidaAPU = {
    id: crypto.randomUUID(),
    codigo: codigoAsignado,
    descripcion: calculado.descripcion || "Partida desde APU",
    unidad: calculado.unidad,
    cantidad: calculado.cantidad,
    precioUnitario: calculado.precioUnitario ?? 0,
    totalNeto: calculado.totalNeto ?? 0,
  };

  // 5. Merge-append inmutable + persistencia con auditoría.
  const capitulos = presupuesto.capitulos.map((c) =>
    c.id === capitulo.id ? { ...c, partidas: [...c.partidas, partida] } : c,
  );

  await estadoHerramientaService.guardar<EstadoPresupuesto>(
    proyectoId,
    "presupuesto",
    { ...presupuesto, capitulos },
    `Partida "${partida.descripcion}" enviada desde herramienta APU (${codigoAsignado})`,
  );

  // ── Persistencia en la colección REAL del Presupuesto Maestro ──────────
  // El bloque anterior solo actualiza el blob "presupuesto" de
  // estadoHerramientaService, que NADA más en la app lee. La página
  // "Presupuesto General" (PanelPresupuestoMaestro.tsx) — y con ella el
  // Gantt (programacionService.ts), BIM 5D, Bodega, RRHH y el motor legal
  // de Estados de Pago (edpService.ts, con retención y bloqueo F30-1) —
  // leen todos de proyectos/{id}/presupuesto_partidas vía
  // presupuestoMaestroService. Sin este paso la partida enviada desde APU
  // jamás aparecía en el Presupuesto Maestro real ni era facturable.
  await presupuestoMaestroService.savePartida(proyectoId, {
    id: partida.id,
    codigo: partida.codigo,
    descripcion: partida.descripcion,
    unidad: partida.unidad,
    cantidad: partida.cantidad,
    precioUnitario: partida.precioUnitario,
    subtotal: partida.totalNeto ?? partida.cantidad * partida.precioUnitario,
    itemId: apu.id ?? "",
    avancePct: 0,
  });

  return { capituloId: capitulo.id, codigoAsignado, partida };
}

/**
 * Importa la Cubicación (BOM) generada por el Motor Eléctrico SEC 
 * y la convierte en partidas (ítems) en el Presupuesto Maestro.
 * Agrupa todos los ítems bajo el capítulo "7" (Instalaciones) de la NCh 1156.
 */
export async function importarBOMElectricoAPresupuesto(
  proyectoId: string,
  bomItems: BOMItem[]
): Promise<void> {
  if (!proyectoId) throw new Error("Proyecto requerido");
  
  if (bomItems.length === 0) return;

  // Obtenemos partidas actuales para saber el último código del capítulo 7
  const partidasActuales = await presupuestoMaestroService.listPartidas(proyectoId);
  
  // Buscar partidas que empiecen con "7."
  const partidasInstalaciones = partidasActuales.filter(p => p.codigo.startsWith("7."));
  
  // Extraer el último índice
  let nextIndex = 1;
  for (const p of partidasInstalaciones) {
    const partes = p.codigo.split(".");
    if (partes.length >= 2) {
      const idx = parseInt(partes[1], 10);
      if (!isNaN(idx) && idx >= nextIndex) {
        nextIndex = idx + 1;
      }
    }
  }

  // Ahora procesamos cada BOM Item y lo guardamos
  for (const item of bomItems) {
    const id = crypto.randomUUID();
    const codigo = `7.${nextIndex}`;
    
    // Precio unitario referencial (0) ya que la ingeniería solo saca cantidades. 
    // Luego el ingeniero de estudio le pone el precio real en la vista de presupuesto.
    await presupuestoMaestroService.savePartida(proyectoId, {
      id,
      codigo,
      descripcion: item.description,
      unidad: item.unit,
      cantidad: Number(item.quantity.toFixed(2)),
      precioUnitario: 0, 
      subtotal: 0,
      itemId: item.id, // Referencia para saber de qué ítem eléctrico provino
      avancePct: 0,
    });
    
    nextIndex++;
  }
}

/**
 * Servicio de Earned Value Management (EVM) para el dashboard de Ejecución.
 *
 * ⚠ Auditoría "OBRAPRO Enterprise OS" (2026-09-30): el dashboard de
 * /proyectos/[id]/ejecucion mostraba KPIs (avance, SPI, CPI), la Curva S y el
 * desglose de Macro Partidas con datos 100% hardcodeados (`curveData` y
 * `partidasData` como arrays fijos en el componente). Este servicio calcula
 * los mismos indicadores a partir de datos reales:
 *
 *  - Curva "planeado": ya existe — el motor CPM (motor-gantt.ts) la calcula
 *    y la persiste en proyectos/{id}/herramientas/programacion cada vez que
 *    se edita la Carta Gantt (ver useGanttSimulator). Este servicio solo la
 *    lee, no la recalcula.
 *  - Curva "real" y KPIs (EV/AC/SPI/CPI): se derivan de
 *    proyectos/{id}/presupuesto_partidas, que es el hogar canónico del avance
 *    físico (avancePct) y el costo incurrido (costoIncurridoTotal), ambos ya
 *    alimentados por Parte Diario y Abastecimiento respectivamente.
 *
 * Si el proyecto no tiene programación cargada o no tiene partidas con
 * presupuesto, el servicio lo señala explícitamente (`sinDatos`) en vez de
 * simular un número — un 0% real es preferible a un mock que parece dato.
 */

import { presupuestoMaestroService } from "./presupuestoMaestroService";
import { estadoHerramientaService } from "./estadoHerramientaService";
import type { PuntoCurvaS } from "@/lib/engines/motor-gantt";

export interface EVMKpis {
  /** true si no hay presupuesto_partidas cargado — todos los KPIs son 0 por falta de dato, no por avance real 0 */
  sinPresupuesto: boolean;
  /** true si no hay Carta Gantt cargada — no hay curva "planeado" con la que comparar */
  sinProgramacion: boolean;

  /** Avance físico ponderado por presupuesto (EV/BAC * 100) */
  avanceReal: number;
  /** Avance planificado a la fecha, leído de la curva S del motor CPM */
  avancePlaneado: number;
  /** Presupuesto total contratado (BAC — Budget At Completion) */
  presupuestoTotal: number;
  /** Valor ganado (EV — Earned Value) = Σ(subtotal_i × avancePct_i) */
  valorGanado: number;
  /** Costo real incurrido a la fecha (AC — Actual Cost) */
  costoReal: number;

  /** Schedule Performance Index = avanceReal / avancePlaneado */
  spi: number | null;
  /** Cost Performance Index = EV / AC */
  cpi: number | null;

  /** Curva S combinada: planeado (del motor CPM) + un único punto "real" a hoy */
  curvaS: { fecha: string; planeado: number; real: number | null }[];

  /** Top partidas por peso presupuestario, con su avance real vs. el avance planeado global como referencia */
  macroPartidas: {
    id: string;
    nombre: string;
    peso: number; // % del presupuesto total
    avance: number; // avancePct de la partida
    estado: "success" | "warning" | "error";
  }[];
}

function claseEstado(
  avancePartida: number,
  avancePlaneado: number,
): "success" | "warning" | "error" {
  if (avancePlaneado <= 0) return "success";
  const ratio = avancePartida / avancePlaneado;
  if (ratio >= 0.9) return "success";
  if (ratio >= 0.6) return "warning";
  return "error";
}

export const evmService = {
  async calcularKpis(proyectoId: string): Promise<EVMKpis> {
    const [partidas, programacionResult] = await Promise.all([
      presupuestoMaestroService.listPartidas(proyectoId),
      estadoHerramientaService.cargar<{ curvaS?: PuntoCurvaS[] }>(
        proyectoId,
        "programacion",
      ),
    ]);

    const sinPresupuesto = partidas.length === 0;
    const curvaSGuardada = programacionResult.estado?.data?.curvaS ?? [];
    const sinProgramacion = curvaSGuardada.length === 0;

    // ── EV / AC / BAC a partir de presupuesto_partidas ──
    const presupuestoTotal = partidas.reduce((s, p) => s + (p.subtotal || 0), 0);
    const valorGanado = partidas.reduce(
      (s, p) => s + (p.subtotal || 0) * ((p.avancePct || 0) / 100),
      0,
    );
    const costoReal = partidas.reduce(
      (s, p) => s + (p.costoIncurridoTotal || 0),
      0,
    );

    const avanceReal =
      presupuestoTotal > 0
        ? Math.round((valorGanado / presupuestoTotal) * 10000) / 100
        : 0;

    // ── Avance planificado a hoy: último punto de la curva S <= hoy ──
    const hoy = new Date();
    let avancePlaneado = 0;
    const curvaSOrdenada = [...curvaSGuardada].sort(
      (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime(),
    );
    for (const punto of curvaSOrdenada) {
      if (new Date(punto.fecha) <= hoy) {
        avancePlaneado = punto.avancePct;
      }
    }
    // Si el proyecto ya pasó la fecha de término planificada, el planeado es 100%
    if (
      curvaSOrdenada.length > 0 &&
      hoy > new Date(curvaSOrdenada[curvaSOrdenada.length - 1].fecha)
    ) {
      avancePlaneado = 100;
    }

    const spi = avancePlaneado > 0 ? Math.round((avanceReal / avancePlaneado) * 100) / 100 : null;
    const cpi = costoReal > 0 ? Math.round((valorGanado / costoReal) * 100) / 100 : null;

    // ── Curva S combinada (planeado completo + único punto real a hoy) ──
    const curvaS: { fecha: string; planeado: number; real: number | null }[] =
      curvaSOrdenada.map((p) => ({
        fecha: new Date(p.fecha).toISOString().slice(0, 10),
        planeado: p.avancePct,
        real: null, // se completa solo hasta la fecha de hoy, más abajo
      }));
    // Insertar/actualizar el punto de "hoy" con el avance real conocido
    const hoyStr = hoy.toISOString().slice(0, 10);
    const idxHoy = curvaS.findIndex((p) => p.fecha === hoyStr);
    if (idxHoy >= 0) {
      curvaS[idxHoy].real = avanceReal;
    } else if (curvaS.length > 0) {
      curvaS.push({ fecha: hoyStr, planeado: avancePlaneado, real: avanceReal });
      curvaS.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }

    // ── Macro partidas: top 6 por peso presupuestario ──
    const macroPartidas = [...partidas]
      .sort((a, b) => (b.subtotal || 0) - (a.subtotal || 0))
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        nombre: p.descripcion,
        peso:
          presupuestoTotal > 0
            ? Math.round(((p.subtotal || 0) / presupuestoTotal) * 1000) / 10
            : 0,
        avance: Math.round(p.avancePct || 0),
        estado: claseEstado(p.avancePct || 0, avancePlaneado),
      }));

    return {
      sinPresupuesto,
      sinProgramacion,
      avanceReal,
      avancePlaneado,
      presupuestoTotal,
      valorGanado,
      costoReal,
      spi,
      cpi,
      curvaS,
      macroPartidas,
    };
  },
};

/**
 * Servicio de Earned Value Management (EVM) para el dashboard de Ejecución.
 *
 * ⚠ Auditoría "OBRAPRO Enterprise OS" (2026-09-30): el dashboard de
 * /proyectos/[id]/ejecucion mostraba KPIs (avance, SPI, CPI), la Curva S y el
 * desglose de Macro Partidas con datos 100% hardcodeados (`curveData` y
 * `partidasData` como arrays fijos en el componente). Este servicio calcula
 * los mismos indicadores a partir de datos reales:
 *
 *  - Curva "planeado": sale de las tareas de proyectos/{id}/herramientas/
 *    programacion, en las mismas fechas que muestra la Carta Gantt, pesadas por
 *    el monto de su partida igual que el valor ganado (`calcularBaseProgramada`).
 *  - Curva "real" y KPIs (EV/AC/SPI/CPI): se derivan de
 *    proyectos/{id}/presupuesto_partidas, que es el hogar canónico del avance
 *    físico (avancePct) y el costo incurrido (costoIncurridoTotal), ambos ya
 *    alimentados por Parte Diario y Abastecimiento respectivamente. Al costo de
 *    las partidas se suma el costo directo de la obra que quedó sin partida en
 *    el libro de costos (`costoDirectoSinPartida`).
 *
 * Si el proyecto no tiene programación cargada o no tiene partidas con
 * presupuesto, el servicio lo señala explícitamente (`sinDatos`) en vez de
 * simular un número — un 0% real es preferible a un mock que parece dato.
 */

import { presupuestoMaestroService } from "./presupuestoMaestroService";
import { estadoHerramientaService } from "./estadoHerramientaService";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  aISODia,
  aplicarAvanceDesdePartidas,
  planificarCronograma,
} from "@/lib/domain/programacion/planificador";
import { leerSemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { programadoEn } from "@/lib/domain/asistentes/reporteSemanal/curvaS";
import type { NodoGantt } from "@/lib/domain/programacion/timelineEngine";
import { calcularBaseProgramada, curvaSemanal } from "@/lib/domain/programacion/valorPlanificado";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { asientosDeGastos, costoDirectoSinPartida, ordenesEnOtraMoneda } from "@/lib/domain/proyectos/costoDirecto";
import { FirestoreCostLedgerRepository } from "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository";

export interface HitoProximo {
  id: string;
  nombre: string;
  fechaISO: string;
  diasRestantes: number;
  esCritico: boolean;
}

export interface EVMKpis {
  /** true si no hay presupuesto_partidas cargado — todos los KPIs son 0 por falta de dato, no por avance real 0 */
  sinPresupuesto: boolean;
  /** true si no hay Carta Gantt cargada — no hay curva "planeado" con la que comparar */
  sinProgramacion: boolean;
  /** Hay Carta Gantt, pero ninguna tarea apunta a una partida con monto: no se puede calcular el SPI. */
  programaSinEnlazar: boolean;
  /** Monto de las partidas sin tarea en el Gantt: queda fuera del SPI. */
  montoSinProgramar: number;
  /** Tareas (con duración) que no apuntan a una partida: no pesan en lo planificado. */
  tareasSinPartida: number;

  /** Avance físico ponderado por presupuesto (EV/BAC * 100) */
  avanceReal: number;
  /** Avance real de las partidas que están en el programa; igual a `avanceReal` si están todas. */
  avanceRealProgramado: number;
  /** Avance planificado a la fecha de esas mismas partidas, pesado por monto */
  avancePlaneado: number;
  /** Presupuesto total contratado (BAC — Budget At Completion) */
  presupuestoTotal: number;
  /** Valor ganado (EV — Earned Value) = Σ(subtotal_i × avancePct_i) */
  valorGanado: number;
  /** Costo directo real a la fecha (AC — Actual Cost): el de las partidas más el sin partida */
  costoReal: number;
  /** Parte de `costoReal` sin partida asignada; null = no se pudo leer el libro de costos */
  costoSinPartida: number | null;

  /** Schedule Performance Index = avanceRealProgramado / avancePlaneado */
  spi: number | null;
  /** Cost Performance Index = EV / AC; null si el costo no se conoce completo */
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
  /** Costo proyectado al término según rendimiento actual (EAC = BAC / CPI) */
  eac: number | null;
  /** Margen o variación de costo proyectada al término (BAC - EAC) */
  desviacionCostoTermino: number | null;
  /**
   * Desviación de costo al término, en % del presupuesto de costo: (1 − 1/CPI).
   * NO es el margen de la obra (no considera precio de contrato ni GG/utilidad):
   * se rotula «Desviación de costo al término». El nombre del campo se conserva
   * por compatibilidad.
   */
  margenProyectadoPct: number | null;
  /** Próximos hitos o actividades del cronograma */
  proximosHitos: HitoProximo[];
}

/** Subtotal usable para ponderar: solo montos positivos y finitos. */
function subtotalValido(subtotal: number | undefined): number {
  return typeof subtotal === "number" && Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
}

/** Avance de una partida acotado a 0-100 %. */
function avanceAcotado(avancePct: number | undefined): number {
  const v = typeof avancePct === "number" && Number.isFinite(avancePct) ? avancePct : 0;
  return Math.min(100, Math.max(0, v));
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
  async calcularKpis(proyectoId: string, organizationId: string | undefined): Promise<EVMKpis> {
    const [partidas, programacionResult, asientos] = await Promise.all([
      presupuestoMaestroService.listPartidas(proyectoId),
      estadoHerramientaService.cargar<{ tareas?: NodoGantt[]; curvaS?: unknown; semanaLaboral?: unknown }>(
        proyectoId,
        "programacion",
      ),
      // Las reglas dejan leer el libro solo a administración, contabilidad y
      // gerente de proyecto. Sin él no se sabe el costo completo: no hay CPI.
      organizationId
        ? Promise.all([
            new FirestoreCostLedgerRepository().list({ obraId: proyectoId, orgId: organizationId, incluirReversas: true }),
            // Subcontratos y servicios facturados: no pasan por el libro.
            new FinanzasRepository().listGastos(proyectoId),
            getOrdenesCompra(organizationId, { proyectoId }),
          ])
            .then(([libro, gastos, ocs]) => [...libro, ...asientosDeGastos(gastos, ordenesEnOtraMoneda(ocs))])
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const sinPresupuesto = partidas.length === 0;
    const programacion = programacionResult.estado?.data;
    const base = calcularBaseProgramada(programacion, partidas);
    const curvaPlan = base.curva;
    const sinProgramacion =
      !(Array.isArray(programacion?.tareas) && programacion.tareas.length > 0) &&
      !(Array.isArray(programacion?.curvaS) && programacion.curvaS.length > 0);
    const programaSinEnlazar = !sinProgramacion && !sinPresupuesto && curvaPlan.length === 0;

    // ── EV / AC / BAC a partir de presupuesto_partidas ──
    // Mismo criterio que `avancePonderado` (domain/proyectos): solo subtotales
    // positivos y avance acotado a 0-100 %. Un avance de 150 % o un subtotal
    // negativo inflaban el valor ganado (y con él SPI y CPI).
    const presupuestoTotal = partidas.reduce((s, p) => s + subtotalValido(p.subtotal), 0);
    const valorGanado = partidas.reduce(
      (s, p) => s + subtotalValido(p.subtotal) * (avanceAcotado(p.avancePct) / 100),
      0,
    );
    const costoSinPartida =
      asientos === null ? null : costoDirectoSinPartida(asientos, new Set(partidas.map((p) => p.id)));
    const costoReal =
      partidas.reduce((s, p) => s + (p.costoIncurridoTotal || 0), 0) + (costoSinPartida ?? 0);

    const avanceReal =
      presupuestoTotal > 0
        ? Math.round((valorGanado / presupuestoTotal) * 10000) / 100
        : 0;

    // ── Avance planificado a hoy, sobre las mismas partidas que el real ──
    const hoy = new Date();
    const hoyISO = fechaISOChile(hoy);
    const planeadoExacto = programadoEn(curvaPlan, hoyISO) ?? 0;
    const avancePlaneado = Math.round(planeadoExacto * 100) / 100;
    const programadas = new Set(base.idsProgramadas);
    const ganadoProgramado = partidas.reduce(
      (s, p) =>
        programadas.has(p.id) ? s + subtotalValido(p.subtotal) * (avanceAcotado(p.avancePct) / 100) : s,
      0,
    );
    const realExacto = base.montoProgramado > 0 ? (ganadoProgramado / base.montoProgramado) * 100 : 0;
    const avanceRealProgramado = Math.round(realExacto * 100) / 100;

    const spi = planeadoExacto > 0 ? Math.round((realExacto / planeadoExacto) * 100) / 100 : null;
    const cpi =
      costoSinPartida !== null && costoReal > 0 ? Math.round((valorGanado / costoReal) * 100) / 100 : null;

    // ── Curva S combinada (planeado completo + único punto real a hoy) ──
    const curvaS: { fecha: string; planeado: number; real: number | null }[] =
      curvaSemanal(curvaPlan).map((p) => ({
        fecha: p.fecha,
        planeado: Math.round(p.avancePct * 100) / 100,
        real: null, // se completa solo hasta la fecha de hoy, más abajo
      }));
    // Insertar/actualizar el punto de "hoy" con el avance real conocido
    const idxHoy = curvaS.findIndex((p) => p.fecha === hoyISO);
    if (idxHoy >= 0) {
      curvaS[idxHoy].real = avanceRealProgramado;
    } else if (curvaS.length > 0) {
      curvaS.push({ fecha: hoyISO, planeado: avancePlaneado, real: avanceRealProgramado });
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
            ? Math.round((subtotalValido(p.subtotal) / presupuestoTotal) * 1000) / 10
            : 0,
        avance: Math.round(avanceAcotado(p.avancePct)),
        estado: claseEstado(avanceAcotado(p.avancePct), avancePlaneado),
      }));

    // ── Desviación de costo al término (EAC). No es margen: compara costo con costo. ──
    const eac = cpi && cpi > 0 && presupuestoTotal > 0 ? Math.round(presupuestoTotal / cpi) : null;
    const desviacionCostoTermino = eac !== null ? Math.round(presupuestoTotal - eac) : null;
    const margenProyectadoPct = cpi && cpi > 0 ? Math.round((1 - 1 / cpi) * 1000) / 10 : null;

    // ── Próximos hitos leídos de la programación ──
    const tareasProgramadas = aplicarAvanceDesdePartidas(programacion?.tareas ?? [], partidas);
    const nombrePartida = new Map(partidas.map((p) => [p.id, p.descripcion]));
    // Las programaciones guardadas antes traen `holgura: 0` en todas las tareas
    // (la importación no la calculaba). Si hay duraciones y dependencias, la
    // holgura se recalcula con el camino crítico; si no, se usa la guardada.
    const sePuedeCalcular =
      tareasProgramadas.length > 0 &&
      tareasProgramadas.every((t) => typeof t.duracionDias === "number" && Array.isArray(t.predecesoras));
    const planProgramacion = sePuedeCalcular
      ? planificarCronograma(tareasProgramadas, { hoyISO, semana: leerSemanaLaboral(programacion?.semanaLaboral) })
      : null;
    const holguraCalculada = planProgramacion && planProgramacion.ciclo.length === 0
      ? new Map(planProgramacion.tareas.map((t) => [t.tareaId, t.holgura]))
      : null;
    // Las fechas llegan como Timestamp de Firestore: `aISODia` las lee todas igual.
    const proximosHitos: HitoProximo[] = tareasProgramadas
      .flatMap((t) => {
        const fISO = aISODia(t.terminoEstimado) ?? aISODia(t.inicioEstimado);
        if ((t.avanceReal || 0) >= 100 || !fISO) return [];
        const msDiff = new Date(fISO).getTime() - new Date(hoyISO).getTime();
        return [{
          id: t.tareaId,
          nombre: t.nombre || nombrePartida.get(t.partidaId) || t.partidaId || t.tareaId,
          fechaISO: fISO,
          diasRestantes: Math.round(msDiff / 86_400_000),
          esCritico: (holguraCalculada?.get(t.tareaId) ?? t.holgura ?? 0) <= 0,
        }];
      })
      .sort((a, b) => a.diasRestantes - b.diasRestantes)
      .slice(0, 4);

    return {
      sinPresupuesto,
      sinProgramacion,
      programaSinEnlazar,
      montoSinProgramar: base.montoSinProgramar,
      tareasSinPartida: base.tareasSinPartida,
      avanceReal,
      avanceRealProgramado,
      avancePlaneado,
      presupuestoTotal,
      valorGanado,
      costoReal,
      costoSinPartida,
      spi,
      cpi,
      curvaS,
      macroPartidas,
      eac,
      desviacionCostoTermino,
      margenProyectadoPct,
      proximosHitos,
    };
  },
};

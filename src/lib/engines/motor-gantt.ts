/**
 * MOTOR CARTA GANTT / CPM — Programación de Obra
 * Método del Camino Crítico (CPM — Critical Path Method)
 * Cálculo de fechas, holguras, ruta crítica y Curva S
 */

export interface Tarea {
  id:             string;
  nombre:         string;
  inicio:         Date;          // fecha inicio planificada
  duracion:       number;        // duración en días
  dependencias:   string[];      // IDs de tareas predecesoras
  responsable?:   string;
  avance:         number;        // 0–100 (porcentaje completado)
  peso?:          number;        // peso relativo para Curva S (default=duracion)
  cantidadTotal?: number;        // opcional: cantidad física total para vincular con Parte Diario
  unidad?:        string;        // opcional: unidad física (ej: m3, ml, un)
}

export interface TareaCalculada extends Tarea {
  fin:             Date;          // inicio + duracion
  inicioTemprano:  Date;          // ES — Early Start (forward pass)
  finTemprano:     Date;          // EF — Early Finish
  inicioTardio:    Date;          // LS — Late Start (backward pass)
  finTardio:       Date;          // LF — Late Finish
  holgura:         number;        // days — TF = LF - EF
  esRutaCritica:   boolean;       // holgura === 0
  avancePlanif?:   number;        // % progreso esperado a hoy
}

export interface PuntoCurvaS {
  fecha:      Date;
  avancePct:  number;  // 0–100 — avance ponderado acumulado
}

// ── Helpers de fecha ─────────────────────────────────────────────────────────

function addDias(fecha: Date, dias: number): Date {
  const d = new Date(fecha);
  d.setDate(d.getDate() + dias);
  return d;
}

function diffDias(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function maxFecha(fechas: Date[]): Date {
  return fechas.reduce((max, f) => (f > max ? f : max));
}

function minFecha(fechas: Date[]): Date {
  return fechas.reduce((min, f) => (f < min ? f : min));
}

// ── Motor principal ──────────────────────────────────────────────────────────

export class MotorGantt {
  /**
   * Actualiza el porcentaje de avance de las tareas en base a un reporte físico (ej: del obraService).
   * @param tareas Lista de tareas originales (mutará el atributo avance si corresponde).
   * @param avancesDiccionary Diccionario key: tareaGanttId -> { totalEjecutado }
   */
  static integrarAvanceFisico(
    tareas: Tarea[],
    avancesDiccionary: Record<string, { totalEjecutado: number }>
  ): void {
    for (const t of tareas) {
      if (avancesDiccionary[t.id] && t.cantidadTotal && t.cantidadTotal > 0) {
        const ejecutado = avancesDiccionary[t.id].totalEjecutado;
        t.avance = Math.min(100, Math.round((ejecutado / t.cantidadTotal) * 100));
      }
    }
  }

  /**
   * Forward + backward pass CPM.
   * Calcula ES/EF/LS/LF/holgura y marca ruta crítica.
   */
  static calcularFechas(tareas: Tarea[]): TareaCalculada[] {
    if (tareas.length === 0) return [];

    const map = new Map<string, TareaCalculada>();
    // Inicializar con valores por defecto
    for (const t of tareas) {
      const fin = addDias(t.inicio, t.duracion);
      map.set(t.id, {
        ...t,
        fin,
        inicioTemprano:  new Date(t.inicio),
        finTemprano:     fin,
        inicioTardio:    new Date(t.inicio),
        finTardio:       fin,
        holgura:         0,
        esRutaCritica:   false,
      });
    }

    // ── FORWARD PASS: ES = max(EF de predecesores, inicio_planificado) ───────
    const orden = MotorGantt._ordenTopologico(tareas);
    for (const id of orden) {
      const tarea = map.get(id)!;
      const predFinTempranos: Date[] = [];
      for (const depId of tarea.dependencias) {
        const dep = map.get(depId);
        if (dep) predFinTempranos.push(dep.finTemprano);
      }
      const esMin = predFinTempranos.length > 0
        ? maxFecha(predFinTempranos)
        : tarea.inicio;
      // Respetar inicio planificado como mínimo
      tarea.inicioTemprano = esMin > tarea.inicio ? esMin : tarea.inicio;
      tarea.finTemprano    = addDias(tarea.inicioTemprano, tarea.duracion);
    }

    // ── BACKWARD PASS: LF = min(LS de sucesores); LS = LF - duración ─────────
    // Fin del proyecto = máximo EF
    const finProyecto = maxFecha([...map.values()].map(t => t.finTemprano));

    for (const tarea of map.values()) {
      tarea.finTardio    = new Date(finProyecto);
      tarea.inicioTardio = addDias(finProyecto, -tarea.duracion);
    }

    const ordenInverso = [...orden].reverse();
    for (const id of ordenInverso) {
      const tarea = map.get(id)!;
      // Encontrar sucesores (tareas que dependen de id)
      const sucIniciosTardios: Date[] = [];
      for (const otra of map.values()) {
        if (otra.dependencias.includes(id)) {
          sucIniciosTardios.push(otra.inicioTardio);
        }
      }
      if (sucIniciosTardios.length > 0) {
        tarea.finTardio    = minFecha(sucIniciosTardios);
        tarea.inicioTardio = addDias(tarea.finTardio, -tarea.duracion);
      }
    }

    // ── Holgura y ruta crítica ────────────────────────────────────────────────
    for (const tarea of map.values()) {
      tarea.holgura       = diffDias(tarea.finTemprano, tarea.finTardio);
      tarea.esRutaCritica = tarea.holgura === 0;
    }

    return [...map.values()];
  }

  /**
   * Retorna los IDs de las tareas en la ruta crítica (holgura=0).
   */
  static calcularRutaCritica(tareas: TareaCalculada[]): string[] {
    return tareas.filter(t => t.esRutaCritica).map(t => t.id);
  }

  /**
   * Genera puntos para la Curva S (avance ponderado acumulado).
   * El peso de cada tarea es `tarea.peso ?? tarea.duracion`.
   * @param tareas tareas con fechas calculadas
   * @param intervalosDias paso de tiempo para puntos de la curva (default 7 = semanal)
   */
  static calcularCurvaS(
    tareas: TareaCalculada[],
    intervalosDias = 7
  ): PuntoCurvaS[] {
    if (tareas.length === 0) return [];

    const inicioProyecto = minFecha(tareas.map(t => t.inicioTemprano));
    const finProyecto    = maxFecha(tareas.map(t => t.finTemprano));
    const durTotal       = Math.max(1, diffDias(inicioProyecto, finProyecto));

    const pesoTotal = tareas.reduce((s, t) => s + (t.peso ?? t.duracion), 0);
    if (pesoTotal === 0) return [];

    const puntos: PuntoCurvaS[] = [];

    for (let dia = 0; dia <= durTotal; dia += intervalosDias) {
      const fechaActual = addDias(inicioProyecto, dia);
      let avancePonderado = 0;

      for (const tarea of tareas) {
        const diasDesdeInicio = diffDias(tarea.inicioTemprano, fechaActual);
        if (diasDesdeInicio <= 0) continue;

        const pct = Math.min(1, diasDesdeInicio / Math.max(1, tarea.duracion));
        avancePonderado += pct * (tarea.peso ?? tarea.duracion);
      }

      puntos.push({
        fecha:     fechaActual,
        avancePct: Math.min(100, Math.round((avancePonderado / pesoTotal) * 10000) / 100),
      });
    }

    // Asegurar punto final
    if (puntos[puntos.length - 1]?.avancePct < 100) {
      puntos.push({ fecha: finProyecto, avancePct: 100 });
    }

    return puntos;
  }

  // ── Ordenamiento topológico (Kahn) ────────────────────────────────────────

  private static _ordenTopologico(tareas: Tarea[]): string[] {
    const gradoEntrada = new Map<string, number>();
    const adyacencia   = new Map<string, string[]>();
    const ids = tareas.map(t => t.id);

    for (const id of ids) {
      gradoEntrada.set(id, 0);
      adyacencia.set(id, []);
    }

    for (const t of tareas) {
      for (const dep of t.dependencias) {
        if (adyacencia.has(dep)) {
          adyacencia.get(dep)!.push(t.id);
          gradoEntrada.set(t.id, (gradoEntrada.get(t.id) ?? 0) + 1);
        }
      }
    }

    const cola = ids.filter(id => (gradoEntrada.get(id) ?? 0) === 0);
    const orden: string[] = [];

    while (cola.length > 0) {
      const actual = cola.shift()!;
      orden.push(actual);
      for (const sucesor of adyacencia.get(actual) ?? []) {
        const nuevo = (gradoEntrada.get(sucesor) ?? 1) - 1;
        gradoEntrada.set(sucesor, nuevo);
        if (nuevo === 0) cola.push(sucesor);
      }
    }

    // Si hay ciclos, devolver orden original (no válido para CPM)
    return orden.length === ids.length ? orden : ids;
  }
}

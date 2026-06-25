import { addBusinessDays, differenceInBusinessDays, max, min } from "date-fns";
import type { Tarea, TareaCalculada, PuntoCurvaS } from "@/lib/types/gantt";

// ── Helpers de fecha (Usando date-fns para días hábiles) ────────────────────
function addDias(fecha: Date, dias: number): Date {
  return addBusinessDays(fecha, dias);
}

function diffDias(a: Date, b: Date): number {
  return differenceInBusinessDays(b, a);
}

function maxFecha(fechas: Date[]): Date {
  if (fechas.length === 0) return new Date();
  return max(fechas);
}

function minFecha(fechas: Date[]): Date {
  if (fechas.length === 0) return new Date();
  return min(fechas);
}

// ── Motor CPM ────────────────────────────────────────────────────────────────
export class MotorGantt {
  static calcularFechas(tareas: Tarea[]): TareaCalculada[] {
    if (tareas.length === 0) return [];

    const map = new Map<string, TareaCalculada>();

    // Inicializar
    for (const t of tareas) {
      const fin = addDias(t.inicio, t.duracion);
      map.set(t.id, {
        ...t,
        fin,
        inicioTemprano: new Date(t.inicio),
        finTemprano: fin,
        inicioTardio: new Date(t.inicio),
        finTardio: fin,
        holgura: 0,
        esRutaCritica: false,
      });
    }

    // ── FORWARD PASS ──
    const orden = MotorGantt._ordenTopologico(tareas);
    for (const id of orden) {
      const tarea = map.get(id)!;
      const predFinTempranos: Date[] = [];

      for (const dep of tarea.dependencias) {
        const depCalculada = map.get(dep.tareaId);
        if (depCalculada) {
          const baseDate = dep.tipo === "SS" ? depCalculada.inicioTemprano : depCalculada.finTemprano;
          predFinTempranos.push(addDias(baseDate, dep.desfase));
        }
      }

      const esMin = predFinTempranos.length > 0 ? maxFecha(predFinTempranos) : tarea.inicio;
      tarea.inicioTemprano = esMin > tarea.inicio ? esMin : tarea.inicio;
      tarea.finTemprano = addDias(tarea.inicioTemprano, tarea.duracion);
    }

    // ── BACKWARD PASS ──
    const finProyecto = maxFecha([...map.values()].map(t => t.finTemprano));

    for (const tarea of map.values()) {
      tarea.finTardio = new Date(finProyecto);
      tarea.inicioTardio = addDias(finProyecto, -tarea.duracion);
    }

    const ordenInverso = [...orden].reverse();
    for (const id of ordenInverso) {
      const tarea = map.get(id)!;
      const sucIniciosTardios: Date[] = [];

      for (const otra of map.values()) {
        const depEnlazada = otra.dependencias.find(d => d.tareaId === id);
        if (depEnlazada) {
          const baseTardio = depEnlazada.tipo === "SS"
            ? addDias(otra.inicioTardio, tarea.duracion)
            : otra.inicioTardio;
          sucIniciosTardios.push(addDias(baseTardio, -depEnlazada.desfase));
        }
      }

      if (sucIniciosTardios.length > 0) {
        tarea.finTardio = minFecha(sucIniciosTardios);
        tarea.inicioTardio = addDias(tarea.finTardio, -tarea.duracion);
      }
    }

    // ── HOLGURA & RUTA CRITICA ──
    for (const tarea of map.values()) {
      tarea.holgura = diffDias(tarea.finTemprano, tarea.finTardio);
      tarea.esRutaCritica = tarea.holgura <= 0;
    }

    return [...map.values()];
  }

  static calcularRutaCritica(tareas: TareaCalculada[]): string[] {
    return tareas.filter(t => t.esRutaCritica).map(t => t.id);
  }

  static calcularCurvaS(tareas: TareaCalculada[], intervalosDias = 7): PuntoCurvaS[] {
    if (tareas.length === 0) return [];

    const inicioProyecto = minFecha(tareas.map(t => t.inicioTemprano));
    const finProyecto = maxFecha(tareas.map(t => t.finTemprano));
    const durTotalCalendario = Math.max(1, Math.round((finProyecto.getTime() - inicioProyecto.getTime()) / 86_400_000));

    const pesoTotal = tareas.reduce((s, t) => s + (t.peso ?? t.duracion), 0);
    if (pesoTotal === 0) return [];

    const puntos: PuntoCurvaS[] = [];

    for (let dia = 0; dia <= durTotalCalendario; dia += intervalosDias) {
      const fechaActual = new Date(inicioProyecto);
      fechaActual.setDate(fechaActual.getDate() + dia);
      let avancePonderado = 0;

      for (const tarea of tareas) {
        const diasDesdeInicio = diffDias(tarea.inicioTemprano, fechaActual);
        if (diasDesdeInicio <= 0) continue;
        const pct = Math.min(1, diasDesdeInicio / Math.max(1, tarea.duracion));
        avancePonderado += pct * (tarea.peso ?? tarea.duracion);
      }

      puntos.push({
        fecha: fechaActual,
        avancePct: Math.min(100, Math.round((avancePonderado / pesoTotal) * 10000) / 100),
      });
    }

    if (puntos[puntos.length - 1]?.avancePct < 100) {
      puntos.push({ fecha: finProyecto, avancePct: 100 });
    }

    return puntos;
  }

  private static _ordenTopologico(tareas: Tarea[]): string[] {
    const gradoEntrada = new Map<string, number>();
    const adyacencia = new Map<string, string[]>();
    const ids = tareas.map(t => t.id);

    for (const id of ids) {
      gradoEntrada.set(id, 0);
      adyacencia.set(id, []);
    }

    for (const t of tareas) {
      for (const dep of t.dependencias) {
        if (adyacencia.has(dep.tareaId)) {
          adyacencia.get(dep.tareaId)!.push(t.id);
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

    if (orden.length !== ids.length) {
      throw new Error("DEPENDENCIA_CIRCULAR");
    }

    return orden;
  }
}

// ── Worker Event Listener ────────────────────────────────────────────────────
self.addEventListener("message", (e: MessageEvent) => {
  const { action, payload } = e.data;

  if (action === "CALCULATE") {
    try {
      // Rehidratar fechas ya que vienen como strings via postMessage
      const tareas: Tarea[] = payload.tareas.map((t: Tarea & { inicio: string | Date }) => ({
        ...t,
        inicio: new Date(t.inicio)
      }));

      const calculadas = MotorGantt.calcularFechas(tareas);
      const rutaCritica = MotorGantt.calcularRutaCritica(calculadas);
      const curvaS = MotorGantt.calcularCurvaS(calculadas, 7);

      self.postMessage({
        success: true,
        data: { calculadas, rutaCritica, curvaS }
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      self.postMessage({
        success: false,
        error: msg === "DEPENDENCIA_CIRCULAR" ? "Circular dependency detected" : msg
      });
    }
  }
});

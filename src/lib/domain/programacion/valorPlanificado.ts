/**
 * Valor planificado (PV) de la obra, en la misma unidad que el valor ganado: pesos.
 *
 * El SPI comparaba avance real pesado por MONTO con avance planificado pesado
 * por DÍAS. Una partida cara y corta ya terminada bastaba para mostrar «al día»
 * una obra atrasada. Aquí cada partida reparte su monto entre sus tareas según
 * los días hábiles de cada una, y lo planificado a una fecha es la parte de ese
 * monto que el programa exigía tener hecha.
 *
 * Base de comparación (la usual en valor ganado: ganado y planificado sobre las
 * mismas partidas):
 *  - Partida sin tarea en el Gantt: no tiene fecha, así que queda fuera de los
 *    dos lados. Su monto se informa en `montoSinProgramar`.
 *  - Tarea sin partida del presupuesto: no tiene monto, no pesa. Se cuenta en
 *    `tareasSinPartida`.
 *  - Ninguna tarea enlazada a una partida: no hay curva ni SPI.
 *
 * Función pura: no lee Firestore ni la hora.
 */
import { esDiaHabil, leerSemanaLaboral } from "./calendarioChile";
import { aISODia, tareasVigentes } from "./planificador";
import type { NodoGantt } from "./timelineEngine";

export interface PartidaConMonto {
  id: string;
  codigo?: string;
  subtotal?: number;
}

export interface BaseProgramada {
  /** Un punto por día, del día anterior al inicio (0 %) al término (100 %), sin redondear. */
  curva: { fecha: string; avancePct: number }[];
  /** Partidas con monto y al menos una tarea con fechas. */
  idsProgramadas: string[];
  montoProgramado: number;
  montoSinProgramar: number;
  tareasSinPartida: number;
}

/** Tope de la curva diaria (20 años): una fecha mal escrita no cuelga la pantalla. */
const MAX_DIAS = 7300;

const masDias = (iso: string, n = 1): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const montoDe = (p: PartidaConMonto): number =>
  typeof p.subtotal === "number" && Number.isFinite(p.subtotal) && p.subtotal > 0 ? p.subtotal : 0;

export function calcularBaseProgramada(
  data: { tareas?: unknown; semanaLaboral?: unknown } | null | undefined,
  partidas: readonly PartidaConMonto[],
): BaseProgramada {
  const semana = leerSemanaLaboral(data?.semanaLaboral);
  const monto = new Map(partidas.map((p) => [p.id, montoDe(p)]));
  const tareas = tareasVigentes(data) ?? ((Array.isArray(data?.tareas) ? data.tareas : []) as NodoGantt[]);

  // Respaldo por código, igual que el lookahead: al importar, la tarea lleva el
  // código de la partida, y sigue sirviendo si la partida se volvió a crear.
  const idPorCodigo = new Map(partidas.flatMap((p) => (p.codigo ? [[p.codigo, p.id] as const] : [])));

  const porPartida = new Map<string, { inicio: string; termino: string; dias: number }[]>();
  let tareasSinPartida = 0;
  for (const t of tareas) {
    const dias = Number.isFinite(t.duracionDias) && t.duracionDias > 0 ? t.duracionDias : 0;
    // Partida vacía = «Sin partida» elegido a mano o tarea agregada: no se adivina por código.
    const porCodigo = t.partidaId === "" ? undefined : idPorCodigo.get(t.tareaId);
    const id = monto.has(t.partidaId) ? t.partidaId : porCodigo;
    if (id === undefined) {
      // Un hito sin partida (p. ej. «entrega de terreno») es normal: no se avisa.
      if (dias > 0) tareasSinPartida += 1;
      continue;
    }
    const inicio = aISODia(t.inicioEstimado);
    const termino = aISODia(t.terminoEstimado);
    if (!inicio || !termino || termino < inicio || monto.get(id) === 0) continue;
    porPartida.set(id, [...(porPartida.get(id) ?? []), { inicio, termino, dias }]);
  }

  const tramos = [...porPartida].flatMap(([id, lista]) => {
    const total = lista.reduce((s, t) => s + t.dias, 0);
    // Partida con solo hitos (duración 0): se gana completa en su fecha.
    return lista.map((t) => ({ ...t, peso: monto.get(id)! * (total > 0 ? t.dias / total : 1 / lista.length) }));
  });
  const idsProgramadas = [...porPartida.keys()];
  const montoProgramado = idsProgramadas.reduce((s, id) => s + monto.get(id)!, 0);
  const montoSinProgramar = [...monto].reduce((s, [id, m]) => s + (porPartida.has(id) ? 0 : m), 0);
  const base = { idsProgramadas, montoProgramado, montoSinProgramar, tareasSinPartida };
  if (tramos.length === 0) return { ...base, curva: [] };

  const inicio = tramos.map((t) => t.inicio).sort()[0];
  const termino = tramos.map((t) => t.termino).sort().at(-1)!;
  const trabajados = tramos.map(() => 0);
  const curva = [{ fecha: masDias(inicio, -1), avancePct: 0 }];
  for (let dia = inicio; dia <= termino && curva.length <= MAX_DIAS; dia = masDias(dia)) {
    const habil = esDiaHabil(dia, semana);
    let hecho = 0;
    tramos.forEach((t, i) => {
      if (habil && dia >= t.inicio && dia <= t.termino) trabajados[i] += 1;
      hecho += t.peso * (dia >= t.termino ? 1 : t.dias > 0 ? Math.min(1, trabajados[i] / t.dias) : 0);
    });
    curva.push({ fecha: dia, avancePct: Math.min(100, (hecho / montoProgramado) * 100) });
  }
  return { ...base, curva };
}

/** La curva diaria reducida a un punto por semana más el término, para dibujarla. */
export function curvaSemanal(curva: BaseProgramada["curva"]): BaseProgramada["curva"] {
  return curva.filter((_, i) => i % 7 === 0 || i === curva.length - 1);
}

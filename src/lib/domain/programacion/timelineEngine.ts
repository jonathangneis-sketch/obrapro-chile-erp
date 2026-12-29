import {
  planificarCronograma,
  costoDelAtraso,
  isoAFecha,
  type OpcionesPlan,
} from "./planificador";
import { diasHabilesEntre } from "./calendarioChile";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export interface RecursoAsignado {
  tipo: "trabajador" | "equipo" | "subcontrato";
  entidadId: string;
  hhDiarias: number;
  costoUnitario: number;
}

/**
 * Tipo de dependencia, igual que en Microsoft Project:
 * FC fin a comienzo (FS) · CC comienzo a comienzo (SS) · FF fin a fin ·
 * CF comienzo a fin (SF).
 */
export type TipoVinculo = "FC" | "CC" | "FF" | "CF";

export interface VinculoPredecesora {
  predecesora: string;
  tipo: TipoVinculo;
  /** Días hábiles; positivo espera, negativo adelanta. */
  desfase: number;
  /** true = lo puso el sistema como borrador, no una persona. */
  supuesto?: boolean;
}

export interface NodoGantt {
  tareaId: string;
  partidaId: string;
  /** Nombre escrito por una persona. Sin él se muestra el de la partida. */
  nombre?: string;
  /** Días hábiles; 0 = hito. Es la duración vigente; ver `duracionEstimada`. */
  duracionDias: number;
  /**
   * true = la duración la puso el sistema como borrador, no es un dato de la obra. Se apaga cuando alguien edita los días. Ausente en documentos
   * antiguos: se lee como "no marcada".
   */
  duracionEstimada?: boolean;
  predecesoras: string[];
  /**
   * Tipo y desfase de cada predecesora. Es opcional: la que no aparece aquí (y
   * todas las de documentos antiguos) es fin a comienzo sin desfase.
   */
  vinculos?: VinculoPredecesora[];
  recursos: RecursoAsignado[];
  avanceReal: number;
  /** Días hábiles de holgura. Lo calcula `planificarCronograma`; el valor guardado solo se usa como respaldo. */
  holgura: number;
  inicioEstimado?: Date;
  /** Último día de trabajo planificado (inclusive). */
  terminoEstimado?: Date;
  /**
   * true = el usuario fijó el inicio (se respeta como fecha mínima).
   * false = el inicio lo calculó el sistema y se recalcula con las dependencias.
   * Ausente en documentos antiguos: si traen `inicioEstimado`, se respeta.
   */
  inicioManual?: boolean;
  /**
   * Fecha «no comenzar antes del» ("YYYY-MM-DD") de las tareas con inicio fijado.
   * Se guarda aparte porque una predecesora puede empujar `inicioEstimado` más
   * allá: si después se acorta, la tarea vuelve hasta aquí. Ausente en documentos
   * antiguos: vale `inicioEstimado`.
   */
  noAntesDe?: string;
}

export interface AlertaGantt {
  tipo:
    | "RUTA_CRITICA"
    | "ATRASO_CASCADA"
    | "RECURSO_SOBREASIGNADO"
    | "COSTO_SUPERADO"
    | "FECHA_LIMITE_EN_RIESGO";
  tareaId: string;
  mensaje: string;
  impactoDias: number;
  /** 0 cuando no hay un gasto general diario real con que valorizar. */
  impactoCosto: number;
  nivel: "critico" | "advertencia";
}

export interface OpcionesSimulacion extends OpcionesPlan {
  /** Gasto general diario REAL de la obra (CLP). Sin él no se calcula monto. */
  costoDiarioGG?: number;
}

/**
 * Ruta crítica real (CPM en días hábiles de Chile). Antes devolvía "las tareas
 * con holgura 0" leyendo un campo que la importación dejaba en 0 en todas, y
 * sumaba las duraciones como si todo fuera en serie.
 */
export function calcularRutaCritica(
  tareas: NodoGantt[],
  opciones: OpcionesPlan = {},
): {
  rutaCritica: string[];
  duracionTotal: number;
  tareasAtrasadas: string[];
  alertas: AlertaGantt[];
} {
  const plan = planificarCronograma(tareas, opciones);
  const hoy = opciones.hoyISO ?? fechaISOChile();
  const tareasAtrasadas = plan.tareas
    .filter((t) => {
      const termino = t.terminoEstimado?.toISOString().slice(0, 10);
      return !!termino && termino < hoy && (t.avanceReal || 0) < 100;
    })
    .map((t) => t.tareaId);
  const alertas: AlertaGantt[] = plan.ciclo.length
    ? [
        {
          tipo: "RUTA_CRITICA",
          tareaId: plan.ciclo[0],
          mensaje: `Hay dependencias circulares entre las tareas ${plan.ciclo.join(", ")}: no se puede calcular la ruta crítica.`,
          impactoDias: 0,
          impactoCosto: 0,
          nivel: "critico",
        },
      ]
    : [];
  return {
    rutaCritica: plan.rutaCritica,
    duracionTotal: plan.duracionTotalDiasHabiles,
    tareasAtrasadas,
    alertas,
  };
}

/**
 * Simula que una tarea se alarga `diasAtraso` días hábiles y recalcula el
 * cronograma completo: solo se atrasa el término de la obra si la tarea no
 * tenía holgura suficiente. El costo solo se calcula con un gasto general
 * diario real; sin él, `impactoCostoTotal` es null (antes se multiplicaba por
 * un valor fijo de $150.000 por día).
 */
export function simularEfectoDomino(
  tareas: NodoGantt[],
  tareaAfectadaId: string,
  diasAtraso: number,
  opciones: OpcionesSimulacion = {},
): {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  impactoCostoTotal: number | null;
  nuevaFechaTermino: Date;
  /** Días hábiles que se corre el término de la obra. */
  diasAtrasoTermino: number;
  /** Programación completa con el atraso aplicado, lista para guardar si se confirma. */
  tareasResultantes: NodoGantt[];
  alertas: AlertaGantt[];
} {
  const hoyISO = opciones.hoyISO ?? fechaISOChile();
  const dias = Number.isFinite(diasAtraso) ? Math.max(0, Math.round(diasAtraso)) : 0;
  const semana = opciones.semana;
  const antes = planificarCronograma(tareas, { hoyISO, semana });
  const alargadas = antes.tareas.map((t) =>
    t.tareaId === tareaAfectadaId ? { ...t, duracionDias: t.duracionDias + dias, duracionEstimada: false } : t,
  );
  const despues = planificarCronograma(alargadas, { hoyISO, semana });

  if (antes.ciclo.length > 0 || !antes.terminoISO || !despues.terminoISO) {
    return {
      tareasImpactadas: [],
      impactoCostoTotal: null,
      nuevaFechaTermino: isoAFecha(hoyISO),
      diasAtrasoTermino: 0,
      tareasResultantes: [...tareas],
      alertas: [
        {
          tipo: "ATRASO_CASCADA",
          tareaId: tareaAfectadaId,
          mensaje: "No se puede simular: hay dependencias circulares o no hay tareas.",
          impactoDias: 0,
          impactoCosto: 0,
          nivel: "advertencia",
        },
      ],
    };
  }

  const inicioAntes = new Map(antes.tareas.map((t) => [t.tareaId, t.inicioEstimado?.toISOString().slice(0, 10)]));
  const tareasImpactadas = despues.tareas
    .filter((t) => t.tareaId !== tareaAfectadaId)
    .flatMap((t) => {
      const antesISO = inicioAntes.get(t.tareaId);
      const despuesISO = t.inicioEstimado?.toISOString().slice(0, 10);
      if (!antesISO || !despuesISO || antesISO === despuesISO) return [];
      return [{ tareaId: t.tareaId, nuevaFecha: t.inicioEstimado!, diasAtraso: diasHabilesEntre(antesISO, despuesISO, semana) }];
    });

  const diasAtrasoTermino = diasHabilesEntre(antes.terminoISO, despues.terminoISO, semana);
  const impactoCostoTotal = costoDelAtraso(diasAtrasoTermino, opciones.costoDiarioGG);
  return {
    tareasImpactadas,
    impactoCostoTotal,
    nuevaFechaTermino: isoAFecha(despues.terminoISO),
    diasAtrasoTermino,
    tareasResultantes: despues.tareas,
    alertas: [
      {
        tipo: "ATRASO_CASCADA",
        tareaId: tareaAfectadaId,
        mensaje:
          diasAtrasoTermino > 0
            ? `El atraso corre el término de la obra ${diasAtrasoTermino} días hábiles y mueve ${tareasImpactadas.length} tareas.`
            : `La obra no se atrasa: la tarea tiene holgura. Se mueven ${tareasImpactadas.length} tareas.`,
        impactoDias: diasAtrasoTermino,
        impactoCosto: impactoCostoTotal ?? 0,
        nivel: diasAtrasoTermino > 0 ? "critico" : "advertencia",
      },
    ],
  };
}

export function sugerirReplanificacion(
  tareas: NodoGantt[],
  restricciones: {
    fechaLimite: Date;
    presupuestoMaximo: number;
    trabajadoresDisponibles: number;
  },
): NodoGantt[] {
  void restricciones;
  return [...tareas];
}

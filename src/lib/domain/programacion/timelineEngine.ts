export interface RecursoAsignado {
  tipo: "trabajador" | "equipo" | "subcontrato";
  entidadId: string;
  hhDiarias: number;
  costoUnitario: number;
}

export interface NodoGantt {
  tareaId: string;
  partidaId: string;
  duracionDias: number;
  predecesoras: string[];
  recursos: RecursoAsignado[];
  avanceReal: number;
  holgura: number;
  inicioEstimado?: Date;
  terminoEstimado?: Date;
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
  impactoCosto: number;
  nivel: "critico" | "advertencia";
}

export function calcularRutaCritica(tareas: NodoGantt[]): {
  rutaCritica: string[];
  duracionTotal: number;
  tareasAtrasadas: string[];
  alertas: AlertaGantt[];
} {
  const rutaCritica = tareas
    .filter((t) => t.holgura === 0)
    .map((t) => t.tareaId);
  const duracionTotal = tareas.reduce((acc, t) => acc + t.duracionDias, 0);
  return {
    rutaCritica,
    duracionTotal,
    tareasAtrasadas: [],
    alertas: [],
  };
}

export function simularEfectoDomino(
  tareas: NodoGantt[],
  tareaAfectadaId: string,
  diasAtraso: number,
): {
  tareasImpactadas: { tareaId: string; nuevaFecha: Date; diasAtraso: number }[];
  impactoCostoTotal: number;
  nuevaFechaTermino: Date;
  alertas: AlertaGantt[];
} {
  const afectadas = tareas.filter((t) =>
    t.predecesoras.includes(tareaAfectadaId),
  );
  const ahora = new Date();
  ahora.setDate(ahora.getDate() + diasAtraso);

  return {
    tareasImpactadas: afectadas.map((t) => ({
      tareaId: t.tareaId,
      nuevaFecha: ahora,
      diasAtraso,
    })),
    impactoCostoTotal: 150000 * diasAtraso,
    nuevaFechaTermino: ahora,
    alertas: [
      {
        tipo: "ATRASO_CASCADA",
        tareaId: tareaAfectadaId,
        mensaje: `Atraso en cascada detectado. Afecta a ${afectadas.length} tareas.`,
        impactoDias: diasAtraso,
        impactoCosto: 150000 * diasAtraso,
        nivel: "critico",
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

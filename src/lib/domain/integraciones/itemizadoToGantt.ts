import { Partida } from "@/types/core";
import { Timestamp } from "firebase/firestore";

export interface TareaGantt {
  id: string;                  // mismo id que Partida
  partidaId: string;           // referencia bidireccional
  nombre: string;
  inicio: Timestamp;
  termino: Timestamp;
  duracionDias: number;
  predecesoras: string[];
  responsableId?: string;
  avanceProgramado: number;    // % según fecha actual
  avanceReal: number;          // viene de parte diario (misma fuente que Partida)
  estado: 'pendiente' | 'en_curso' | 'completada' | 'atrasada';
}

/**
 * Función pura que inicializa una TareaGantt a partir de una Partida del itemizado.
 * La tarea nace con fechas genéricas y 0 avance.
 */
export function partidaToTareaGantt(partida: Partida): TareaGantt {
  const ahora = new Date();
  const manana = new Date(ahora);
  manana.setDate(ahora.getDate() + 1);

  return {
    id: partida.id,
    partidaId: partida.id,
    nombre: `${partida.codigo} - ${partida.descripcion}`,
    inicio: Timestamp.fromDate(ahora),
    termino: Timestamp.fromDate(manana),
    duracionDias: 1,
    predecesoras: [],
    avanceProgramado: 0,
    avanceReal: partida.avanceReal, // REGLA CRITICA: son el MISMO campo en dominio
    estado: 'pendiente',
  };
}

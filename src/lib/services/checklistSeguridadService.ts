import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { guardarSinColgarse, type ResultadoGuardado } from "@/lib/offline/cambiosPendientes";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import {
  construirEventosChecklist,
  evaluarChecklistSeguridad,
  sanearRespuestas,
  type EventoChecklistSeguridad,
  type RespuestasChecklist,
} from "@/lib/domain/obra/checklistSeguridad";

/**
 * Checklist de seguridad diario: proyectos/{proyectoId}/checklists_seguridad/{YYYY-MM-DD}.
 * Un documento por día y obra. Lo escribe el cliente (owner/editor, por la regla
 * genérica de subcolecciones del proyecto); es un registro, no bloquea ningún flujo.
 */
const ref = (proyectoId: string, fecha: string) =>
  doc(db, "proyectos", proyectoId, "checklists_seguridad", fecha);

export interface ChecklistGuardado {
  fecha: string;
  respuestas: RespuestasChecklist;
  responsableNombre?: string;
  hayAlerta?: boolean;
  eventos?: EventoChecklistSeguridad[];
}

export async function leerChecklistSeguridad(
  proyectoId: string,
  fecha: string,
): Promise<ChecklistGuardado | null> {
  const snap = await getDoc(ref(proyectoId, fecha));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    fecha,
    respuestas: (d.respuestas ?? {}) as RespuestasChecklist,
    responsableNombre: d.responsableNombre,
    hayAlerta: d.hayAlerta,
    eventos: (d.eventos ?? []) as EventoChecklistSeguridad[],
  };
}

export async function guardarChecklistSeguridad(
  proyectoId: string,
  fecha: string,
  respuestas: RespuestasChecklist,
  responsable: { uid: string; nombre: string },
): Promise<{ hayAlerta: boolean; resultado: ResultadoGuardado }> {
  const limpias = sanearRespuestas(respuestas);
  const r = evaluarChecklistSeguridad(limpias);
  const eventos = construirEventosChecklist(r, {
    fecha,
    responsableUid: responsable.uid,
    responsableNombre: responsable.nombre,
  });
  // Se guarda primero en el equipo (Firestore con caché persistente) y se
  // envía cuando hay señal: el checklist se hace al inicio de la jornada, a
  // menudo antes de que haya cobertura en la faena.
  //
  // `merge`: si sin señal no se pudo leer el checklist de hoy y otra persona
  // ya lo había llenado, sus respuestas a otros ítems no se borran (el mapa
  // `respuestas` se combina por ítem). Con señal el resultado es el mismo que
  // reemplazar, porque la pantalla parte de lo ya guardado.
  const escritura = setDoc(ref(proyectoId, fecha), {
    fecha,
    respuestas: limpias,
    hayAlerta: r.hayAlerta,
    completo: r.completo,
    noCumplen: r.noCumplen.length,
    eventos,
    responsableUid: responsable.uid,
    responsableNombre: responsable.nombre.slice(0, 120),
    actualizadoEn: serverTimestamp(),
  }, { merge: true });
  const resultado = await guardarSinColgarse(escritura, "El checklist de seguridad del día", (err) =>
    mensajeErrorUsuario(err, "Vuelve a guardarlo con señal."),
  );
  return { hayAlerta: r.hayAlerta, resultado };
}

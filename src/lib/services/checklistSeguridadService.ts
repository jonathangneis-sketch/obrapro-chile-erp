import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import {
  evaluarChecklistSeguridad,
  sanearRespuestas,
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
  };
}

export async function guardarChecklistSeguridad(
  proyectoId: string,
  fecha: string,
  respuestas: RespuestasChecklist,
  responsable: { uid: string; nombre: string },
): Promise<{ hayAlerta: boolean }> {
  const limpias = sanearRespuestas(respuestas);
  const r = evaluarChecklistSeguridad(limpias);
  await setDoc(ref(proyectoId, fecha), {
    fecha,
    respuestas: limpias,
    hayAlerta: r.hayAlerta,
    completo: r.completo,
    noCumplen: r.noCumplen.length,
    responsableUid: responsable.uid,
    responsableNombre: responsable.nombre.slice(0, 120),
    actualizadoEn: serverTimestamp(),
  });
  return { hayAlerta: r.hayAlerta };
}

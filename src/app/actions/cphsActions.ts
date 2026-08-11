"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { CPHSRegistro, CPHSActa } from "@/types/rrhh/compliance";

export async function createCPHSRegistroAction(idToken: string, data: Partial<CPHSRegistro>): Promise<string> {
  const decodedToken = await adminAuth().verifyIdToken(idToken);
  
  const docRef = await adminDb().collection("cphs_registro").add({
    ...data,
    fechaConstitucion: FieldValue.serverTimestamp(),
    estado: 'vigente'
  });
  
  return docRef.id;
}

export async function updateMiembroCursoAction(idToken: string, cphsId: string, miembroId: string, cursoData: any): Promise<void> {
  await adminAuth().verifyIdToken(idToken); // Validate auth

  const docRef = adminDb().collection("cphs_registro").doc(cphsId);
  const snapshot = await docRef.get();
  
  if (!snapshot.exists) return;

  const data = snapshot.data() as CPHSRegistro;
  const miembros = data.miembros.map(m => {
    if (m.id === miembroId) {
      return { ...m, cursoPrevencion: { ...m.cursoPrevencion, ...cursoData } };
    }
    return m;
  });

  await docRef.update({ miembros });
}

export async function createActaCPHSAction(idToken: string, cphsId: string, acta: Partial<CPHSActa>): Promise<string> {
  await adminAuth().verifyIdToken(idToken);
  
  const docRef = await adminDb().collection("cphs_actas").add({
    ...acta,
    cphsId,
    fechaReunion: FieldValue.serverTimestamp(),
  });
  
  return docRef.id;
}

export async function saveActaPDFAction(idToken: string, actaId: string, pdfUrl: string, hash: string): Promise<void> {
  await adminAuth().verifyIdToken(idToken);
  
  await adminDb().collection("cphs_actas").doc(actaId).update({
    actaPdfUrl: pdfUrl,
    hashActa: hash
  });
}

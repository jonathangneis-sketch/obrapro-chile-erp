"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { DenunciaKarin } from "@/types/rrhh/compliance";

export async function createDenunciaAction(idToken: string | null, data: Partial<DenunciaKarin>): Promise<string> {
  // Las denuncias pueden ser anónimas sin estar logueado. Si hay idToken, lo validamos.
  let registradoPor = 'anonimo';
  if (idToken) {
    try {
      const decoded = await adminAuth().verifyIdToken(idToken);
      registradoPor = decoded.uid;
    } catch (e) {
      // Si el token es inválido, asumimos anonimato o lanzamos error si no permite anónimo.
      if (!data.anonima) throw new Error("No autorizado");
    }
  }

  const tokenSeguimiento = 'KARIN-' + new Date().getFullYear() + '-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  
  await adminDb().collection("denuncias_karin").add({
    ...data,
    tokenSeguimiento,
    estadoPublico: 'recibida',
    estado: 'ingresada',
    fechaDenuncia: FieldValue.serverTimestamp(),
    registradoPor: data.anonima ? 'auto' : registradoPor
  });
  
  return tokenSeguimiento;
}

export async function updateEstadoDenunciaAction(idToken: string, denunciaId: string, nuevoEstado: string, medidasResguardo?: string) {
  if (!idToken) throw new Error("No autorizado: Falta token de autenticación.");
  
  // Verificación de administrador (simplificada)
  const decodedToken = await adminAuth().verifyIdToken(idToken);
  
  let estadoPublico = 'recibida';
  if (nuevoEstado === 'en_investigacion' || nuevoEstado === 'medidas_resguardo' || nuevoEstado === 'derivada_dt') {
    estadoPublico = 'en_investigacion';
  } else if (nuevoEstado === 'resuelta') {
    estadoPublico = 'resuelta';
  }

  const updates: any = {
    estado: nuevoEstado,
    estadoPublico
  };

  if (medidasResguardo) {
    updates.medidasResguardo = medidasResguardo;
  }

  if (nuevoEstado === 'resuelta') {
    updates.fechaResolucion = FieldValue.serverTimestamp();
  }

  await adminDb().collection("denuncias_karin").doc(denunciaId).update(updates);
}

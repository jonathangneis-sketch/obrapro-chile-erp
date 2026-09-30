"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { CPHSRegistro, CPHSActa } from "@/types/rrhh/compliance";

/**
 * ⚠ CORREGIDO 2026-09-16 — auditoría de seguridad: las 4 funciones de este
 * archivo verificaban que el `idToken` fuera válido, pero nunca comprobaban
 * que el CPHS/acta que se leía o modificaba perteneciera a la organización
 * del token (IDOR clásico) — cualquier usuario autenticado de CUALQUIER
 * organización podía pasar el `cphsId`/`actaId` de otra empresa y leer o
 * editar sus datos de comité paritario. Nota: al momento de este fix, la
 * pantalla real (`dashboard/rrhh/cphs/page.tsx`) usa `CPHSRepo` (SDK
 * cliente) y no llama a estas Server Actions — quedan sin ruta de acceso
 * hoy, pero se corrigen igual por si se conectan más adelante.
 *
 * `CPHSRegistro.organizacionId` (con esa grafía, sin "z" — ver auditoría de
 * convenciones de tenancy) es el campo real del tipo; se compara tal cual.
 */

async function resolverOrgId(idToken: string): Promise<string> {
  const decodedToken = await adminAuth().verifyIdToken(idToken);
  const orgId = decodedToken.organizationId as string | undefined;
  if (!orgId) throw new Error("Tu cuenta no tiene una organización activa.");
  return orgId;
}

export async function createCPHSRegistroAction(idToken: string, data: Partial<CPHSRegistro>): Promise<string> {
  const orgId = await resolverOrgId(idToken);

  const docRef = await adminDb().collection("cphs_registro").add({
    ...data,
    // La organización SIEMPRE se toma del token verificado, nunca de `data`
    // (que viene del cliente) — evita crear un registro a nombre de otra
    // organización pasando `organizacionId` distinto en el payload.
    organizationId: orgId,
    organizacionId: orgId,
    fechaConstitucion: FieldValue.serverTimestamp(),
    estado: 'vigente'
  });

  return docRef.id;
}

export async function updateMiembroCursoAction(idToken: string, cphsId: string, miembroId: string, cursoData: any): Promise<void> {
  const orgId = await resolverOrgId(idToken);

  const docRef = adminDb().collection("cphs_registro").doc(cphsId);
  const snapshot = await docRef.get();

  if (!snapshot.exists) return;

  const data = snapshot.data() as CPHSRegistro;
  if (data.organizacionId !== orgId) {
    throw new Error("Este comité paritario no pertenece a tu organización.");
  }

  const miembros = data.miembros.map(m => {
    if (m.id === miembroId) {
      return { ...m, cursoPrevencion: { ...m.cursoPrevencion, ...cursoData } };
    }
    return m;
  });

  await docRef.update({ miembros });
}

export async function createActaCPHSAction(idToken: string, cphsId: string, acta: Partial<CPHSActa>): Promise<string> {
  const orgId = await resolverOrgId(idToken);

  const cphsSnap = await adminDb().collection("cphs_registro").doc(cphsId).get();
  if (!cphsSnap.exists || (cphsSnap.data() as CPHSRegistro).organizacionId !== orgId) {
    throw new Error("Este comité paritario no pertenece a tu organización.");
  }

  const docRef = await adminDb().collection("cphs_actas").add({
    ...acta,
    cphsId,
    organizationId: orgId,
    organizacionId: orgId,
    fechaReunion: FieldValue.serverTimestamp(),
  });

  return docRef.id;
}

export async function saveActaPDFAction(idToken: string, actaId: string, pdfUrl: string, hash: string): Promise<void> {
  const orgId = await resolverOrgId(idToken);

  const actaRef = adminDb().collection("cphs_actas").doc(actaId);
  const actaSnap = await actaRef.get();
  if (!actaSnap.exists || (actaSnap.data() as CPHSActa).organizacionId !== orgId) {
    throw new Error("Esta acta no pertenece a tu organización.");
  }

  await actaRef.update({
    actaPdfUrl: pdfUrl,
    hashActa: hash
  });
}

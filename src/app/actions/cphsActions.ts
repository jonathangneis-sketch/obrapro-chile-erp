"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { FieldValue } from "firebase-admin/firestore";
import type { CPHSRegistro, CPHSActa } from "@/types/rrhh/compliance";
import { denyIfSinEscritura } from "@/lib/auth/apiAuth";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";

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

async function resolverOrgId(idToken: string, escritura = false): Promise<string> {
  if (!idToken) throw new Error("No autorizado: falta token de autenticación.");
  const decodedToken = await verificarIdToken(idToken);
  if (decodedToken.portal === true) {
    throw new Error("Esta sección no está disponible para cuentas del portal.");
  }
  if (esSesionAnonima(decodedToken)) throw new Error(MENSAJE_SESION_ANONIMA);
  const orgId = decodedToken.organizationId as string | undefined;
  if (!orgId) throw new Error("Tu cuenta no tiene una organización activa.");
  if (escritura && decodedToken.role === "lector") {
    throw new Error("No autorizado: tu rol es de solo lectura.");
  }
  // El comité paritario es de Recursos Humanos: mismos roles que la pantalla.
  if (
    escritura &&
    denyIfSinEscritura(
      {
        role: decodedToken.role as string | undefined,
        rolAplicacion: decodedToken.rolAplicacion as string | undefined,
        organizationId: orgId,
      },
      "rrhh",
    )
  ) {
    throw new Error("No autorizado: tu rol no puede modificar el comité paritario.");
  }
  return orgId;
}

const txt = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/** Lista blanca de los campos editables de un curso de prevención. */
function sanearCurso(c: unknown): Record<string, unknown> {
  const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof o.realizado === "boolean") out.realizado = o.realizado;
  if (o.fechaCurso !== undefined && o.fechaCurso !== null) out.fechaCurso = o.fechaCurso;
  if (typeof o.entidadCapacitadora === "string") out.entidadCapacitadora = txt(o.entidadCapacitadora, 200);
  if (typeof o.horasAprobadas === "number" && Number.isFinite(o.horasAprobadas) && o.horasAprobadas >= 0 && o.horasAprobadas <= 1000) {
    out.horasAprobadas = o.horasAprobadas;
  }
  if (typeof o.certificadoUrl === "string") out.certificadoUrl = txt(o.certificadoUrl, 2048);
  return out;
}

const ROLES_CPHS = ["presidente", "secretario", "representante_empresa", "representante_trabajadores"];
const TIPOS_MIEMBRO = ["titular", "suplente"];

function sanearMiembros(m: unknown): CPHSRegistro["miembros"] {
  if (!Array.isArray(m)) return [];
  return m.slice(0, 50).map((x) => {
    const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    return {
      id: txt(o.id, 100),
      trabajadorId: txt(o.trabajadorId, 100),
      nombre: txt(o.nombre, 200),
      rut: txt(o.rut, 20),
      rol: (ROLES_CPHS.includes(o.rol as string) ? o.rol : "representante_trabajadores") as CPHSRegistro["miembros"][number]["rol"],
      tipo: (TIPOS_MIEMBRO.includes(o.tipo as string) ? o.tipo : "titular") as CPHSRegistro["miembros"][number]["tipo"],
      cursoPrevencion: { realizado: false, ...sanearCurso(o.cursoPrevencion) },
    } as CPHSRegistro["miembros"][number];
  });
}

export async function createCPHSRegistroAction(idToken: string, data: Partial<CPHSRegistro>): Promise<string> {
  const orgId = await resolverOrgId(idToken, true);

  // Lista blanca: antes `...data` dejaba al cliente fijar cualquier campo.
  const docRef = await adminDb().collection("cphs_registro").add({
    proyectoId: txt(data?.proyectoId, 100),
    miembros: sanearMiembros(data?.miembros),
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

export async function updateMiembroCursoAction(idToken: string, cphsId: string, miembroId: string, cursoData: unknown): Promise<void> {
  const orgId = await resolverOrgId(idToken, true);

  const docRef = adminDb().collection("cphs_registro").doc(cphsId);
  const snapshot = await docRef.get();

  if (!snapshot.exists) return;

  const data = snapshot.data() as CPHSRegistro;
  if (data.organizacionId !== orgId) {
    throw new Error("Este comité paritario no pertenece a tu organización.");
  }

  const miembros = data.miembros.map(m => {
    if (m.id === miembroId) {
      return { ...m, cursoPrevencion: { ...m.cursoPrevencion, ...sanearCurso(cursoData) } };
    }
    return m;
  });

  await docRef.update({ miembros });
}

export async function createActaCPHSAction(idToken: string, cphsId: string, acta: Partial<CPHSActa>): Promise<string> {
  const orgId = await resolverOrgId(idToken, true);

  const cphsSnap = await adminDb().collection("cphs_registro").doc(cphsId).get();
  if (!cphsSnap.exists || (cphsSnap.data() as CPHSRegistro).organizacionId !== orgId) {
    throw new Error("Este comité paritario no pertenece a tu organización.");
  }

  const docRef = await adminDb().collection("cphs_actas").add({
    tipo: acta?.tipo === "extraordinaria" ? "extraordinaria" : "ordinaria",
    asistentesIds: Array.isArray(acta?.asistentesIds)
      ? acta.asistentesIds.filter((i): i is string => typeof i === "string").slice(0, 100).map((i) => i.slice(0, 100))
      : [],
    temasTratados: Array.isArray(acta?.temasTratados)
      ? acta.temasTratados.filter((i): i is string => typeof i === "string").slice(0, 100).map((i) => i.slice(0, 1000))
      : [],
    acuerdos: Array.isArray(acta?.acuerdos)
      ? acta.acuerdos.slice(0, 100).map((a) => ({
          id: txt(a?.id, 100),
          descripcion: txt(a?.descripcion, 1000),
          responsableId: txt(a?.responsableId, 100),
          fechaPlazo: a?.fechaPlazo ?? null,
          estado: a?.estado === "cumplido" ? "cumplido" : "pendiente",
        }))
      : [],
    cphsId,
    organizationId: orgId,
    organizacionId: orgId,
    fechaReunion: FieldValue.serverTimestamp(),
  });

  return docRef.id;
}

export async function saveActaPDFAction(idToken: string, actaId: string, pdfUrl: string, hash: string): Promise<void> {
  const orgId = await resolverOrgId(idToken, true);

  const urlLimpia = txt(pdfUrl, 2048);
  if (!/^https:\/\//i.test(urlLimpia)) {
    throw new Error("La URL del acta PDF debe ser https.");
  }
  const hashLimpio = txt(hash, 128);
  if (!hashLimpio) {
    throw new Error("El hash del acta es obligatorio.");
  }

  const actaRef = adminDb().collection("cphs_actas").doc(actaId);
  const actaSnap = await actaRef.get();
  if (!actaSnap.exists || (actaSnap.data() as CPHSActa).organizacionId !== orgId) {
    throw new Error("Esta acta no pertenece a tu organización.");
  }

  await actaRef.update({
    actaPdfUrl: urlLimpia,
    hashActa: hashLimpio
  });
}

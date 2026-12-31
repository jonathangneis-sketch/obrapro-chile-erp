"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import { sinUndefined } from "@/lib/utils/firestoreData";
import type { 
  EtapaLicitacion, 
  TareaLicitacion, 
  ForoPregunta, 
  GarantiaLicitacion, 
  PagoTracking,
  EstudioOferta,
} from "@/lib/stores/useLicitacionesStore";
import type { Requisito, RequisitoExperiencia } from "@/lib/domain/licitaciones/estudio";
import { SUBCOL_ANALISIS } from "@/lib/domain/licitaciones/analisisBasesOrg";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import type { RolObrasPro } from "@/types/core";

/** Lectura de seguimiento y análisis: los roles de `PERMISSIONS.licitaciones` (un dueño con token antiguo es SUPER_ADMIN). */
function puedeVerLicitaciones(token: Record<string, unknown>): boolean {
  const rol =
    (typeof token.rolAplicacion === "string" && token.rolAplicacion) ||
    (token.role === "owner" ? "SUPER_ADMIN" : "");
  return PERMISSIONS.licitaciones.includes(rol as RolObrasPro);
}

export interface SeguimientoLicitacion {
  etapaLocal?: EtapaLicitacion;
  tareas?: TareaLicitacion[];
  foro?: ForoPregunta[];
  garantias?: GarantiaLicitacion[];
  pagos?: PagoTracking[];
  notasInternas?: string;
  estudioOferta?: EstudioOferta;
  preparacion?: Requisito[];
  experiencia?: RequisitoExperiencia;
  responsableTecnico?: string;
  responsableEconomico?: string;
  responsableLegal?: string;
  updatedAt?: string;
}

/**
 * Obtiene todo el seguimiento privado de las licitaciones para la organización actual.
 * Retorna un diccionario: { [licitacionId]: SeguimientoLicitacion }
 */
export async function getSeguimientos(idToken: string) {
  try {
    if (!idToken) return { success: false, data: {} };
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true || esSesionAnonima(decodedToken)) {
      return { success: false, data: {} };
    }
    const orgId = decodedToken.organizationId as string | undefined;
    
    if (!orgId) {
      return { success: false, data: {} };
    }
    // Estudio de la oferta y notas internas: solo el equipo de licitaciones.
    if (!puedeVerLicitaciones(decodedToken)) {
      return { success: false, data: {} };
    }

    const snapshot = await adminDb()
      .collection("organizaciones")
      .doc(orgId)
      .collection("oportunidades_seguimiento")
      .get();

    const data: Record<string, SeguimientoLicitacion> = {};
    snapshot.docs.forEach((doc) => {
      data[doc.id] = doc.data() as SeguimientoLicitacion;
    });

    return { success: true, data };
  } catch (error) {
    console.error("Error getSeguimientos:", error);
    return { success: false, data: {} };
  }
}

/**
 * Análisis de bases con IA de la organización (SEC-04): lo escribe
 * `/api/licitaciones/analizar-bases` en
 * `organizaciones/{org}/analisis_licitaciones/{licitacionId}`. Se devuelve sin
 * `textoBases` (solo sirve para el análisis y pesa mucho).
 * Retorna un diccionario: { [licitacionId]: AnalisisBasesOrg }
 */
export interface AnalisisBasesOrg {
  basesExtraidas?: boolean;
  resumenIA?: string;
  redFlags?: string[];
  habilitantes?: unknown[];
  criteriosEvaluacion?: unknown[];
  analisisIA?: unknown;
}

export async function getAnalisisBases(idToken: string) {
  try {
    if (!idToken) return { success: false, data: {} as Record<string, AnalisisBasesOrg> };
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true || esSesionAnonima(decodedToken)) {
      return { success: false, data: {} as Record<string, AnalisisBasesOrg> };
    }
    const orgId = decodedToken.organizationId as string | undefined;
    if (!orgId) {
      return { success: false, data: {} as Record<string, AnalisisBasesOrg> };
    }
    if (!puedeVerLicitaciones(decodedToken)) {
      return { success: false, data: {} as Record<string, AnalisisBasesOrg> };
    }

    const snapshot = await adminDb()
      .collection("organizaciones")
      .doc(orgId)
      .collection(SUBCOL_ANALISIS)
      .get();

    const data: Record<string, AnalisisBasesOrg> = {};
    snapshot.docs.forEach((doc) => {
      const d = doc.data();
      data[doc.id] = {
        basesExtraidas: d.basesExtraidas === true,
        resumenIA: d.resumenIA,
        redFlags: d.redFlags,
        habilitantes: d.habilitantes,
        criteriosEvaluacion: d.criteriosEvaluacion,
        analisisIA: d.analisisIA,
      };
    });
    return { success: true, data };
  } catch (error) {
    console.error("Error getAnalisisBases:", error);
    return { success: false, data: {} as Record<string, AnalisisBasesOrg> };
  }
}

const CAMPOS_SEGUIMIENTO = [
  "etapaLocal", "tareas", "foro", "garantias", "pagos", "notasInternas",
  "estudioOferta", "preparacion", "experiencia",
  "responsableTecnico", "responsableEconomico", "responsableLegal",
] as const;

/** Lista blanca: descarta cualquier campo que no sea de seguimiento (p. ej. proyectoRefId). */
function soloCamposPermitidos(datos: Partial<SeguimientoLicitacion>): Partial<SeguimientoLicitacion> {
  const out: Record<string, unknown> = {};
  const src = (datos && typeof datos === "object" ? datos : {}) as Record<string, unknown>;
  for (const k of CAMPOS_SEGUIMIENTO) {
    if (src[k] !== undefined) out[k] = src[k];
  }
  if (typeof out.notasInternas === "string") out.notasInternas = out.notasInternas.slice(0, 20000);
  return out as Partial<SeguimientoLicitacion>;
}

/**
 * Guarda o actualiza (upsert) datos del seguimiento privado de una licitación.
 */
export async function upsertSeguimiento({
  idToken,
  licitacionId,
  datos,
}: {
  idToken: string;
  licitacionId: string;
  datos: Partial<SeguimientoLicitacion>;
}) {
  try {
    if (!idToken) {
      return { success: false, error: "No autorizado: falta token de autenticación." };
    }
    const decodedToken = await verificarIdToken(idToken);
    if (decodedToken.portal === true) {
      return { success: false, error: "Esta sección no está disponible para cuentas del portal." };
    }
    if (esSesionAnonima(decodedToken)) return { success: false, error: MENSAJE_SESION_ANONIMA };
    const orgId = decodedToken.organizationId as string | undefined;
    
    if (!orgId) {
      return { success: false, error: "Token sin organizationId." };
    }
    if (decodedToken.role === "lector") {
      return { success: false, error: "No autorizado: tu rol es de solo lectura." };
    }
    // El seguimiento mueve etapas, garantías y pagos de una licitación: es del mismo
    // equipo que ve la pantalla (`PERMISSIONS.licitaciones`). Antes bastaba con no ser
    // lector, así que un bodeguero o un jefe de terreno podía invocar la acción a mano.
    if (!PERMISSIONS.licitaciones.includes(decodedToken.rolAplicacion as RolObrasPro)) {
      return { success: false, error: "No autorizado: tu rol no gestiona licitaciones." };
    }
    if (typeof licitacionId !== "string" || !licitacionId.trim() || licitacionId.length > 200 || licitacionId.includes("/")) {
      return { success: false, error: "Licitación inválida." };
    }

    const docRef = adminDb()
      .collection("organizaciones")
      .doc(orgId)
      .collection("oportunidades_seguimiento")
      .doc(licitacionId);

    // Guardar con merge para no sobreescribir otros campos (como si solo mandamos etapaLocal)
    // Firestore (Admin) lanza con `undefined`: los responsables sin asignar
    // hacían fallar TODO guardado de seguimiento (y el error se tragaba).
    await docRef.set(sinUndefined({
      ...soloCamposPermitidos(datos),
      updatedAt: new Date().toISOString()
    }), { merge: true });

    return { success: true };
  } catch (error: unknown) {
    console.error("Error upsertSeguimiento:", error);
    return { success: false, error: mensajeErrorUsuario(error, "No se pudo guardar el seguimiento.") };
  }
}

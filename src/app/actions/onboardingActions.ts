"use server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import { orgPersonalId } from "@/types/organizacion";

interface OnboardingPayload {
  nombreOrg: string;
  actor: "persona_natural" | "empresa" | null;
  rol: "disenio" | "ejecucion" | null;
  volumen: "1-2" | "3-15" | "15+" | null;
  planKey: string;
  /** Casilla de Términos y Privacidad marcada en el asistente. */
  aceptaTerminos?: boolean;
  versionTerminos?: string;
}

class YaTieneEmpresaError extends Error {
  constructor() {
    super("Tu cuenta ya pertenece a una empresa en ObraPro. Entra al panel para seguir trabajando en ella.");
  }
}

/**
 * La organización personal (`org_{uid}`) ya existe y tiene a otras personas,
 * pero quien llama ya no es su dueño: fue expulsado o bajado de rol. Volver a
 * pasar por el asistente no puede devolverle el rol de dueño.
 */
class SinPermisoSobreEmpresaError extends Error {
  constructor() {
    super(
      "Ya no eres dueño de esta empresa en ObraPro. Pide a un administrador que te invite de nuevo.",
    );
  }
}

const ACTORES = ["persona_natural", "empresa"];
const ROLES_PERFIL = ["disenio", "ejecucion"];
const VOLUMENES = ["1-2", "3-15", "15+"];

/**
 * Server Action para procesar el onboarding de un nuevo usuario.
 * Escribe en las colecciones "organizaciones" y "usuarios" usando adminDb,
 * protegiendo las mutaciones del cliente.
 */
export async function createWorkspaceAction(
  idToken: string,
  payload: OnboardingPayload,
) {
  if (!idToken) throw new Error("No autorizado: Falta token de autenticación.");
  if (typeof payload?.nombreOrg !== "string" || !payload.nombreOrg.trim())
    throw new Error("El nombre de la organización es obligatorio.");

  // Lista blanca: el server action es invocable con cualquier payload.
  const nombreOrg = payload.nombreOrg.trim().slice(0, 200);
  const actor = ACTORES.includes(payload.actor as string) ? payload.actor : null;
  const rolPerfil = ROLES_PERFIL.includes(payload.rol as string) ? payload.rol : null;
  const volumen = VOLUMENES.includes(payload.volumen as string) ? payload.volumen : null;
  const planKey = typeof payload.planKey === "string" ? payload.planKey.trim().slice(0, 50) : "";

  try {
    // 1. Verificar el token y extraer UID de forma segura en el servidor (con verificación de revocación)
    const decodedToken = await adminAuth().verifyIdToken(idToken, true);
    const uid = decodedToken.uid;
    if (esSesionAnonima(decodedToken)) {
      throw new Error(MENSAJE_SESION_ANONIMA);
    }
    if (decodedToken.portal === true) {
      throw new Error("Esta sección no está disponible para cuentas del portal.");
    }
    if (decodedToken.role === "lector") {
      throw new Error("No autorizado: tu rol es de solo lectura.");
    }

    const orgId = orgPersonalId(uid);
    const db = adminDb();

    // Quien ya pertenece a otra empresa no se cambia a una nueva desde aquí:
    // antes el asistente se podía abrir por URL y sobrescribía la empresa activa
    // del perfil, dejando a la persona fuera de la suya sin aviso.
    const perfilActual = await db.collection("usuarios").doc(uid).get();
    const orgActual = perfilActual.exists
      ? (perfilActual.data()?.organizationId as string | undefined)
      : undefined;
    if (orgActual && orgActual !== orgId) {
      const orgActualSnap = await db.collection("organizaciones").doc(orgActual).get();
      const miembrosActual = (orgActualSnap.data()?.members ?? {}) as Record<string, string>;
      if (orgActualSnap.exists && miembrosActual[uid]) {
        throw new YaTieneEmpresaError();
      }
    }

    // 2. Ejecutar las mutaciones en un batch atómico
    const batch = db.batch();

    // Referencias
    const orgRef = db.collection("organizaciones").doc(orgId);
    const userRef = db.collection("usuarios").doc(uid);

    /**
     * Documento de organización — **`merge: true`, siempre**.
     *
     * ⚠ Fix (oct-2026): antes era `batch.set(orgRef, {...})` SIN merge, que en
     * Firestore **reemplaza el documento completo**. El caso real que lo
     * dispara: el usuario se registra en `/login` (donde se guardan `rut` y
     * `tipoCuenta`), y después pasa por `/onboarding`. Al escribir sin merge,
     * el RUT de la empresa desaparecía.
     *
     * No es un campo cualquiera: el RUT de la organización es lo que exige el
     * SII para emitir DTE. Perderlo en el alta significa que la constructora
     * queda sin poder facturar y sin forma de recuperarlo sola.
     *
     * `members` además debe acumular: escribir `{[uid]: "owner"}` a secas
     * borraría a cualquier otro miembro si la organización ya fuera compartida.
     */
    const orgPrevia = await orgRef.get();
    const datosPrevios = orgPrevia.exists
      ? (orgPrevia.data() as Record<string, unknown>)
      : {};

    // El asistente solo puede (re)escribir la organización personal si quien
    // llama sigue siendo su dueño. Antes, un fundador expulsado (o bajado a
    // editor) volvía a abrir el asistente y quedaba como "owner" otra vez,
    // con poder para expulsar a los demás dueños.
    const miembrosPrevios = (datosPrevios.members as Record<string, string> | undefined) ?? {};
    const hayOtrosMiembros = Object.keys(miembrosPrevios).some((m) => m !== uid);
    if (orgPrevia.exists && hayOtrosMiembros && miembrosPrevios[uid] !== "owner") {
      throw new SinPermisoSobreEmpresaError();
    }

    batch.set(
      orgRef,
      {
        ...datosPrevios,
        id: orgId,
        nombre: nombreOrg,
        members: {
          ...((datosPrevios.members as Record<string, string>) ?? {}),
          [uid]: "owner",
        },
        creadoPor: datosPrevios.creadoPor ?? uid,
        creadoEn: datosPrevios.creadoEn ?? new Date().toISOString(),
        completadoEn: new Date().toISOString(),
        perfil: {
          ...((datosPrevios.perfil as Record<string, unknown>) ?? {}),
          actor,
          rol: rolPerfil,
          volumen,
          planSugerido: planKey,
        },
        ...(payload.aceptaTerminos === true
          ? {
              consentimientoTerminos: {
                version:
                  typeof payload.versionTerminos === "string"
                    ? payload.versionTerminos.slice(0, 20)
                    : "sin-version",
                aceptadoEn: new Date().toISOString(),
                aceptadoPor: uid,
              },
            }
          : {}),
      },
      { merge: true },
    );

    // Documento de usuario
    batch.set(
      userRef,
      {
        organizationId: orgId,
        role: "SUPER_ADMIN",
        perfil: {
          actor,
          rol: rolPerfil,
          volumen,
        },
      },
      { merge: true },
    );

    // Ejecutar lote
    await batch.commit();

    return { success: true, orgId };
  } catch (error) {
    if (error instanceof YaTieneEmpresaError || error instanceof SinPermisoSobreEmpresaError)
      throw new Error(error.message);
    console.error("[createWorkspaceAction] Error al crear workspace:", error);
    throw new Error("Fallo interno al crear el espacio de trabajo.");
  }
}

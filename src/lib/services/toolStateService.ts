import { doc, setDoc, getDoc, collection } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { type User } from "firebase/auth";

export interface ToolStatePayload {
  projectId: string;
  toolType: "cuadro_cargas_sec" | "ridda" | "memoria_gas" | "memoria_sanitaria";
  data: Record<string, unknown>;
}

/**
 * Resuelve el organizationId del usuario de forma robusta:
 * 1. Intenta desde el claim del token (rápido).
 * 2. Si el claim no existe (token recién emitido o expirado), fuerza
 *    un refresh del token y reintenta.
 * 3. Si aún no hay claim, lee el doc de Firestore /users/{uid} como fallback.
 */
async function resolveOrgId(user: User): Promise<string> {
  // Intento 1: token cacheado
  let tokenResult = await user.getIdTokenResult(false);
  let organizationId = tokenResult.claims.organizationId as string | undefined;

  // Intento 2: forzar refresh si el claim está vacío
  if (!organizationId) {
    tokenResult = await user.getIdTokenResult(true);
    organizationId = tokenResult.claims.organizationId as string | undefined;
  }

  // Intento 3: fallback al documento /users/{uid} en Firestore
  if (!organizationId) {
    const userSnap = await getDoc(doc(db, "usuarios", user.uid));
    organizationId = userSnap.data()?.organizationId as string | undefined;
  }

  if (!organizationId) {
    throw new Error(
      "Sin organización: el usuario no tiene un organizationId asociado.",
    );
  }

  return organizationId;
}

export async function saveToolState(payload: ToolStatePayload) {
  const user = auth.currentUser;
  if (!user) throw new Error("Usuario no autenticado");

  const organizationId = await resolveOrgId(user);

  const docRef = doc(
    db,
    "proyectos",
    payload.projectId,
    "herramientas",
    payload.toolType,
  );

  await setDoc(
    docRef,
    {
      ...payload.data,
      organizationId,
      projectId: payload.projectId,
      toolType: payload.toolType,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    },
    { merge: true },
  );
}

export async function getToolState(projectId: string, toolType: string) {
  const docRef = doc(db, "proyectos", projectId, "herramientas", toolType);
  const snapshot = await getDoc(docRef);

  if (snapshot.exists()) {
    return snapshot.data();
  }
  return null;
}

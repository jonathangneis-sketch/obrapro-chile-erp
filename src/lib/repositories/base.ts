import { type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  getDoc,
  query,
  where,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface SecurityContext {
  userId: string;
  organizationId: string;
  role: string;
  projectScope?: string[];
}

/**
 * Resuelve el SecurityContext del tenant activo.
 * Extrae claims críticos: organizationId, role y projectScope.
 */
export async function getSecurityContext(user: User): Promise<SecurityContext> {
  let orgId = "";
  let role = "viewer";
  let projectScope: string[] | undefined = undefined;

  try {
    const tokenResult = await user.getIdTokenResult();
    orgId = (tokenResult.claims.organizationId as string) || "";
    role = (tokenResult.claims.role as string) || "viewer";
    projectScope = tokenResult.claims.projectScope as string[] | undefined;
  } catch (e) {
    console.warn("Error reading claims", e);
  }

  // Fallback transitorio si no hay claim de org (durante onboarding)
  if (!orgId) {
    const userDoc = await getDoc(doc(db, "usuarios", user.uid));
    if (!userDoc.exists())
      throw new Error(
        "CRITICAL: User document not found. Complete onboarding.",
      );
    const data = userDoc.data();
    orgId = data?.organizationId as string;
    role = (data?.role as string) || "viewer";
    if (!orgId) throw new Error("CRITICAL: No organizationId resolved.");
  }

  return { userId: user.uid, organizationId: orgId, role, projectScope };
}

/**
 * Helper legacy (compatibilidad hacia atrás) para obtener solo el orgId.
 */
export async function getOrganizationId(user: User): Promise<string> {
  const ctx = await getSecurityContext(user);
  return ctx.organizationId;
}

/**
 * Wrapper de conveniencia: resuelve auth.currentUser y retorna el SecurityContext.
 * Usar en repositorios cliente-side para evitar importar `auth` directamente.
 */
export async function getContextFromCurrentUser(): Promise<SecurityContext> {
  const user = auth.currentUser;
  if (!user) throw new Error("CRITICAL: No authenticated user.");
  return getSecurityContext(user);
}

/**
 * Genera un registro de auditoría inmutable.
 */
async function recordAudit(
  context: SecurityContext,
  action: "CREATE" | "UPDATE" | "DELETE",
  collectionName: string,
  docId: string,
  payload: Record<string, unknown> | null,
  previousData?: Record<string, unknown> | null,
) {
  const auditRef = doc(collection(db, "audit_logs"));
  await setDoc(auditRef, {
    organizationId: context.organizationId,
    userId: context.userId,
    action,
    collection: collectionName,
    documentId: docId,
    payload: action === "DELETE" ? null : payload,
    previousData: previousData || null,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Valida si el usuario tiene permiso sobre un proyecto en particular.
 */
function validateProjectScope(context: SecurityContext, projectId?: string) {
  if (!projectId) return; // Operación global
  if (context.role === "admin") return; // Admin ve todo
  if (context.projectScope && !context.projectScope.includes(projectId)) {
    throw new Error(
      `SECURITY EXCEPTION: User lacks scope for project ${projectId}`,
    );
  }
}

/**
 * Operación Base: CREATE
 */
export async function createDocument<T extends { id?: string }>(
  collectionName: string,
  data: Omit<T, "organizationId" | "createdAt" | "updatedAt">,
  customId?: string,
  projectIdScope?: string,
) {
  const user = auth.currentUser;
  if (!user) throw new Error("CRITICAL: No authenticated user.");

  const context = await getSecurityContext(user);
  if (projectIdScope) validateProjectScope(context, projectIdScope);

  const docRef = customId
    ? doc(db, collectionName, customId)
    : doc(collection(db, collectionName));

  const payload = {
    ...data,
    organizationId: context.organizationId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await setDoc(docRef, payload);
  await recordAudit(context, "CREATE", collectionName, docRef.id, payload);

  return { id: docRef.id, ...payload };
}

/**
 * Operación Base: GET ALL (con filtrado multi-tenant estricto)
 */
export async function getOrganizationDocuments<T>(
  collectionName: string,
  projectIdScope?: string,
) {
  const user = auth.currentUser;
  if (!user) throw new Error("CRITICAL: No authenticated user.");

  const context = await getSecurityContext(user);
  if (projectIdScope) validateProjectScope(context, projectIdScope);

  const constraints = [where("organizationId", "==", context.organizationId)];
  if (projectIdScope) {
    constraints.push(where("proyectoId", "==", projectIdScope)); // Asumiendo convención 'proyectoId'
  }

  const q = query(collection(db, collectionName), ...constraints);
  const snapshot = await getDocs(q);

  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as (T & {
    id: string;
  })[];
}

/**
 * Operación Base: UPDATE
 */
export async function updateDocument<T>(
  collectionName: string,
  docId: string,
  data: Partial<T>,
  projectIdScope?: string,
) {
  const user = auth.currentUser;
  if (!user) throw new Error("CRITICAL: No authenticated user.");

  const context = await getSecurityContext(user);
  if (projectIdScope) validateProjectScope(context, projectIdScope);

  // 1. Obtener doc anterior para auditoría y validación tenant
  const docRef = doc(db, collectionName, docId);
  const snapshot = await getDoc(docRef);
  if (!snapshot.exists()) throw new Error("Document not found");

  const previousData = snapshot.data();
  if (previousData.organizationId !== context.organizationId) {
    throw new Error("SECURITY EXCEPTION: Cross-tenant update attempt blocked.");
  }

  const updatePayload = {
    ...data,
    updatedAt: new Date().toISOString(),
  };

  await updateDoc(docRef, updatePayload);
  await recordAudit(
    context,
    "UPDATE",
    collectionName,
    docId,
    updatePayload,
    previousData,
  );
}

/**
 * Operación Base: DELETE
 */
export async function deleteDocument(
  collectionName: string,
  docId: string,
  projectIdScope?: string,
) {
  const user = auth.currentUser;
  if (!user) throw new Error("CRITICAL: No authenticated user.");

  const context = await getSecurityContext(user);
  if (projectIdScope) validateProjectScope(context, projectIdScope);

  const docRef = doc(db, collectionName, docId);
  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) return;

  const previousData = snapshot.data();
  if (previousData.organizationId !== context.organizationId) {
    throw new Error("SECURITY EXCEPTION: Cross-tenant delete attempt blocked.");
  }

  await deleteDoc(docRef);
  await recordAudit(
    context,
    "DELETE",
    collectionName,
    docId,
    null,
    previousData,
  );
}

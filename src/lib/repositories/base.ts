import { getAuth, type User } from 'firebase/auth';
import { collection, doc, setDoc, getDocs, getDoc, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/**
 * Resuelve el organizationId del tenant activo.
 *
 * FUENTE CANÓNICA: el custom claim `organizationId` del JWT — exactamente lo que
 * las Firestore Rules v2 verifican. Usarlo aquí garantiza que el cliente nunca
 * intente escribir/leer una org que las reglas rechazarían, y evita una lectura
 * extra a Firestore por operación.
 *
 * FALLBACK (legacy): el documento users/{uid}, para sesiones que aún no tienen
 * el claim seteado. AuthContext lo sincroniza al login, así que es transitorio.
 */
export async function getOrganizationId(user: User): Promise<string> {
  // 1. Claim (fuente de verdad de la capa de seguridad).
  try {
    const tokenResult = await user.getIdTokenResult();
    const claimOrg = tokenResult.claims.organizationId as string | undefined;
    if (claimOrg) return claimOrg;
  } catch {
    // Sigue al fallback.
  }

  // 2. Fallback: documento users/{uid}.
  const userDoc = await getDoc(doc(db, 'users', user.uid));
  if (!userDoc.exists()) {
    throw new Error('CRITICAL: User document not found. Complete onboarding first.');
  }
  const orgId = userDoc.data()?.organizationId as string | undefined;
  if (!orgId) {
    throw new Error('CRITICAL: No organizationId resolved (claim ni users doc). Complete onboarding first.');
  }
  return orgId;
}

export async function createDocument<T extends { id?: string }>(
  collectionName: string,
  data: Omit<T, 'organizationId' | 'createdAt' | 'updatedAt'>,
  customId?: string
) {
  const auth = getAuth();
  const user = auth.currentUser;

  if (!user) throw new Error('CRITICAL: No authenticated user.');

  const orgId = await getOrganizationId(user);
  const docRef = customId ? doc(db, collectionName, customId) : doc(collection(db, collectionName));

  const payload = {
    ...data,
    organizationId: orgId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await setDoc(docRef, payload);
  return { id: docRef.id, ...payload };
}

export async function getOrganizationDocuments<T>(collectionName: string) {
  const auth = getAuth();
  const user = auth.currentUser;

  if (!user) throw new Error('CRITICAL: No authenticated user.');

  const orgId = await getOrganizationId(user);
  const q = query(collection(db, collectionName), where('organizationId', '==', orgId));
  const snapshot = await getDocs(q);

  return snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as (T & { id: string })[];
}

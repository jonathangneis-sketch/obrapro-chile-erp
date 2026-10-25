import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || 'estudios-mvp';
const privateKey = process.env.FIREBASE_PRIVATE_KEY || '';
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';

if (!getApps().length && privateKey && clientEmail) {
  initializeApp({
    credential: cert({ projectId, privateKey: privateKey.replace(/\\n/g, '\n'), clientEmail })
  });
} else if (!getApps().length) {
  initializeApp({ projectId });
}

const auth = getAuth();
const db = getFirestore();

async function crearUsuario(email, password, displayName) {
  try {
    await auth.getUserByEmail(email);
    console.log('existe', email);
  } catch {
    try {
      await auth.createUser({ email, password, emailVerified: true, displayName });
      console.log('creado', email);
    } catch (e) {
      console.log('err', email, e.message);
    }
  }
}

async function main() {
  await crearUsuario('e2e-dueno@obrapro.cl', 'ObraProE2E!2026Test', 'Dueno E2E');
  await crearUsuario('e2e-admin@obrapro.cl', 'ObraProE2E!2026Test', 'Admin Obra E2E');
  await crearUsuario('e2e-lector@obrapro.cl', 'ObraProE2E!2026Test', 'Lector E2E');
  console.log('done');
  process.exit(0);
}

main();

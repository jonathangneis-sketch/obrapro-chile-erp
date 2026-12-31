import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { claveDeEntorno } from './_guardia';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

// Cliente Firebase para auth
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const BASE_URL = 'http://localhost:3000';
const PASSWORD = claveDeEntorno('TEST_ACCOUNTS_PASSWORD');

async function createProject(idToken: string, index: number): Promise<{ success: boolean; data?: any; error?: any }> {
  const res = await fetch(`${BASE_URL}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idToken,
      data: { nombre: `Proyecto de Prueba ${index}` }
    })
  });

  const json = await res.json();
  if (res.ok) {
    return { success: true, data: json };
  } else {
    return { success: false, error: json };
  }
}

async function runTests() {
  console.log('🧪 Iniciando test de enforcement de límites E2E...\n');

  // Test Gratis
  console.log('--- TEST: Cuenta Gratis (Límite: 1) ---');
  let user = await signInWithEmailAndPassword(auth, 'gratis@obrapro.cl', PASSWORD);
  let token = await user.user.getIdToken(true);
  
  let res = await createProject(token, 1);
  console.log('Creación 1:', res.success ? '✅ Éxito' : `❌ Fallo: ${JSON.stringify(res.error)}`);
  
  res = await createProject(token, 2);
  console.log('Creación 2:', res.success ? '❌ Éxito (Malo)' : `✅ Fallo esperado: ${JSON.stringify(res.error)}`);

  // Test Estudio
  console.log('\n--- TEST: Cuenta Estudio (Límite: 5) ---');
  user = await signInWithEmailAndPassword(auth, 'estudio@obrapro.cl', PASSWORD);
  token = await user.user.getIdToken(true);

  let successCount = 0;
  for (let i = 1; i <= 6; i++) {
    res = await createProject(token, i);
    if (res.success) {
      successCount++;
      console.log(`Creación ${i}: ✅ Éxito`);
    } else {
      console.log(`Creación ${i}: ⛔ Bloqueado: ${JSON.stringify(res.error)}`);
    }
  }
  console.log(`Resultado Estudio: ${successCount} proyectos creados (Se esperaban 5).`);

  // Test Pro
  console.log('\n--- TEST: Cuenta Pro (Límite: Ilimitado) ---');
  user = await signInWithEmailAndPassword(auth, 'pro@obrapro.cl', PASSWORD);
  token = await user.user.getIdToken(true);

  res = await createProject(token, 1);
  console.log('Creación 1:', res.success ? '✅ Éxito' : `❌ Fallo: ${JSON.stringify(res.error)}`);

  console.log('\n🎉 Test completado.');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test falló con error:', err);
  process.exit(1);
});

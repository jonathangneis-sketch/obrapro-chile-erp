import { adminAuth, adminDb } from '../src/lib/firebaseAdmin';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { Plan } from '../src/types/billing';
import { FieldValue } from 'firebase-admin/firestore';
import { claveDeEntorno, modoEscritura } from './_guardia';

// Cargar variables de entorno (incluyendo credenciales de Firebase Admin)
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const db = adminDb();
const auth = adminAuth();

const ACCOUNTS = [
  { email: 'gratis@obrapro.cl', name: 'Usuario Gratis', plan: 'free' as Plan },
  { email: 'estudio@obrapro.cl', name: 'Usuario Estudio', plan: 'estudio' as Plan },
  { email: 'pro@obrapro.cl', name: 'Usuario Pro', plan: 'pro' as Plan },
  { email: 'enterprise@obrapro.cl', name: 'Usuario Enterprise', plan: 'enterprise' as Plan },
];

async function seedAccounts() {
  // ⚠ Crea cuentas con la clave de TEST_ACCOUNTS_PASSWORD y planes de pago sin cobrar.
  // Pensado para el emulador local. Contra un proyecto real exige --apply + CONFIRMAR_PROYECTO.
  const { aplicar } = modoEscritura('crear cuentas de prueba con clave conocida y planes gratis');
  if (!aplicar) {
    console.log('Cuentas que se crearían:', ACCOUNTS.map((a) => `${a.email} (${a.plan})`).join(', '));
    return;
  }
  const claveCuentas = claveDeEntorno('TEST_ACCOUNTS_PASSWORD');
  console.log('🚀 Iniciando creación de cuentas de prueba...');

  for (const account of ACCOUNTS) {
    console.log(`\nProcesando: ${account.email} (Plan: ${account.plan})`);
    
    let uid = '';
    
    // 1. Crear o recuperar usuario en Auth
    try {
      const existingUser = await auth.getUserByEmail(account.email);
      uid = existingUser.uid;
      // Actualizar password por si acaso
      await auth.updateUser(uid, { password: claveCuentas });
      console.log(`- Usuario recuperado en Auth (uid: ${uid})`);
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        const newUser = await auth.createUser({
          email: account.email,
          password: claveCuentas,
          displayName: account.name,
          emailVerified: true,
        });
        uid = newUser.uid;
        console.log(`- Usuario CREADO en Auth (uid: ${uid})`);
      } else {
        console.error('- ❌ Error con Auth:', err);
        continue;
      }
    }

    // 2. Crear documento de Usuario en Firestore
    const userRef = db.collection('users').doc(uid);
    await userRef.set({
      email: account.email,
      name: account.name,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    console.log(`- Documento /users/${uid} creado/actualizado.`);

    // 3. Crear Organización Personal
    const orgId = `org_${uid}`;
    const orgRef = db.collection('organizations').doc(orgId);
    await orgRef.set({
      id: orgId,
      nombre: `Workspace de ${account.name}`,
      tipo: 'personal',
      members: {
        [uid]: 'owner'
      },
      creadoEn: new Date().toISOString(),
      creadoPor: uid
    }, { merge: true });
    console.log(`- Documento /organizations/${orgId} creado/actualizado.`);

    // 4. Crear o actualizar la Suscripción
    const subRef = db.collection('subscriptions').doc(orgId);
    await subRef.set({
      orgId,
      plan: account.plan,
      estado: 'active',
      activadoEn: new Date().toISOString(),
      // 10 años en el futuro
      venceEn: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString(),
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    }, { merge: true });
    console.log(`- Documento /subscriptions/${orgId} asignado al plan '${account.plan}'.`);
  }

  console.log('\n🎉 ¡Proceso completado exitosamente!');
}

seedAccounts().catch(console.error);

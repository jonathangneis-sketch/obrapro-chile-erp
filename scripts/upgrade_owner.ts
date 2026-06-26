import { adminDb } from '../src/lib/firebaseAdmin';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function upgrade() {
  const uid = 'HAcLv7zUd4O56ZJGMBHldSqjrlL2';
  const orgId = `org_${uid}`;
  const subRef = adminDb().collection('subscriptions').doc(orgId);
  const snap = await subRef.get();
  
  if (snap.exists) {
    const data = snap.data();
    console.log(`Tu plan actual es: ${data?.plan}`);
    if (data?.plan !== 'enterprise') {
      await subRef.update({ plan: 'enterprise' });
      console.log('✅ Actualizado a Enterprise de por vida.');
    } else {
      console.log('Ya eres Enterprise.');
    }
  } else {
    console.log('No tenías suscripción. Creando Enterprise de por vida...');
    await subRef.set({
      orgId,
      plan: 'enterprise',
      estado: 'active',
      activadoEn: new Date().toISOString(),
      venceEn: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString(),
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    });
    console.log('✅ Creado Enterprise de por vida.');
  }
}

upgrade().catch(console.error);

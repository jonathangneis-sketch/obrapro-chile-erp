/**
 * Otorga el plan "enterprise" (10 años, sin pasar por Flow) a UNA cuenta.
 *
 * ⚠ PELIGROSO: salta el cobro. Úsalo solo para la cuenta propia del dueño o
 * para una demostración, nunca para un cliente que debería pagar.
 *
 * Ya no tiene ningún UID fijo (EST-16). Hay que indicarlo y confirmar:
 *   Simulación:  npx tsx scripts/upgrade_owner.ts --uid <UID>
 *   Aplicar:     CONFIRMAR_PROYECTO=<id del proyecto> npx tsx scripts/upgrade_owner.ts --uid <UID> --apply
 * (el UID también puede venir de la variable OWNER_UID).
 */
import { adminDb } from '../src/lib/firebaseAdmin';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { modoEscritura } from './_guardia';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

function leerUid(): string | undefined {
  const i = process.argv.indexOf('--uid');
  const desdeArg = i >= 0 ? process.argv[i + 1] : undefined;
  return desdeArg || process.env.OWNER_UID || undefined;
}

async function upgrade() {
  const uid = leerUid();
  if (!uid || uid.startsWith('--')) {
    console.error('Falta el UID de la cuenta: usa --uid <UID> (o la variable OWNER_UID). No hay ningún UID por defecto.');
    process.exit(1);
  }
  const { aplicar } = modoEscritura(`otorgar plan enterprise a la cuenta ${uid}`);

  const orgId = `org_${uid}`;
  const subRef = adminDb().collection('subscriptions').doc(orgId);
  const snap = await subRef.get();

  if (snap.exists) {
    const data = snap.data();
    console.log(`Plan actual de ${orgId}: ${data?.plan}`);
    if (data?.plan !== 'enterprise') {
      if (!aplicar) return console.log('[SIMULACIÓN] Se actualizaría a enterprise.');
      await subRef.update({ plan: 'enterprise' });
      console.log('Actualizado a enterprise.');
    } else {
      console.log('Ya es enterprise.');
    }
  } else {
    if (!aplicar) return console.log('[SIMULACIÓN] No existe suscripción: se crearía una enterprise por 10 años.');
    console.log('No existía suscripción. Creando enterprise por 10 años...');
    await subRef.set({
      orgId,
      plan: 'enterprise',
      estado: 'active',
      activadoEn: new Date().toISOString(),
      venceEn: new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString(),
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    });
    console.log('Creada.');
  }
}

upgrade().catch(console.error);

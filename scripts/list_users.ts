import { adminAuth, adminDb } from '../src/lib/firebaseAdmin';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

async function check() {
  const users = await adminAuth().listUsers();
  console.log("Users in Auth:");
  for (const u of users.users) {
    if (!u.email?.includes('obrapro.cl')) {
      console.log(`- ${u.email} (${u.uid})`);
    }
  }
}
check().catch(console.error);

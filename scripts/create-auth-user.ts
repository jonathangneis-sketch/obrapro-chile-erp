import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import * as dotenv from 'dotenv';
import { claveDeEntorno, modoEscritura } from './_guardia';

// Cargar variables de entorno locales
dotenv.config({ path: '.env.local' });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

console.log('Conectando a Firebase Project:', firebaseConfig.projectId);

// ⚠ Crea una cuenta demo (clave en DEMO_USER_PASSWORD). Solo con --apply (y, contra un
// proyecto real, con CONFIRMAR_PROYECTO=<id>). Sin --apply no hace nada.
if (!modoEscritura('crear el usuario demo en Firebase Auth').aplicar) {
  process.exit(0);
}

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const email = 'demo@obrapro.cl';
const password = claveDeEntorno('DEMO_USER_PASSWORD');

console.log(`Cuenta: ${email} (clave: la de DEMO_USER_PASSWORD)`);

createUserWithEmailAndPassword(auth, email, password)
  .then((userCredential) => {
    console.log('✅ Usuario creado exitosamente en Firebase Auth!');
    console.log('UID:', userCredential.user.uid);
    console.log('Email:', userCredential.user.email);
    console.log('Ya puedes hacer login con estas credenciales.');
    process.exit(0);
  })
  .catch((error) => {
    if (error.code === 'auth/email-already-in-use') {
      console.log('✅ El usuario ya existe en Firebase Auth. Puedes hacer login directamente con:');
      console.log(`Cuenta: ${email} (clave: la de DEMO_USER_PASSWORD)`);
      process.exit(0);
    } else {
      console.error('❌ Error creando usuario:', error.message);
      process.exit(1);
    }
  });

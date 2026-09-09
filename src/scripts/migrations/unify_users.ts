/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
import admin from 'firebase-admin';

/**
 * MIGRACIÓN DE DATOS (CRÍTICA)
 * OBJETIVO: Unificar las colecciones fragmentadas `users` y `usuarios` en una única colección `usuarios`.
 * Además, inyecta `organizationId` si falta, para forzar el cumplimiento del aislamiento multi-tenant.
 * 
 * USO:
 * 1. Configurar FIREBASE_SERVICE_ACCOUNT_KEY en el entorno
 * 2. Ejecutar con ts-node: `npx ts-node src/scripts/migrations/unify_users.ts`
 */

// Inicializar la app de Admin usando variables de entorno o ADC (Application Default Credentials)
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

async function runMigration() {
  console.log("Iniciando migración de 'users' a 'usuarios'...");
  
  const usersRef = db.collection('users');
  const usuariosRef = db.collection('usuarios');
  
  const snapshot = await usersRef.get();
  
  if (snapshot.empty) {
    console.log("No se encontraron documentos en la colección 'users'.");
    return;
  }

  const batch = db.batch();
  let count = 0;

  snapshot.forEach((doc) => {
    const data = doc.data();
    
    // Normalizar datos (asegurar camelCase y existencia de claims base)
    const normalizedData = {
      ...data,
      id: doc.id,
      organizationId: data.organizationId || data.tenantId || 'DEFAULT_ORG_ID', // PRECAUCIÓN: ajustar default
      migradoEn: admin.firestore.FieldValue.serverTimestamp(),
      roles: data.roles || ['USUARIO_BASE']
    };

    // Referencia al nuevo documento en 'usuarios'
    const newDocRef = usuariosRef.doc(doc.id);
    batch.set(newDocRef, normalizedData, { merge: true });

    // Referencia para borrar el antiguo documento
    batch.delete(doc.ref);

    count++;
  });

  try {
    console.log(`Ejecutando batch de migración para ${count} documentos...`);
    await batch.commit();
    console.log("✅ Migración completada exitosamente.");
  } catch (error) {
    console.error("❌ Error ejecutando la migración:", error);
    process.exit(1);
  }
}

// Ejecutar script
runMigration()
  .then(() => process.exit(0))
  .catch(err => {
    console.error(err);
    process.exit(1);
  });

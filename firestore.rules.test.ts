import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'estudios-mvp',
    firestore: {
      rules: readFileSync(resolve(__dirname, 'firestore.rules'), 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('ObraPro Firestore Security Rules - Zero Trust', () => {
  const userId = 'user-obrapro-123';
  const hackerId = 'hacker-999';

  it('Debe permitir crear un proyecto si el userId coincide con el auth', async () => {
    const db = testEnv.authenticatedContext(userId).firestore();
    await assertSucceeds(
      db.collection('proyectos').doc('proj-1').set({
        userId: userId,
        nombre: 'Proyecto Test',
      })
    );
  });

  it('Debe RECHAZAR la creación de un proyecto si se intenta inyectar el userId de otro', async () => {
    const db = testEnv.authenticatedContext(hackerId).firestore();
    await assertFails(
      db.collection('proyectos').doc('proj-2').set({
        userId: userId, // Hacker intenta crear un proyecto a nombre de otro
        nombre: 'Proyecto Hack',
      })
    );
  });

  it('Debe RECHAZAR acceso a lectura a proyectos de otros usuarios', async () => {
    // Setup inicial saltándose reglas
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('proyectos').doc('proj-owner').set({ userId });
    });

    const hackerDb = testEnv.authenticatedContext(hackerId).firestore();
    await assertFails(hackerDb.collection('proyectos').doc('proj-owner').get());
  });

  it('Debe impedir la modificación del userId en un proyecto existente (Prevenir Takeover)', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('proyectos').doc('proj-takeover').set({ userId, nombre: 'Base' });
    });

    const db = testEnv.authenticatedContext(userId).firestore();
    // Intenta cambiarse el userId
    await assertFails(
      db.collection('proyectos').doc('proj-takeover').update({
        userId: hackerId 
      })
    );
    // Pero permite actualizar el nombre
    await assertSucceeds(
      db.collection('proyectos').doc('proj-takeover').update({
        nombre: 'Nombre Nuevo' 
      })
    );
  });

  it('Sub-colección: Permite escribir en especialidades SOLO si es dueño del proyecto padre', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context.firestore().collection('proyectos').doc('proj-padre').set({ userId });
    });

    const dbOwner = testEnv.authenticatedContext(userId).firestore();
    const dbHacker = testEnv.authenticatedContext(hackerId).firestore();

    await assertSucceeds(
      dbOwner.collection('proyectos').doc('proj-padre').collection('especialidades').doc('elec').set({ potencia: 100 })
    );

    await assertFails(
      dbHacker.collection('proyectos').doc('proj-padre').collection('especialidades').doc('elec').set({ potencia: 100 })
    );
  });
});

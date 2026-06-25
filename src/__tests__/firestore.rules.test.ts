import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, beforeAll, afterAll, beforeEach, afterEach } from "vitest";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-estudios-mvp",
    firestore: {
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  
  // Setup initial mock data using a privileged context
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    // Proyecto del Usuario A
    await db.doc("proyectos/proj_A").set({ userId: "userA", nombre: "Proyecto A" });
    // Proyecto del Usuario B
    await db.doc("proyectos/proj_B").set({ userId: "userB", nombre: "Proyecto B" });
    
    // Subcolecciones del Proyecto A
    await db.doc("proyectos/proj_A/audit_logs/log1").set({ timestamp: 12345 });
    await db.doc("proyectos/proj_A/snapshots/snap1").set({ version: 1 });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("Estudios MVP - Firestore Security Rules", () => {
  
  // ── 1. Lectura de Proyectos ───────────────────────────────────────────────
  
  it("LECTURA PERMITIDA: Propietario lee su proyecto", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_A");
    await assertSucceeds(docRef.get());
  });

  it("LECTURA DENEGADA: Usuario lee proyecto ajeno", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_B"); // Pertenece a userB
    await assertFails(docRef.get());
  });

  // ── 2. Creación de Proyectos ──────────────────────────────────────────────
  
  it("CREACIÓN VÁLIDA: Proyecto nuevo con mismo userId", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_new");
    await assertSucceeds(docRef.set({ userId: "userA", nombre: "Nuevo Proyecto" }));
  });

  it("CREACIÓN INVÁLIDA: Proyecto con userId ajeno (Falsificación)", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_fake");
    await assertFails(docRef.set({ userId: "userB", nombre: "Proyecto Falso" }));
  });

  // ── 3. Modificación de Proyectos ──────────────────────────────────────────
  
  it("MODIFICACIÓN DENEGADA: Intentar cambiar el userId de un proyecto", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_A");
    // userA intenta transferir a userB
    await assertFails(docRef.update({ userId: "userB" }));
  });

  it("MODIFICACIÓN PERMITIDA: Actualizar datos no críticos", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_A");
    await assertSucceeds(docRef.update({ nombre: "Proyecto A modificado" }));
  });

  // ── 4. Subcolecciones ──────────────────────────────────────────────────────
  
  it("LECTURA PERMITIDA: Subcolección audit_logs por el propietario del proyecto", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_A/audit_logs/log1");
    await assertSucceeds(docRef.get());
  });

  it("LECTURA DENEGADA: Subcolección audit_logs por un tercero", async () => {
    const db = testEnv.authenticatedContext("userB").firestore();
    const docRef = db.doc("proyectos/proj_A/audit_logs/log1");
    await assertFails(docRef.get());
  });

  it("LECTURA PERMITIDA: Subcolección snapshots por el propietario", async () => {
    const db = testEnv.authenticatedContext("userA").firestore();
    const docRef = db.doc("proyectos/proj_A/snapshots/snap1");
    await assertSucceeds(docRef.get());
  });
});

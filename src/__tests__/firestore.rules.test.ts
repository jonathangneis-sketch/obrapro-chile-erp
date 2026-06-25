import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";

/**
 * ObraPro Chile — Tests de Firestore Security Rules v2 (Fase 2 · Multi-tenant)
 *
 * Modelo: tenancy por CUSTOM CLAIM `organizationId` en el JWT.
 *   - Las reglas NO leen el mapa `members` para autorizar (cero get()).
 *   - Las reglas solo responden UNA pregunta: ¿el claim del usuario coincide
 *     con el organizationId del documento?
 *   - El RBAC por rol (owner/editor/lector) vive en la UI (usePermissions),
 *     NO en las reglas. Por eso aquí NO se testean permisos por rol.
 *
 * authenticatedContext(uid, claims) inyecta el custom claim directamente, que
 * es exactamente como Firebase entrega `request.auth.token.organizationId`.
 *
 * Fixtures:
 *   uid_a → claim { organizationId: org_A }   (owner de org_A)
 *   uid_lector → claim { organizationId: org_A } (lector de org_A)
 *   uid_b → claim { organizationId: org_B }   (owner de org_B)
 *   uid_sinorg → sin claim (recién registrado, pre-onboarding)
 */

const EMULATOR_AVAILABLE = !!process.env.FIREBASE_EMULATOR_HOST;
const testIf = EMULATOR_AVAILABLE ? it : it.skip;

const ORG_A = "org_A";
const ORG_B = "org_B";

let testEnv: RulesTestEnvironment;

const userA = () => testEnv.authenticatedContext("uid_a", { organizationId: ORG_A }).firestore();
const userLector = () => testEnv.authenticatedContext("uid_lector", { organizationId: ORG_A }).firestore();
const userB = () => testEnv.authenticatedContext("uid_b", { organizationId: ORG_B }).firestore();
const userSinOrg = () => testEnv.authenticatedContext("uid_sinorg", {}).firestore();
const anon = () => testEnv.unauthenticatedContext().firestore();

beforeAll(async () => {
  if (!EMULATOR_AVAILABLE) return;
  testEnv = await initializeTestEnvironment({
    projectId: "demo-obrapro-chile",
    firestore: {
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

beforeEach(async () => {
  if (!EMULATOR_AVAILABLE) return;
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    // Organizaciones (members solo para UI/gestión, NO para las reglas)
    await db.doc("organizaciones/org_A").set({
      id: "org_A", nombre: "Org A", creadoPor: "uid_a",
      members: { uid_a: "owner", uid_lector: "lector" },
    });
    await db.doc("organizaciones/org_B").set({
      id: "org_B", nombre: "Org B", creadoPor: "uid_b",
      members: { uid_b: "owner" },
    });

    // Documentos de negocio canónicos (organizationId)
    await db.doc("proyectos/proj_A").set({ organizationId: "org_A", nombre: "Proyecto A" });
    await db.doc("proyectos/proj_B").set({ organizationId: "org_B", nombre: "Proyecto B" });
    await db.doc("apus/apu_A").set({ organizationId: "org_A", costoDirecto: 1000 });

    // Invitación pendiente (NO legible desde cliente — solo server-side por token)
    await db.doc("invitaciones/inv_1").set({
      token: "uuid-secreto-123", organizationId: "org_A",
      email: "nuevo@empresa.cl", rol: "editor", estado: "pendiente",
    });
  });
});

afterAll(async () => {
  if (!EMULATOR_AVAILABLE) return;
  await testEnv.cleanup();
});

// ── Aislamiento cross-tenant (el corazón del multi-tenant) ──────────────────
describe("Rules v2 — Aislamiento cross-tenant", () => {
  testIf("miembro lee documento de su propia organización", async () => {
    await assertSucceeds(userA().doc("proyectos/proj_A").get());
  });

  testIf("miembro NO lee documento de otra organización", async () => {
    await assertFails(userA().doc("proyectos/proj_B").get());
  });

  testIf("miembro crea documento de negocio con su propio organizationId (apus)", async () => {
    await assertSucceeds(userA().doc("apus/apu_nuevo").set({
      organizationId: "org_A", costoDirecto: 500,
    }));
  });

  testIf("proyectos: create directo DENEGADO (solo vía /api/projects — límite de plan)", async () => {
    await assertFails(userA().doc("proyectos/proj_nuevo").set({
      organizationId: "org_A", nombre: "Nuevo",
    }));
  });

  testIf("miembro NO crea documento con organizationId ajeno (falsificación)", async () => {
    await assertFails(userB().doc("apus/apu_intruso").set({
      organizationId: "org_A", costoDirecto: 1,
    }));
  });

  testIf("NO se puede transferir tenancy cambiando el organizationId", async () => {
    await assertFails(userA().doc("proyectos/proj_A").update({ organizationId: "org_B" }));
  });

  testIf("delete siempre denegado (soft-delete en la app)", async () => {
    await assertFails(userA().doc("proyectos/proj_A").delete());
  });

  testIf("aislamiento aplica también a colecciones de negocio (apus)", async () => {
    await assertSucceeds(userA().doc("apus/apu_A").get());
    await assertFails(userB().doc("apus/apu_A").get());
  });
});

// ── Usuario sin claim de organización ───────────────────────────────────────
describe("Rules v2 — Usuario sin organizationId claim", () => {
  testIf("no puede leer ningún documento de negocio", async () => {
    await assertFails(userSinOrg().doc("proyectos/proj_A").get());
  });

  testIf("no puede crear documentos de negocio", async () => {
    await assertFails(userSinOrg().doc("proyectos/x").set({ organizationId: "org_A" }));
  });

  testIf("SÍ puede escribir su propio doc de usuario (onboarding pre-claim)", async () => {
    await assertSucceeds(userSinOrg().doc("users/uid_sinorg").set({ role: "SUPER_ADMIN" }));
  });

  testIf("NO puede escribir el doc de otro usuario", async () => {
    await assertFails(userSinOrg().doc("users/uid_a").set({ role: "hack" }));
  });
});

// ── Organizaciones ──────────────────────────────────────────────────────────
describe("Rules v2 — Organizaciones", () => {
  testIf("miembro lee su organización", async () => {
    await assertSucceeds(userA().doc("organizaciones/org_A").get());
  });

  testIf("usuario de otra org NO lee organización ajena", async () => {
    await assertFails(userB().doc("organizaciones/org_A").get());
  });

  testIf("bootstrap: usuario sin claim crea su org quedando como owner", async () => {
    await assertSucceeds(userSinOrg().doc("organizaciones/org_nueva").set({
      id: "org_nueva", nombre: "Mi Empresa", creadoPor: "uid_sinorg",
      members: { uid_sinorg: "owner" },
    }));
  });

  testIf("bootstrap inválido: no puede crear org donde otro es el owner", async () => {
    await assertFails(userSinOrg().doc("organizaciones/org_falsa").set({
      id: "org_falsa", nombre: "Falsa", creadoPor: "uid_sinorg",
      members: { uid_a: "owner" },
    }));
  });

  testIf("solo el owner actualiza la organización", async () => {
    await assertSucceeds(userA().doc("organizaciones/org_A").update({ nombre: "Org A v2" }));
  });

  testIf("un miembro no-owner (lector) NO actualiza la organización", async () => {
    await assertFails(userLector().doc("organizaciones/org_A").update({ nombre: "Hackeada" }));
  });
});

// ── Invitaciones ────────────────────────────────────────────────────────────
// SEGURIDAD: la colección es read:false / update:false. Antes era read:true, lo
// que permitía LISTAR todos los tokens y unirse a cualquier org (fuga crítica).
// La búsqueda por token ahora ocurre server-side en /api/org/invite/preview y la
// aceptación en /api/org/join (Admin SDK), nunca desde el cliente.
describe("Rules v2 — Invitaciones", () => {
  testIf("LECTURA DENEGADA: anónimo no puede leer/enumerar invitaciones", async () => {
    await assertFails(anon().doc("invitaciones/inv_1").get());
  });

  testIf("LECTURA DENEGADA: ni siquiera un miembro autenticado lee invitaciones desde el cliente", async () => {
    await assertFails(userA().doc("invitaciones/inv_1").get());
  });

  testIf("un miembro de la org crea invitaciones de su org", async () => {
    await assertSucceeds(userA().doc("invitaciones/inv_2").set({
      token: "uuid-456", organizationId: "org_A", email: "x@y.cl",
      rol: "editor", estado: "pendiente",
    }));
  });

  testIf("NO se pueden crear invitaciones para una org ajena", async () => {
    await assertFails(userB().doc("invitaciones/inv_hack").set({
      token: "uuid-789", organizationId: "org_A", email: "x@y.cl",
      rol: "owner", estado: "pendiente",
    }));
  });

  testIf("UPDATE DENEGADO desde cliente (la aceptación va server-side en /api/org/join)", async () => {
    await assertFails(userA().doc("invitaciones/inv_1").update({ estado: "aceptada" }));
  });
});

// ── Default deny ────────────────────────────────────────────────────────────
describe("Rules v2 — Default deny", () => {
  testIf("colección no declarada queda bloqueada", async () => {
    await assertFails(userA().doc("coleccion_inexistente/doc1").get());
    await assertFails(userA().doc("coleccion_inexistente/doc1").set({ x: 1 }));
  });
});

// ── Subcollections — la fuga crítica pre-fix ────────────────────────────────
// La regla usa get() sobre el padre para derivar el organizationId.
// Un usuario de org_B que conozca el proyectoId de org_A NO puede acceder
// a sus subcollections aunque tenga un claim válido de otra org.
describe("Rules v2 — Subcollections protegidas por padre", () => {
  beforeEach(async () => {
    if (!EMULATOR_AVAILABLE) return;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      // Subcollection herramientas (estadoHerramientaService)
      await db.doc("proyectos/proj_A/herramientas/cubicaciones").set({
        data: { items: [] }, version: 1, organizationId: "org_A",
      });
      // Subcollection gastos
      await db.doc("proyectos/proj_A/gastos/gasto_1").set({
        monto: 1000000, organizationId: "org_A",
      });
      // Subcollection estados_de_pago
      await db.doc("proyectos/proj_A/estados_de_pago/edp_1").set({
        montoTotal: 5000000, organizationId: "org_A",
      });
    });
  });

  testIf("miembro de la org lee subcollection herramientas de su proyecto", async () => {
    await assertSucceeds(
      userA().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  testIf("miembro de otra org NO lee subcollection herramientas (FUGA CERRADA)", async () => {
    await assertFails(
      userB().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  testIf("miembro de la org lee subcollection gastos", async () => {
    await assertSucceeds(
      userA().doc("proyectos/proj_A/gastos/gasto_1").get()
    );
  });

  testIf("miembro de otra org NO lee subcollection gastos", async () => {
    await assertFails(
      userB().doc("proyectos/proj_A/gastos/gasto_1").get()
    );
  });

  testIf("miembro de la org lee subcollection estados_de_pago", async () => {
    await assertSucceeds(
      userA().doc("proyectos/proj_A/estados_de_pago/edp_1").get()
    );
  });

  testIf("miembro de otra org NO lee subcollection estados_de_pago", async () => {
    await assertFails(
      userB().doc("proyectos/proj_A/estados_de_pago/edp_1").get()
    );
  });

  testIf("miembro puede escribir en subcollection de su proyecto", async () => {
    await assertSucceeds(
      userA().doc("proyectos/proj_A/gastos/gasto_nuevo").set({
        monto: 500000, organizationId: "org_A",
      })
    );
  });

  testIf("miembro de otra org NO puede escribir en subcollection ajena", async () => {
    await assertFails(
      userB().doc("proyectos/proj_A/gastos/gasto_intruso").set({
        monto: 1, organizationId: "org_B",
      })
    );
  });

  testIf("usuario sin claim NO puede acceder a ninguna subcollection", async () => {
    await assertFails(
      userSinOrg().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  testIf("delete denegado en subcollections", async () => {
    await assertFails(
      userA().doc("proyectos/proj_A/gastos/gasto_1").delete()
    );
  });
});

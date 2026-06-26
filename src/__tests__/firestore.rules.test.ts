import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";

/**
 * ObraPro Chile — Tests de Firestore Security Rules v3.0
 *
 * Modelo: tenancy por custom claim `empresaId` en el JWT.
 *   - "organizationId" está prohibido. El atributo maestro es empresaId.
 *   - Las reglas NO leen el mapa `members` para autorizar (cero get() en hot paths).
 *   - RBAC real: ADMIN_EMPRESA | OFICINA_TECNICA | JEFE_TERRENO | SUBCONTRATO.
 *
 * Para correr estos tests necesitas el emulador de Firestore activo:
 *   firebase emulators:start --only firestore --project demo-obrapro-chile
 *   $env:FIREBASE_EMULATOR_HOST="127.0.0.1:8080"; npm run test
 *
 * Fixtures de usuarios:
 *   adminA        → { empresaId: "emp_A", role: "ADMIN_EMPRESA" }
 *   oficA         → { empresaId: "emp_A", role: "OFICINA_TECNICA" }
 *   jefeTerrenoA  → { empresaId: "emp_A", role: "JEFE_TERRENO" }
 *   subcontratoA  → { empresaId: "emp_A", role: "SUBCONTRATO" }
 *   adminB        → { empresaId: "emp_B", role: "ADMIN_EMPRESA" }
 *   sinEmpresa    → {} (sin claim — pre-onboarding)
 *   anonimo       → no autenticado
 */

// El emulador debe correr en 127.0.0.1:8080.
// Si FIREBASE_EMULATOR_HOST no está definida, la suite se salta con mensaje claro
// (no falla el CI de otros módulos).
// Para forzar la ejecución: $env:FIREBASE_EMULATOR_HOST="127.0.0.1:8080"
const EMULATOR_AVAILABLE = !!process.env.FIREBASE_EMULATOR_HOST;
const itRules = EMULATOR_AVAILABLE ? it : it.skip;

const EMP_A = "emp_A";
const EMP_B = "emp_B";

let testEnv: RulesTestEnvironment;

// ─── Contextos de usuario ─────────────────────────────────────────────────────
const adminA       = () => testEnv.authenticatedContext("uid_admin_a",   { empresaId: EMP_A, role: "ADMIN_EMPRESA"   }).firestore();
const oficA        = () => testEnv.authenticatedContext("uid_ofic_a",    { empresaId: EMP_A, role: "OFICINA_TECNICA" }).firestore();
const jefeTerrenoA = () => testEnv.authenticatedContext("uid_jefe_a",    { empresaId: EMP_A, role: "JEFE_TERRENO"    }).firestore();
const subcontratoA = () => testEnv.authenticatedContext("uid_sub_a",     { empresaId: EMP_A, role: "SUBCONTRATO"     }).firestore();
const adminB       = () => testEnv.authenticatedContext("uid_admin_b",   { empresaId: EMP_B, role: "ADMIN_EMPRESA"   }).firestore();
const sinEmpresa   = () => testEnv.authenticatedContext("uid_sin_emp",   {}                                          ).firestore();
const anonimo      = () => testEnv.unauthenticatedContext().firestore();

// ─── Ciclo de vida del emulador ───────────────────────────────────────────────
beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-obrapro-chile",
    firestore: {
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });
});

// Limpia Firestore COMPLETO antes de cada test (sin contaminación de estado)
beforeEach(async () => {
  await testEnv.clearFirestore();

  // Seed de fixtures base usando reglas desactivadas
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    // Empresas
    await db.doc("empresas/emp_A").set({
      id: EMP_A, nombre: "Constructora A", creadoPor: "uid_admin_a",
      members: { uid_admin_a: "owner", uid_ofic_a: "OFICINA_TECNICA", uid_jefe_a: "JEFE_TERRENO" },
    });
    await db.doc("empresas/emp_B").set({
      id: EMP_B, nombre: "Constructora B", creadoPor: "uid_admin_b",
      members: { uid_admin_b: "owner" },
    });

    // Proyectos
    await db.doc("proyectos/proj_A").set({ empresaId: EMP_A, nombre: "Edificio Los Olivos" });
    await db.doc("proyectos/proj_B").set({ empresaId: EMP_B, nombre: "Mall Plaza Sur" });

    // APU
    await db.doc("apus/apu_A").set({ empresaId: EMP_A, costoDirecto: 1000000 });

    // Presupuesto (mismo ID que proyectoId)
    await db.doc("presupuestos/proj_A").set({ empresaId: EMP_A, total: 50000000 });

    // Subcollection herramientas
    await db.doc("proyectos/proj_A/herramientas/cubicaciones").set({
      empresaId: EMP_A, data: { items: [] }, version: 1,
    });

    // Subcollection presupuesto_partidas
    await db.doc("proyectos/proj_A/presupuesto_partidas/partida_1").set({
      empresaId: EMP_A, descripcion: "Hormigón H25", cantidad: 50, unidad: "m3",
    });

    // Subcollection gastos (financiero — JEFE_TERRENO bloqueado)
    await db.doc("proyectos/proj_A/gastos/gasto_1").set({
      empresaId: EMP_A, monto: 1500000, descripcion: "Fierro corrugado",
    });

    // Subcollection partes_diarios (JEFE_TERRENO puede escribir)
    await db.doc("proyectos/proj_A/partes_diarios/parte_1").set({
      empresaId: EMP_A, fecha: "2026-06-26", avanceFisico: 42,
    });

    // EDP del subcontratista (campo subcontratoUid)
    await db.doc("proyectos/proj_A/estados_de_pago/edp_sub_A").set({
      empresaId: EMP_A, montoTotal: 5000000, subcontratoUid: "uid_sub_a",
    });
    await db.doc("proyectos/proj_A/estados_de_pago/edp_otro").set({
      empresaId: EMP_A, montoTotal: 3000000, subcontratoUid: "uid_sub_otro",
    });

    // EDP global
    await db.doc("estados_pago/ep_A").set({
      empresaId: EMP_A, montoTotal: 8000000, subcontratoUid: "uid_sub_a",
    });

    // Subcontrato accesos
    await db.doc("subcontrato_accesos/uid_sub_a").set({
      empresaId: EMP_A,
      proyectoIds: ["proj_A"],
      subcontratoIds: ["sub_001"],
    });

    // Invitación
    await db.doc("invitaciones/inv_1").set({
      token: "token-secreto-abc", empresaId: EMP_A,
      email: "nuevo@constructoraa.cl", rol: "OFICINA_TECNICA", estado: "pendiente",
    });

    // Abastecimiento
    await db.doc("ordenes_compra/oc_A").set({ empresaId: EMP_A, estado: "borrador" });

    // Finanzas (JEFE_TERRENO bloqueado)
    await db.doc("finanzas_facturacion/fac_A").set({ empresaId: EMP_A, monto: 990000 });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

// ════════════════════════════════════════════════════════════════════════════
// 1. AISLAMIENTO CROSS-TENANT — El corazón del modelo multi-tenant
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Aislamiento cross-tenant (empresaId)", () => {

  itRules("ADMIN_EMPRESA lee proyecto de su empresa", async () => {
    await assertSucceeds(adminA().doc("proyectos/proj_A").get());
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede leer proyecto de emp_A", async () => {
    await assertFails(adminB().doc("proyectos/proj_A").get());
  });

  itRules("ADMIN_EMPRESA lee APU de su empresa", async () => {
    await assertSucceeds(adminA().doc("apus/apu_A").get());
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede leer APU de emp_A", async () => {
    await assertFails(adminB().doc("apus/apu_A").get());
  });

  itRules("ADMIN_EMPRESA NO puede crear proyecto directo desde cliente (paywall)", async () => {
    await assertFails(adminA().doc("proyectos/proj_nuevo").set({
      empresaId: EMP_A, nombre: "Proyecto Ilegal",
    }));
  });

  itRules("ADMIN_EMPRESA NO puede inyectar empresaId ajeno en un APU", async () => {
    await assertFails(adminB().doc("apus/apu_intruso").set({
      empresaId: EMP_A, costoDirecto: 1,
    }));
  });

  itRules("NO se puede transferir tenancy cambiando el empresaId de un proyecto", async () => {
    await assertFails(adminA().doc("proyectos/proj_A").update({ empresaId: EMP_B }));
  });

  itRules("delete siempre denegado — soft-delete en la app", async () => {
    await assertFails(adminA().doc("proyectos/proj_A").delete());
  });

  itRules("usuario sin claim no puede leer ningún documento de negocio", async () => {
    await assertFails(sinEmpresa().doc("proyectos/proj_A").get());
  });

  itRules("usuario anónimo bloqueado en todo", async () => {
    await assertFails(anonimo().doc("proyectos/proj_A").get());
    await assertFails(anonimo().doc("apus/apu_A").get());
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 2. RBAC — JEFE_TERRENO (Solo Ejecución, bloqueado en Finanzas/Presupuesto)
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — JEFE_TERRENO", () => {

  itRules("JEFE_TERRENO puede leer el proyecto de su empresa", async () => {
    await assertSucceeds(jefeTerrenoA().doc("proyectos/proj_A").get());
  });

  itRules("JEFE_TERRENO puede leer una subcollection herramientas (ingeniería)", async () => {
    await assertSucceeds(
      jefeTerrenoA().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  itRules("JEFE_TERRENO puede CREAR un parte diario (escritura ejecución)", async () => {
    await assertSucceeds(
      jefeTerrenoA().doc("proyectos/proj_A/partes_diarios/parte_nuevo").set({
        empresaId: EMP_A, fecha: "2026-06-27", avanceFisico: 50,
      })
    );
  });

  itRules("JEFE_TERRENO NO puede leer gastos del proyecto (módulo financiero)", async () => {
    await assertFails(
      jefeTerrenoA().doc("proyectos/proj_A/gastos/gasto_1").get()
    );
  });

  itRules("JEFE_TERRENO NO puede leer presupuesto_partidas", async () => {
    await assertFails(
      jefeTerrenoA().doc("proyectos/proj_A/presupuesto_partidas/partida_1").get()
    );
  });

  itRules("JEFE_TERRENO NO puede escribir en herramientas (ingeniería — solo lectura)", async () => {
    await assertFails(
      jefeTerrenoA().doc("proyectos/proj_A/herramientas/cubicaciones").set({
        empresaId: EMP_A, data: { items: [{ hack: true }] }, version: 99,
      })
    );
  });

  itRules("JEFE_TERRENO NO puede leer finanzas_facturacion", async () => {
    await assertFails(jefeTerrenoA().doc("finanzas_facturacion/fac_A").get());
  });

  itRules("JEFE_TERRENO NO puede leer ordenes_compra", async () => {
    await assertFails(jefeTerrenoA().doc("ordenes_compra/oc_A").get());
  });

  itRules("JEFE_TERRENO NO puede leer presupuestos de su empresa", async () => {
    await assertFails(jefeTerrenoA().doc("presupuestos/proj_A").get());
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 3. RBAC — OFICINA_TECNICA (Ingeniería, Presupuesto, Abastecimiento)
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — OFICINA_TECNICA", () => {

  itRules("OFICINA_TECNICA puede leer y actualizar proyecto de su empresa", async () => {
    await assertSucceeds(oficA().doc("proyectos/proj_A").get());
    await assertSucceeds(oficA().doc("proyectos/proj_A").update({ nombre: "Edificio v2" }));
  });

  itRules("OFICINA_TECNICA puede leer APU de su empresa", async () => {
    await assertSucceeds(oficA().doc("apus/apu_A").get());
  });

  itRules("OFICINA_TECNICA puede crear APU en su empresa", async () => {
    await assertSucceeds(oficA().doc("apus/apu_nuevo").set({
      empresaId: EMP_A, costoDirecto: 750000,
    }));
  });

  itRules("OFICINA_TECNICA puede leer presupuestos de su empresa", async () => {
    await assertSucceeds(oficA().doc("presupuestos/proj_A").get());
  });

  itRules("OFICINA_TECNICA puede escribir en herramientas (ingeniería)", async () => {
    await assertSucceeds(
      oficA().doc("proyectos/proj_A/herramientas/cubicaciones").set({
        empresaId: EMP_A, data: { items: [{ id: "1", nombre: "Cielo raso" }] }, version: 2,
      })
    );
  });

  itRules("OFICINA_TECNICA puede leer y crear ordenes_compra", async () => {
    await assertSucceeds(oficA().doc("ordenes_compra/oc_A").get());
    await assertSucceeds(oficA().doc("ordenes_compra/oc_nueva").set({
      empresaId: EMP_A, estado: "borrador", monto: 200000,
    }));
  });

  itRules("OFICINA_TECNICA NO puede acceder a empresa de emp_B", async () => {
    await assertFails(oficA().doc("proyectos/proj_B").get());
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 4. RBAC — SUBCONTRATO (Solo sus propios EDPs)
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — SUBCONTRATO", () => {

  itRules("SUBCONTRATO puede leer su propio EDP global (subcontratoUid == uid)", async () => {
    await assertSucceeds(subcontratoA().doc("estados_pago/ep_A").get());
  });

  itRules("SUBCONTRATO puede leer su EDP de subcollection del proyecto que tiene acceso", async () => {
    await assertSucceeds(
      subcontratoA().doc("proyectos/proj_A/estados_de_pago/edp_sub_A").get()
    );
  });

  itRules("SUBCONTRATO NO puede leer EDP de otro subcontratista", async () => {
    await assertFails(
      subcontratoA().doc("proyectos/proj_A/estados_de_pago/edp_otro").get()
    );
  });

  itRules("SUBCONTRATO sin acceso asignado NO puede leer proyectos", async () => {
    // subcontratoA tiene proj_A en su lista de acceso — este test usa un sub distinto sin acceso
    const subSinAcceso = testEnv.authenticatedContext("uid_sub_sin_acceso", { empresaId: EMP_A, role: "SUBCONTRATO" }).firestore();
    // No tiene documento en subcontrato_accesos → subcontratoCanAccessProject falla → deny
    await assertFails(subSinAcceso.doc("proyectos/proj_A").get());
  });

  itRules("SUBCONTRATO NO puede leer APUs", async () => {
    await assertFails(subcontratoA().doc("apus/apu_A").get());
  });

  itRules("SUBCONTRATO NO puede leer ordenes_compra", async () => {
    await assertFails(subcontratoA().doc("ordenes_compra/oc_A").get());
  });

  itRules("SUBCONTRATO NO puede escribir en herramientas del proyecto", async () => {
    await assertFails(
      subcontratoA().doc("proyectos/proj_A/herramientas/cubicaciones").set({
        empresaId: EMP_A, hack: true,
      })
    );
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 5. SUBCOLLECTIONS — Protección por empresa del proyecto padre
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Subcollections protegidas por empresa del proyecto padre", () => {

  itRules("ADMIN_EMPRESA lee subcollection herramientas de su proyecto", async () => {
    await assertSucceeds(
      adminA().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede leer subcollection de proyecto de emp_A (fuga cerrada)", async () => {
    await assertFails(
      adminB().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  itRules("ADMIN_EMPRESA puede escribir gastos de su proyecto", async () => {
    await assertSucceeds(
      adminA().doc("proyectos/proj_A/gastos/gasto_nuevo").set({
        empresaId: EMP_A, monto: 500000, descripcion: "Cemento A24",
      })
    );
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede escribir en subcollection ajena", async () => {
    await assertFails(
      adminB().doc("proyectos/proj_A/gastos/gasto_intruso").set({
        empresaId: EMP_B, monto: 1,
      })
    );
  });

  itRules("usuario sin claim NO puede acceder a ninguna subcollection", async () => {
    await assertFails(
      sinEmpresa().doc("proyectos/proj_A/herramientas/cubicaciones").get()
    );
  });

  itRules("delete denegado en subcollections", async () => {
    await assertFails(
      adminA().doc("proyectos/proj_A/gastos/gasto_1").delete()
    );
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 6. INVITACIONES — Sin lectura desde el cliente (prevención de enumeración)
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Invitaciones (tokens de enlace)", () => {

  itRules("anónimo NO puede leer invitaciones", async () => {
    await assertFails(anonimo().doc("invitaciones/inv_1").get());
  });

  itRules("ADMIN_EMPRESA autenticado NO puede leer invitaciones desde el cliente", async () => {
    await assertFails(adminA().doc("invitaciones/inv_1").get());
  });

  itRules("ADMIN_EMPRESA puede crear invitación para su empresa", async () => {
    await assertSucceeds(adminA().doc("invitaciones/inv_nueva").set({
      token: "token-xyz", empresaId: EMP_A,
      email: "nuevo@test.cl", rol: "OFICINA_TECNICA", estado: "pendiente",
    }));
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede crear invitación para emp_A", async () => {
    await assertFails(adminB().doc("invitaciones/inv_hack").set({
      token: "token-hack", empresaId: EMP_A,
      email: "hack@test.cl", rol: "ADMIN_EMPRESA", estado: "pendiente",
    }));
  });

  itRules("UPDATE de invitación denegado desde cliente (aceptación va por /api/org/join)", async () => {
    await assertFails(adminA().doc("invitaciones/inv_1").update({ estado: "aceptada" }));
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 7. ONBOARDING — users/ y bootstrap de empresas/
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Onboarding (pre-claim)", () => {

  itRules("usuario sin claim puede leer/escribir su propio doc users/", async () => {
    await assertSucceeds(sinEmpresa().doc("users/uid_sin_emp").set({ displayName: "Nuevo" }));
  });

  itRules("usuario sin claim NO puede escribir el doc de otro usuario", async () => {
    await assertFails(sinEmpresa().doc("users/uid_admin_a").set({ role: "hack" }));
  });

  itRules("bootstrap: usuario sin claim crea su empresa quedando como owner", async () => {
    await assertSucceeds(sinEmpresa().doc("empresas/empresa_uid_sin_emp").set({
      id: "empresa_uid_sin_emp", nombre: "Mi Constructora", creadoPor: "uid_sin_emp",
      members: { uid_sin_emp: "owner" },
    }));
  });

  itRules("bootstrap inválido: usuario no puede crear empresa donde otro es owner", async () => {
    await assertFails(sinEmpresa().doc("empresas/empresa_falsa").set({
      id: "empresa_falsa", nombre: "Falsa", creadoPor: "uid_sin_emp",
      members: { uid_admin_a: "owner" },
    }));
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 8. BILLING — Inmutable desde cliente (solo Admin SDK)
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Billing (protección paywall)", () => {

  itRules("ADMIN_EMPRESA puede leer su subscripción", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc("subscriptions/emp_A").set({
        empresaId: EMP_A, plan: "pro", estado: "active",
      });
    });
    await assertSucceeds(adminA().doc("subscriptions/emp_A").get());
  });

  itRules("ADMIN_EMPRESA de emp_B NO puede leer subscripción de emp_A", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc("subscriptions/emp_A").set({
        empresaId: EMP_A, plan: "pro", estado: "active",
      });
    });
    await assertFails(adminB().doc("subscriptions/emp_A").get());
  });

  itRules("NADIE puede escribir subscriptions desde el cliente", async () => {
    await assertFails(adminA().doc("subscriptions/emp_A").set({ plan: "enterprise" }));
  });

  itRules("NADIE puede escribir billing_orders desde el cliente", async () => {
    await assertFails(adminA().doc("billing_orders/order_123").set({
      empresaId: EMP_A, amount: 0,
    }));
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 9. DEFAULT DENY — Colecciones no declaradas
// ════════════════════════════════════════════════════════════════════════════
describe("RBAC v3 — Default deny", () => {

  itRules("colección no declarada queda bloqueada para cualquier usuario", async () => {
    await assertFails(adminA().doc("coleccion_inexistente/doc1").get());
    await assertFails(adminA().doc("coleccion_inexistente/doc1").set({ x: 1 }));
  });

  itRules("anónimo bloqueado en colección no declarada", async () => {
    await assertFails(anonimo().doc("coleccion_inexistente/doc1").get());
  });
});

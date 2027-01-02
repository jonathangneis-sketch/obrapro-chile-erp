import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  collectionGroup,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

// ─────────────────────────────────────────────────────────────────────────────
// Requiere el emulador de Firestore + Java 21 corriendo localmente:
//   npm run test:rules
// (wrapper que levanta `firebase emulators:exec` y corre solo este archivo).
//
// Modelo probado (verificado 03-07-2026 contra src/ — ver firestore.rules):
//   - Membresía real: organizaciones/{orgId}.members (mapa uid → rol).
//   - Las reglas confían en el custom claim del ID token
//     { organizationId, role }, sincronizado server-side por /api/auth/claims.
//     En los tests, ese claim se simula pasándolo como segundo argumento de
//     `testEnv.authenticatedContext(uid, { organizationId, role })`.
//   - Roles: "owner" | "editor" | "lector" (src/types/organizacion.ts).
//     "lector" es de solo lectura en todo el sistema.
// ─────────────────────────────────────────────────────────────────────────────

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: {
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

const ORG_A = "org-alfa";
const ORG_B = "org-beta";
const OWNER_A = "user-owner-a";
const EDITOR_A = "user-editor-a";
const LECTOR_A = "user-lector-a";
const OUTSIDER = "user-forastero";

// rolAplicacion incluido en los 3 contextos base: en producción
// /api/auth/claims SIEMPRE lo fija (con fallback owner→SUPER_ADMIN,
// editor→ADMIN, lector→CLIENTE si no hay valor explícito en Firestore —
// ver claims/route.ts), así que un contexto de test sin ese claim no
// representa ninguna sesión real. Necesario desde que
// esColeccionSensibleConRol() (nómina/finanzas, ago-2026) exige
// tieneRolAplicacion() además de esOwnerOEditor().
const ctxOwnerA = () =>
  testEnv
    .authenticatedContext(OWNER_A, {
      organizationId: ORG_A,
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
    })
    .firestore();
const ctxEditorA = () =>
  testEnv
    .authenticatedContext(EDITOR_A, {
      organizationId: ORG_A,
      role: "editor",
      rolAplicacion: "ADMIN",
    })
    .firestore();
const ctxLectorA = () =>
  testEnv
    .authenticatedContext(LECTOR_A, {
      organizationId: ORG_A,
      role: "lector",
      rolAplicacion: "CLIENTE",
    })
    .firestore();
const ctxOutsider = () => testEnv.authenticatedContext(OUTSIDER).firestore();
const ctxNoClaim = () =>
  testEnv.authenticatedContext("user-sin-claim").firestore();
const ctxAnon = () => testEnv.unauthenticatedContext().firestore();

/** Crea el documento organizaciones/{ORG_A} con members reales, saltándose las reglas. */
async function seedOrg() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx
      .firestore()
      .collection("organizaciones")
      .doc(ORG_A)
      .set({
        nombre: "Constructora Alfa",
        members: {
          [OWNER_A]: "owner",
          [EDITOR_A]: "editor",
          [LECTOR_A]: "lector",
        },
      });
    await ctx.firestore().collection("organizaciones").doc(ORG_B).set({
      nombre: "Constructora Beta",
      members: {},
    });
  });
}

describe("ObraPro Firestore Security Rules", () => {
  beforeEach(seedOrg);

  describe("organizaciones/{orgId} — lectura, bootstrap y actualización", () => {
    it("permite leer a cualquier miembro (owner/editor/lector)", async () => {
      await assertSucceeds(
        ctxOwnerA().collection("organizaciones").doc(ORG_A).get(),
      );
      await assertSucceeds(
        ctxEditorA().collection("organizaciones").doc(ORG_A).get(),
      );
      await assertSucceeds(
        ctxLectorA().collection("organizaciones").doc(ORG_A).get(),
      );
    });

    it("RECHAZA la lectura a quien no es miembro", async () => {
      await assertFails(
        ctxOutsider().collection("organizaciones").doc(ORG_A).get(),
      );
      await assertFails(
        ctxAnon().collection("organizaciones").doc(ORG_A).get(),
      );
    });

    it("RECHAZA la lectura a un usuario autenticado sin claim de organización todavía", async () => {
      await assertFails(
        ctxNoClaim().collection("organizaciones").doc(ORG_A).get(),
      );
    });

    it("permite el bootstrap: un usuario autenticado crea su propia organización como owner único", async () => {
      await assertSucceeds(
        testEnv
          .authenticatedContext("user-nuevo")
          .firestore()
          .collection("organizaciones")
          .doc("org_user-nuevo")
          .set({ nombre: "Mi Espacio", members: { "user-nuevo": "owner" } }),
      );
    });

    it("RECHAZA el bootstrap si se autoasigna un rol distinto de owner o incluye a otro uid", async () => {
      await assertFails(
        testEnv
          .authenticatedContext("user-hack")
          .firestore()
          .collection("organizaciones")
          .doc("org_user-hack")
          .set({ nombre: "Hack", members: { "user-hack": "editor" } }),
      );
      await assertFails(
        testEnv
          .authenticatedContext("user-hack")
          .firestore()
          .collection("organizaciones")
          .doc("org_intruso")
          .set({
            nombre: "Hack",
            members: { "user-hack": "owner", "otro-uid": "owner" },
          }),
      );
    });

    it("permite a owner/editor actualizar campos que no sean members", async () => {
      await assertSucceeds(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set({ nombre: "Nuevo nombre" }, { merge: true }),
      );
      await assertSucceeds(
        ctxEditorA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set({ giro: "Construcción de edificios" }, { merge: true }),
      );
    });

    it("RECHAZA que el cliente cambie el RUT o su verificación (se hace por /api/org/rut)", async () => {
      await assertFails(
        ctxEditorA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set({ rut: "76.111.222-3" }, { merge: true }),
      );
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set({ rutVerificacion: { estado: "verificado" } }, { merge: true }),
      );
    });

    it("RECHAZA que lector actualice el perfil de la organización", async () => {
      await assertFails(
        ctxLectorA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set({ nombre: "Hackeado" }, { merge: true }),
      );
    });

    it("RECHAZA cambiar el mapa members desde el cliente (solo vía Admin SDK)", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .set(
            { members: { [OWNER_A]: "owner", intruso: "owner" } },
            { merge: true },
          ),
      );
    });

    it("RECHAZA delete siempre", async () => {
      await assertFails(
        ctxOwnerA().collection("organizaciones").doc(ORG_A).delete(),
      );
    });
  });

  describe("Colecciones raíz planas con campo organizationId (apus, crm_clientes, partes_diarios, etc.)", () => {
    it("permite a cualquier miembro leer un documento de su propia organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("apus")
          .doc("apu-1")
          .set({ organizationId: ORG_A });
      });
      await assertSucceeds(ctxLectorA().collection("apus").doc("apu-1").get());
    });

    it("RECHAZA la lectura si el documento pertenece a otra organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("apus")
          .doc("apu-2")
          .set({ organizationId: ORG_B });
      });
      await assertFails(ctxOwnerA().collection("apus").doc("apu-2").get());
    });

    it("permite crear a owner/editor con organizationId propio, RECHAZA a lector", async () => {
      await assertSucceeds(
        ctxEditorA()
          .collection("crm_clientes")
          .doc("c1")
          .set({ organizationId: ORG_A, nombre: "Cliente" }),
      );
      await assertFails(
        ctxLectorA()
          .collection("crm_clientes")
          .doc("c2")
          .set({ organizationId: ORG_A, nombre: "Cliente" }),
      );
    });

    it("RECHAZA crear con el organizationId de otra organización", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("crm_clientes")
          .doc("c3")
          .set({ organizationId: ORG_B, nombre: "Ajeno" }),
      );
    });

    it("RECHAZA cambiar el organizationId de un documento existente (anti org-hopping)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("finanzas_facturacion")
          .doc("f1")
          .set({ organizationId: ORG_A, monto: 100 });
      });
      await assertFails(
        ctxOwnerA()
          .collection("finanzas_facturacion")
          .doc("f1")
          .update({ organizationId: ORG_B }),
      );
      await assertSucceeds(
        ctxOwnerA()
          .collection("finanzas_facturacion")
          .doc("f1")
          .update({ monto: 200 }),
      );
    });

    describe("Colecciones sensibles (nómina/finanzas) exigen rolAplicacion además de owner/editor (ago-2026)", () => {
      const ctxJefeTerrenoA = () =>
        testEnv
          .authenticatedContext("user-jefe-terreno-a", {
            organizationId: ORG_A,
            role: "editor", // tenancy plena — pero su rol granular NO es financiero
            rolAplicacion: "JEFE_TERRENO",
          })
          .firestore();
      const ctxContadorA = () =>
        testEnv
          .authenticatedContext("user-contador-a", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "CONTADOR",
          })
          .firestore();
      const ctxRrhhA = () =>
        testEnv
          .authenticatedContext("user-rrhh-a", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "RRHH",
          })
          .firestore();

      it("RECHAZA a un editor con rolAplicacion JEFE_TERRENO leer finanzas_facturacion — antes de este fix, cualquier editor podía", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("finanzas_facturacion")
            .doc("f-priv")
            .set({ organizationId: ORG_A, monto: 999 });
        });
        await assertFails(
          ctxJefeTerrenoA()
            .collection("finanzas_facturacion")
            .doc("f-priv")
            .get(),
        );
      });

      it("RECHAZA a un editor con rolAplicacion JEFE_TERRENO leer liquidaciones_sueldo (nómina)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("liquidaciones_sueldo")
            .doc("l-priv")
            .set({ organizationId: ORG_A, sueldoLiquido: 1500000 });
        });
        await assertFails(
          ctxJefeTerrenoA()
            .collection("liquidaciones_sueldo")
            .doc("l-priv")
            .get(),
        );
      });

      it("RECHAZA a JEFE_TERRENO leer contratos, finiquitos y periodos cerrados (traen sueldos)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          const db = ctx.firestore();
          await db
            .collection("contratos_trabajo")
            .doc("c-priv")
            .set({ organizationId: ORG_A, sueldoBase: 900000 });
          await db
            .collection("finiquitos")
            .doc("f-priv")
            .set({ organizationId: ORG_A, total: 2000000 });
          await db
            .collection("rrhh_periodos_cerrados")
            .doc("p-priv")
            .set({ organizationId: ORG_A });
        });
        await assertFails(
          ctxJefeTerrenoA().collection("contratos_trabajo").doc("c-priv").get(),
        );
        await assertFails(
          ctxJefeTerrenoA().collection("finiquitos").doc("f-priv").get(),
        );
        await assertFails(
          ctxJefeTerrenoA()
            .collection("rrhh_periodos_cerrados")
            .doc("p-priv")
            .get(),
        );
      });

      it("PERMITE a RRHH consultar el cierre de un período que todavía no existe (período abierto)", async () => {
        await assertSucceeds(
          ctxRrhhA()
            .collection("rrhh_periodos_cerrados")
            .doc(`${ORG_A}_2026-10`)
            .get(),
        );
        await assertFails(
          ctxJefeTerrenoA()
            .collection("rrhh_periodos_cerrados")
            .doc(`${ORG_A}_2026-10`)
            .get(),
        );
      });

      it("PERMITE a RRHH leer y listar contratos y finiquitos de su organización", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          const db = ctx.firestore();
          await db
            .collection("contratos_trabajo")
            .doc("c-ok")
            .set({ organizationId: ORG_A, sueldoBase: 900000 });
          await db
            .collection("finiquitos")
            .doc("f-ok")
            .set({ organizationId: ORG_A, total: 2000000 });
        });
        await assertSucceeds(
          ctxRrhhA().collection("contratos_trabajo").doc("c-ok").get(),
        );
        await assertSucceeds(
          ctxRrhhA()
            .collection("finiquitos")
            .where("organizationId", "==", ORG_A)
            .get(),
        );
      });

      it("licencias médicas (rrhh_ausencias): RRHH las lista y registra; JEFE_TERRENO no las ve", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx.firestore().collection("rrhh_ausencias").doc("a-1").set({
            organizationId: ORG_A,
            trabajadorId: "t1",
            tipo: "licencia_medica",
            estado: "registrada",
          });
        });
        await assertSucceeds(
          ctxRrhhA()
            .collection("rrhh_ausencias")
            .where("organizationId", "==", ORG_A)
            .get(),
        );
        await assertSucceeds(
          ctxRrhhA().collection("rrhh_ausencias").add({
            organizationId: ORG_A,
            trabajadorId: "t1",
            tipo: "permiso_matrimonio",
            estado: "registrada",
          }),
        );
        await assertFails(
          ctxJefeTerrenoA().collection("rrhh_ausencias").doc("a-1").get(),
        );
        await assertFails(
          ctxJefeTerrenoA()
            .collection("rrhh_ausencias")
            .where("organizationId", "==", ORG_A)
            .get(),
        );
      });

      it("PERMITE a CONTADOR leer finanzas_facturacion y liquidaciones_sueldo", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("finanzas_facturacion")
            .doc("f-ok")
            .set({ organizationId: ORG_A, monto: 100 });
          await ctx
            .firestore()
            .collection("liquidaciones_sueldo")
            .doc("l-ok")
            .set({ organizationId: ORG_A, sueldoLiquido: 1000000 });
        });
        await assertSucceeds(
          ctxContadorA().collection("finanzas_facturacion").doc("f-ok").get(),
        );
        await assertSucceeds(
          ctxContadorA().collection("liquidaciones_sueldo").doc("l-ok").get(),
        );
      });

      it("PERMITE a RRHH leer liquidaciones_sueldo pero RECHAZA leer finanzas_facturacion (RRHH no está en la lista financiera)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("liquidaciones_sueldo")
            .doc("l-ok2")
            .set({ organizationId: ORG_A, sueldoLiquido: 1000000 });
          await ctx
            .firestore()
            .collection("finanzas_facturacion")
            .doc("f-ok2")
            .set({ organizationId: ORG_A, monto: 100 });
        });
        await assertSucceeds(
          ctxRrhhA().collection("liquidaciones_sueldo").doc("l-ok2").get(),
        );
        await assertFails(
          ctxRrhhA().collection("finanzas_facturacion").doc("f-ok2").get(),
        );
      });

      it("RECHAZA leer una colección sensible sin claim rolAplicacion en absoluto (sesión sin refrescar)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("finanzas_facturacion")
            .doc("f-sinclaim")
            .set({ organizationId: ORG_A, monto: 100 });
        });
        const ctxOwnerSinRolAplicacion = testEnv
          .authenticatedContext("user-owner-sin-rolaplicacion", {
            organizationId: ORG_A,
            role: "owner",
          })
          .firestore();
        await assertFails(
          ctxOwnerSinRolAplicacion
            .collection("finanzas_facturacion")
            .doc("f-sinclaim")
            .get(),
        );
      });
    });

    describe("CRM/Legal/Empresa/Activos/Configuración exigen rolAplicacion (segunda pasada RBAC, ago-2026)", () => {
      const ctxGerenteProyectoA = () =>
        testEnv
          .authenticatedContext("user-gerente-proyecto-a", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "GERENTE_PROYECTO",
          })
          .firestore();
      const ctxItoA = () =>
        testEnv
          .authenticatedContext("user-ito-a", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "ITO",
          })
          .firestore();
      const ctxJefeTerrenoA = () =>
        testEnv
          .authenticatedContext("user-jefe-terreno-a2", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "JEFE_TERRENO",
          })
          .firestore();
      const ctxBodegueroA = () =>
        testEnv
          .authenticatedContext("user-bodeguero-a", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "BODEGUERO",
          })
          .firestore();

      it("PERMITE a GERENTE_PROYECTO leer crm_clientes, RECHAZA a JEFE_TERRENO (crm: SUPER_ADMIN/ADMIN/GERENTE_PROYECTO)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("crm_clientes")
            .doc("c1")
            .set({ organizationId: ORG_A, nombre: "Cliente X" });
        });
        await assertSucceeds(
          ctxGerenteProyectoA().collection("crm_clientes").doc("c1").get(),
        );
        await assertFails(
          ctxJefeTerrenoA().collection("crm_clientes").doc("c1").get(),
        );
      });

      it("PERMITE a ITO y GERENTE_PROYECTO leer legal_contratos, RECHAZA a BODEGUERO (legal: SUPER_ADMIN/ADMIN/GERENTE_PROYECTO/ITO)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("legal_contratos")
            .doc("lc1")
            .set({ organizationId: ORG_A, titulo: "Contrato X" });
        });
        await assertSucceeds(
          ctxItoA().collection("legal_contratos").doc("lc1").get(),
        );
        await assertSucceeds(
          ctxGerenteProyectoA().collection("legal_contratos").doc("lc1").get(),
        );
        await assertFails(
          ctxBodegueroA().collection("legal_contratos").doc("lc1").get(),
        );
      });

      it("RECHAZA a GERENTE_PROYECTO y JEFE_TERRENO leer empresa_objetivos (empresa: solo SUPER_ADMIN/ADMIN)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("empresa_objetivos")
            .doc("o1")
            .set({ organizationId: ORG_A, meta: "Crecer 20%" });
        });
        await assertFails(
          ctxGerenteProyectoA().collection("empresa_objetivos").doc("o1").get(),
        );
        await assertFails(
          ctxJefeTerrenoA().collection("empresa_objetivos").doc("o1").get(),
        );
        await assertSucceeds(
          ctxOwnerA().collection("empresa_objetivos").doc("o1").get(),
        );
      });

      it("RECHAZA a GERENTE_PROYECTO leer configuracion_usuarios (configuracion: solo SUPER_ADMIN/ADMIN)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("configuracion_usuarios")
            .doc("u1")
            .set({ organizationId: ORG_A, nombre: "Config Usuario" });
        });
        await assertFails(
          ctxGerenteProyectoA()
            .collection("configuracion_usuarios")
            .doc("u1")
            .get(),
        );
        await assertSucceeds(
          ctxEditorA().collection("configuracion_usuarios").doc("u1").get(), // editor = rolAplicacion ADMIN (fixture base)
        );
      });

      it("PERMITE a JEFE_TERRENO leer activos_maquinaria, RECHAZA a GERENTE_PROYECTO (activos: SUPER_ADMIN/ADMIN/JEFE_TERRENO)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("activos_maquinaria")
            .doc("m1")
            .set({ organizationId: ORG_A, nombre: "Excavadora" });
        });
        await assertSucceeds(
          ctxJefeTerrenoA().collection("activos_maquinaria").doc("m1").get(),
        );
        await assertFails(
          ctxGerenteProyectoA()
            .collection("activos_maquinaria")
            .doc("m1")
            .get(),
        );
      });

      it("un OWNER (rolAplicacion SUPER_ADMIN por fallback) sigue teniendo acceso a las 5 categorías", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("crm_clientes")
            .doc("c2")
            .set({ organizationId: ORG_A });
          await ctx
            .firestore()
            .collection("legal_contratos")
            .doc("lc2")
            .set({ organizationId: ORG_A });
          await ctx
            .firestore()
            .collection("empresa_objetivos")
            .doc("o2")
            .set({ organizationId: ORG_A });
          await ctx
            .firestore()
            .collection("activos_maquinaria")
            .doc("m2")
            .set({ organizationId: ORG_A });
          await ctx
            .firestore()
            .collection("configuracion_usuarios")
            .doc("u2")
            .set({ organizationId: ORG_A });
        });
        await assertSucceeds(
          ctxOwnerA().collection("crm_clientes").doc("c2").get(),
        );
        await assertSucceeds(
          ctxOwnerA().collection("legal_contratos").doc("lc2").get(),
        );
        await assertSucceeds(
          ctxOwnerA().collection("empresa_objetivos").doc("o2").get(),
        );
        await assertSucceeds(
          ctxOwnerA().collection("activos_maquinaria").doc("m2").get(),
        );
        await assertSucceeds(
          ctxOwnerA().collection("configuracion_usuarios").doc("u2").get(),
        );
      });
    });

    it("permite leer partes legados de la propia organización, pero rechaza escribir en la raíz", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("partes_diarios")
          .doc("pd1")
          .set({ organizationId: ORG_A, fecha: "2026-07-01" });
      });
      await assertSucceeds(
        ctxOwnerA().collection("partes_diarios").doc("pd1").get(),
      );
      await assertFails(
        setDoc(doc(ctxOwnerA(), "partes_diarios/pd2"), {
          organizationId: ORG_A,
        }),
      );
    });

    it("RECHAZA cualquier acceso de un usuario sin organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("apus")
          .doc("apu-3")
          .set({ organizationId: ORG_A });
      });
      await assertFails(ctxOutsider().collection("apus").doc("apu-3").get());
    });
  });

  describe("proyectos/{id} y sus subcolecciones (presupuesto_partidas, edps, etc.)", () => {
    it("permite leer el proyecto y su presupuesto_partidas a cualquier miembro", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p1")
          .set({ organizationId: ORG_A, nombre: "Edificio A" });
      });
      await assertSucceeds(
        ctxLectorA().collection("proyectos").doc("p1").get(),
      );
      await assertSucceeds(
        ctxEditorA()
          .collection("proyectos")
          .doc("p1")
          .collection("presupuesto_partidas")
          .doc("pt1")
          .set({ codigo: "1.1" }),
      );
    });

    it("RECHAZA que lector escriba en subcolecciones del proyecto", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p1b")
          .set({ organizationId: ORG_A });
      });
      await assertFails(
        ctxLectorA()
          .collection("proyectos")
          .doc("p1b")
          .collection("presupuesto_partidas")
          .doc("pt1")
          .set({ codigo: "1.1" }),
      );
    });

    it("permite collectionGroup de partes propios y rechaza escrituras cliente", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await db
          .collection("proyectos")
          .doc("rdo-a")
          .set({ organizationId: ORG_A });
        await db
          .collection("proyectos")
          .doc("rdo-a")
          .collection("partes_diarios")
          .doc("2026-10-22")
          .set({
            organizationId: ORG_A,
            proyectoId: "rdo-a",
            fecha: "2026-10-22",
          });
        await db
          .collection("proyectos")
          .doc("rdo-b")
          .set({ organizationId: ORG_B });
        await db
          .collection("proyectos")
          .doc("rdo-b")
          .collection("partes_diarios")
          .doc("2026-10-22")
          .set({
            organizationId: ORG_B,
            proyectoId: "rdo-b",
            fecha: "2026-10-22",
          });
      });

      const propios = await assertSucceeds(
        getDocs(
          query(
            collectionGroup(ctxOwnerA(), "partes_diarios"),
            where("organizationId", "==", ORG_A),
          ),
        ),
      );
      expect(propios.docs.map((doc) => doc.data().proyectoId)).toEqual([
        "rdo-a",
      ]);
      await assertFails(
        setDoc(doc(ctxOwnerA(), "proyectos/rdo-a/partes_diarios/2026-10-23"), {
          organizationId: ORG_A,
        }),
      );
      await assertFails(
        updateDoc(
          doc(ctxEditorA(), "proyectos/rdo-a/partes_diarios/2026-10-22"),
          { fecha: "2026-10-21" },
        ),
      );
    });

    it("RECHAZA leer partidas de un proyecto de otra organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p2")
          .set({ organizationId: ORG_B });
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p2")
          .collection("presupuesto_partidas")
          .doc("pt1")
          .set({ codigo: "1.1" });
      });
      await assertFails(
        ctxOwnerA()
          .collection("proyectos")
          .doc("p2")
          .collection("presupuesto_partidas")
          .doc("pt1")
          .get(),
      );
    });
  });

  describe("proyectos/{id}/asistente_* — Asistentes de obra (solo el servidor escribe)", () => {
    async function seedProyecto(id = "pa", org = ORG_A) {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await db.collection("proyectos").doc(id).set({ organizationId: org });
        await db
          .collection("proyectos")
          .doc(id)
          .collection("asistente_contratos")
          .doc("r1")
          .set({ citas: [{ verificada: true }] });
      });
    }
    const ref = (
      ctx: ReturnType<typeof ctxOwnerA>,
      id = "pa",
      col = "asistente_contratos",
    ) => ctx.collection("proyectos").doc(id).collection(col).doc("r1");

    it("PERMITE leer a los roles del equipo; RECHAZA a un cliente (H8)", async () => {
      await seedProyecto();
      await assertFails(ref(ctxLectorA()).get());
      await assertSucceeds(ref(ctxEditorA()).get());
    });

    it("RECHAZA que owner o editor escriban desde el cliente (no pueden marcar citas como verificadas)", async () => {
      await seedProyecto();
      await assertFails(
        ref(ctxOwnerA()).update({
          citas: [{ verificada: true, cita: "inventada" }],
        }),
      );
      await assertFails(ref(ctxEditorA()).set({ citas: [] }));
      await assertFails(ref(ctxOwnerA()).delete());
      await assertFails(
        ref(ctxOwnerA(), "pa", "asistente_reuniones").set({ acta: "x" }),
      );
    });

    it("RECHAZA leer a otra organización", async () => {
      await seedProyecto();
      await assertFails(ref(ctxOutsider()).get());
    });

    it("las demás subcolecciones del proyecto siguen escribibles por owner/editor", async () => {
      await seedProyecto();
      await assertSucceeds(
        ref(ctxEditorA(), "pa", "presupuesto_partidas").set({ codigo: "1.1" }),
      );
    });
  });

  describe("tramites_dom (resuelve organizationId vía el proyecto padre)", () => {
    it("permite leer un trámite cuyo proyecto es de su organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p3")
          .set({ organizationId: ORG_A });
        await ctx
          .firestore()
          .collection("tramites_dom")
          .doc("t1")
          .set({ proyectoId: "p3" });
      });
      await assertSucceeds(
        ctxOwnerA().collection("tramites_dom").doc("t1").get(),
      );
    });

    it("RECHAZA leer un trámite de un proyecto de otra organización", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc("p4")
          .set({ organizationId: ORG_B });
        await ctx
          .firestore()
          .collection("tramites_dom")
          .doc("t2")
          .set({ proyectoId: "p4" });
      });
      await assertFails(ctxOwnerA().collection("tramites_dom").doc("t2").get());
    });
  });

  describe("Modelos paralelos: organizaciones/*/proyectos anidado, empresas/, obras/, alertas/", () => {
    it("PERMITE consultar (list) una subcolección de la organización que cae en el catch-all (proveedores)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("proveedores")
          .doc("p1")
          .set({ razonSocial: "Áridos SpA", estado: "activo" });
      });
      // H6: los proveedores los leen abastecimiento y finanzas, no un cliente.
      await assertFails(
        ctxLectorA().collection("organizaciones").doc(ORG_A).collection("proveedores").get(),
      );
      const ref = ctxEditorA()
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("proveedores");
      await assertSucceeds(ref.get());
      await assertSucceeds(ref.where("estado", "==", "activo").get());
      await assertFails(
        ctxOutsider()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("proveedores")
          .get(),
      );
    });

    it("permite a owner/editor leer/escribir programacion_tareas anidado; RECHAZA a lector escribir", async () => {
      await assertSucceeds(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("proyectos")
          .doc("proj1")
          .collection("programacion_tareas")
          .doc("t1")
          .set({ nombre: "Excavación" }),
      );
      await assertFails(
        ctxLectorA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("proyectos")
          .doc("proj1")
          .collection("programacion_tareas")
          .doc("t2")
          .set({ nombre: "Hormigonado" }),
      );
    });

    it("RECHAZA lo mismo si no es miembro de esa organización", async () => {
      await assertFails(
        ctxOutsider()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("proyectos")
          .doc("proj1")
          .collection("programacion_tareas")
          .doc("t1")
          .set({ nombre: "Excavación" }),
      );
    });

    it("empresas/{orgId}/counters/oc — permite a owner, rechaza a lector y a un ajeno", async () => {
      // Etapa 2 (ene-2027): el contador exige la forma real que escribe la app
      // ({ ultimo, year }, ver solicitudesRepository); antes este caso usaba
      // { numero } y la regla aceptaba cualquier cosa.
      const year = new Date().getUTCFullYear();
      await assertSucceeds(
        ctxOwnerA()
          .collection("empresas")
          .doc(ORG_A)
          .collection("counters")
          .doc("oc")
          .set({ ultimo: 1, year }),
      );
      await assertFails(
        ctxLectorA()
          .collection("empresas")
          .doc(ORG_A)
          .collection("counters")
          .doc("oc")
          .set({ ultimo: 2, year }),
      );
      await assertFails(
        ctxOutsider()
          .collection("empresas")
          .doc(ORG_A)
          .collection("counters")
          .doc("oc")
          .get(),
      );
    });

    it("obras/{empresaId}/** — regla legado retirada (migración Paso 3, 21-jul-2026): cae al fallback deny-all", async () => {
      // El modelo paralelo obras/{empresaId}/proyectos/{id}/** fue reemplazado
      // por proyectos/{id}/** (canónico). El backfill (scripts/backfill-
      // partes-diarios.ts) confirmó 0 documentos en el path legado en
      // producción, y ningún código sigue leyendo/escribiendo obras/ en
      // Firestore. La regla se retiró; ahora cualquier acceso a obras/ debe
      // fallar por el fallback "denegar todo lo demás", incluso para un
      // editor legítimo de la organización.
      await assertFails(
        ctxEditorA()
          .collection("obras")
          .doc(ORG_A)
          .collection("proyectos")
          .doc("pr1")
          .collection("partidas")
          .doc("pa1")
          .set({ cantidad: 10 }),
      );
      await assertFails(
        ctxOutsider()
          .collection("obras")
          .doc(ORG_A)
          .collection("proyectos")
          .doc("pr1")
          .collection("partidas")
          .doc("pa1")
          .get(),
      );
    });

    it("alertas/{orgId}/items/{id} — sin campo organizationId propio, tenancy por path", async () => {
      await assertSucceeds(
        ctxOwnerA()
          .collection("alertas")
          .doc(ORG_A)
          .collection("items")
          .doc("a1")
          .set({ tipo: "STOCK_MINIMO", resuelta: false }),
      );
      await assertSucceeds(
        ctxLectorA()
          .collection("alertas")
          .doc(ORG_A)
          .collection("items")
          .doc("a1")
          .get(),
      );
      await assertFails(
        ctxOutsider()
          .collection("alertas")
          .doc(ORG_A)
          .collection("items")
          .doc("a1")
          .get(),
      );
    });
  });

  describe("users/{uid} y usuarios/{uid} (perfil propio)", () => {
    it("permite al dueño escribir su propio perfil en ambas colecciones", async () => {
      const db = testEnv.authenticatedContext(OWNER_A).firestore();
      await assertSucceeds(
        db.collection("users").doc(OWNER_A).set({ nombre: "A" }),
      );
      await assertSucceeds(
        db.collection("usuarios").doc(OWNER_A).set({ nombre: "A" }),
      );
    });

    it("RECHAZA que otro usuario escriba el perfil ajeno", async () => {
      await assertFails(
        ctxOutsider()
          .collection("users")
          .doc(OWNER_A)
          .set({ nombre: "Hackeado" }),
      );
    });
  });

  describe("qr_tokens (lectura solo para miembros, creación/revocación solo owner/editor) y fallback", () => {
    /**
     * ⚠ Este test antes afirmaba lo contrario ("permite lectura pública de un
     * qr_token sin autenticación") y pasaba en verde, blindando una fuga:
     * `allow read: if true` dejaba que cualquiera obtuviera organizationId,
     * nombre de la obra y geocerca GPS, y con ese orgId encadenara la lectura
     * de la nómina completa. Un test puede consagrar un bug tan fácilmente
     * como puede prevenirlo. La validación del QR vive ahora en
     * /api/asistencia/qr/[token] con Admin SDK.
     */
    it("RECHAZA la lectura anónima de un qr_token (fuga cross-tenant cerrada)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("qr_tokens")
          .doc("tok1")
          .set({ organizationId: ORG_A, activo: true });
      });
      await assertFails(ctxAnon().collection("qr_tokens").doc("tok1").get());
    });

    it("permite a un miembro de la organización leer su propio qr_token", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("qr_tokens")
          .doc("tok1b")
          .set({ organizationId: ORG_A, activo: true });
      });
      await assertSucceeds(
        ctxOwnerA().collection("qr_tokens").doc("tok1b").get(),
      );
    });

    it("permite a owner/editor crear un qr_token; RECHAZA a lector", async () => {
      await assertSucceeds(
        ctxOwnerA().collection("qr_tokens").doc("tok2").set({
          organizationId: ORG_A,
          proyectoId: "p1",
          activo: true,
          geocerca: null,
        }),
      );
      await assertFails(
        ctxLectorA().collection("qr_tokens").doc("tok3").set({
          organizationId: ORG_A,
          proyectoId: "p1",
          activo: true,
          geocerca: null,
        }),
      );
    });

    it("RECHAZA cualquier acceso a una colección no reconocida (fallback deny-all)", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("coleccion_inventada_xyz")
          .doc("x")
          .set({ a: 1 }),
      );
    });
  });

  describe("Asistencia — marcajes_asistencia/asistencia_tails/audit_log_asistencia/resumen_jornada escriben solo vía Admin SDK", () => {
    /**
     * ⚠ Antes `marcajes_asistencia` aceptaba `create` de cualquier usuario
     * autenticado (incluido anónimo) con solo `isAuth()` + presencia de keys —
     * nunca validaba que `timestamp`/`hash` fueran correctos (Firestore Rules
     * no puede calcular SHA-256). Un trabajador podía fabricar un timestamp
     * con el reloj de su celular y la cadena de hashes lo aceptaba igual,
     * invalidando la garantía de inalterabilidad de la Resolución Exenta N°38.
     * Además `asistencia_tails` nunca tuvo regla propia y caía en el catch-all
     * `esOwnerOEditor(orgId)` — un trabajador anónimo de QR nunca lo cumple,
     * así que ese write ya fallaba en producción de todos modos.
     *
     * Ahora la única vía de escritura es POST /api/asistencia/marcar (Admin
     * SDK, que corre con privilegios de servidor y bypassa estas reglas). El
     * cliente — sea miembro, anónimo o ajeno — nunca debe poder escribir
     * ninguna de estas cuatro colecciones directamente.
     */
    it("RECHAZA crear un marcaje directo, incluso siendo owner de la organización", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("marcajes_asistencia")
          .doc("m1")
          .set({
            organizationId: ORG_A,
            proyectoId: "p1",
            trabajadorId: "11.111.111-1",
            tipo: "entrada",
            timestamp: Date.now(),
            metodo: "qr_scan",
            hashPrevio: "GENESIS",
            hash: "fake",
            estado: "valido",
          }),
      );
    });

    it("RECHAZA update y delete de un marcaje existente (inmutabilidad legal)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("marcajes_asistencia")
          .doc("m2")
          .set({ organizationId: ORG_A, estado: "valido" });
      });
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("marcajes_asistencia")
          .doc("m2")
          .update({ estado: "anulado" }),
      );
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("marcajes_asistencia")
          .doc("m2")
          .delete(),
      );
    });

    it("RECHAZA escribir asistencia_tails directamente (antes rota para anónimos, ahora cerrada para todos)", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("asistencia_tails")
          .doc("11.111.111-1")
          .set({ hash: "fake" }),
      );
      await assertFails(
        ctxAnon()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("asistencia_tails")
          .doc("11.111.111-1")
          .set({ hash: "fake" }),
      );
    });

    it("RECHAZA crear audit_log_asistencia directo", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("audit_log_asistencia")
          .doc("a1")
          .set({ organizationId: ORG_A, accion: "creado" }),
      );
    });

    it("RECHAZA escribir resumen_jornada directo, pero sí permite leerlo a un miembro", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("resumen_jornada")
          .doc("r1")
          .set({ organizationId: ORG_A, trabajadorId: "x" }),
      );
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("resumen_jornada")
          .doc("r1")
          .set({ organizationId: ORG_A, trabajadorId: "x" });
      });
      await assertSucceeds(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("resumen_jornada")
          .doc("r1")
          .get(),
      );
    });
  });

  describe("organizaciones/{orgId}/uso_ia — contador de cuota de IA (solo servidor escribe)", () => {
    const usoRef = (ctx: ReturnType<typeof ctxOwnerA>, orgId = ORG_A) =>
      ctx
        .collection("organizaciones")
        .doc(orgId)
        .collection("uso_ia")
        .doc("2026-10");

    async function seedUso(orgId = ORG_A) {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(orgId)
          .collection("uso_ia")
          .doc("2026-10")
          .set({
            mes: "2026-10",
            consultas: 42,
            porAsistente: { lookahead: 42 },
          });
      });
    }

    it("PERMITE leer el contador a un miembro con rol de aplicación ADMIN/SUPER_ADMIN", async () => {
      await seedUso();
      await assertSucceeds(usoRef(ctxOwnerA()).get()); // SUPER_ADMIN
      await assertSucceeds(usoRef(ctxEditorA()).get()); // ADMIN
    });

    it("RECHAZA leer el contador a un miembro sin rol admin (lector/CLIENTE, GERENTE_PROYECTO)", async () => {
      await seedUso();
      await assertFails(usoRef(ctxLectorA()).get());
      const ctxGerente = testEnv
        .authenticatedContext("user-gerente", {
          organizationId: ORG_A,
          role: "editor",
          rolAplicacion: "GERENTE_PROYECTO",
        })
        .firestore();
      await assertFails(usoRef(ctxGerente).get());
    });

    it("RECHAZA a un usuario de otra organización o sin claim leer el contador de ORG_A", async () => {
      await seedUso();
      await assertFails(usoRef(ctxOutsider()).get());
      await assertFails(usoRef(ctxNoClaim()).get());
      await assertFails(usoRef(ctxAnon()).get());
    });

    it("RECHAZA a un usuario de ORG_A leer el contador de ORG_B (aislamiento entre tenants)", async () => {
      await seedUso(ORG_B);
      await assertFails(usoRef(ctxOwnerA(), ORG_B).get());
    });

    it("RECHAZA que el cliente escriba el contador, incluso owner/SUPER_ADMIN (no se puede reiniciar la cuota)", async () => {
      await seedUso();
      await assertFails(
        usoRef(ctxOwnerA()).set({ mes: "2026-10", consultas: 0 }),
      );
      await assertFails(usoRef(ctxOwnerA()).update({ consultas: 0 }));
      await assertFails(usoRef(ctxOwnerA()).delete());
      await assertFails(
        usoRef(ctxEditorA()).set({ mes: "2026-10", consultas: 0 }),
      );
    });

    it("RECHAZA crear el documento del mes desde el cliente (no hay doc previo)", async () => {
      await assertFails(
        usoRef(ctxOwnerA()).set({ mes: "2026-10", consultas: 0 }),
      );
    });

    it("RECHAZA listar la colección a un miembro sin rol admin", async () => {
      await seedUso();
      await assertFails(
        ctxLectorA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("uso_ia")
          .get(),
      );
      await assertSucceeds(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("uso_ia")
          .get(),
      );
    });
  });

  describe("Cost Ledger y Obra Forecast (G-03 Tenant Isolation)", () => {
    it("PERMITE a un owner crear una entrada en cost_ledger si orgId coincide y tiene rol financiero", async () => {
      await assertSucceeds(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("cost_ledger")
          .doc("entry1")
          .set({
            id: "entry1",
            orgId: ORG_A,
            obraId: "O-1",
            tipo: "COMPROMETIDO",
            categoria: "MATERIALES",
            monto: { amount: 1000, currency: "CLP" },
            signo: 1,
            origenTipo: "OC",
            origenId: "OC-1",
            fecha: "2026-08-01",
            creadoPor: OWNER_A,
            idempotencyKey: "abc",
          }),
      );
    });

    it("RECHAZA a un owner crear una entrada en cost_ledger si intenta inyectar datos en otra orgId (Tenant Isolation)", async () => {
      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_B)
          .collection("cost_ledger")
          .doc("entry1")
          .set({
            id: "entry1",
            orgId: ORG_B,
            obraId: "O-1",
            tipo: "COMPROMETIDO",
            categoria: "MATERIALES",
            monto: { amount: 1000, currency: "CLP" },
            signo: 1,
            origenTipo: "OC",
            origenId: "OC-1",
            fecha: "2026-08-01",
            creadoPor: OWNER_A,
            idempotencyKey: "abc",
          }),
      );
    });

    it("RECHAZA borrar entradas de cost_ledger (inmutabilidad)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("cost_ledger")
          .doc("entry2")
          .set({ orgId: ORG_A, monto: 1000 });
      });

      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("cost_ledger")
          .doc("entry2")
          .delete(),
      );
    });

    it("PERMITE leer y actualizar obra_forecast a un editor con rol de GERENTE_PROYECTO", async () => {
      // Necesitamos un contexto con GERENTE_PROYECTO
      const ctxGerente = testEnv
        .authenticatedContext("user-gerente", {
          organizationId: ORG_A,
          role: "editor",
          rolAplicacion: "GERENTE_PROYECTO",
        })
        .firestore();

      await assertSucceeds(
        ctxGerente
          .collection("organizaciones")
          .doc(ORG_A)
          .collection("obra_forecast")
          .doc("O-1")
          .set({
            orgId: ORG_A,
            bac: { amount: 1000, currency: "CLP" },
          }),
      );
    });

    it("RECHAZA a un usuario de ORG_A leer el cost_ledger de ORG_B", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("organizaciones")
          .doc(ORG_B)
          .collection("cost_ledger")
          .doc("secret-entry")
          .set({ orgId: ORG_B, monto: 50000 });
      });

      await assertFails(
        ctxOwnerA()
          .collection("organizaciones")
          .doc(ORG_B)
          .collection("cost_ledger")
          .doc("secret-entry")
          .get(),
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // rrhh_produccion (Oleada 3) — Tratos por trabajador
  //   * Coleccion plana en raiz de DB, tenancy por organizationId.
  //   * Inmutabilidad parcial:
  //       - Si liquidacionId != null -> allow update: if false
  //       - Si validado == true      -> allow delete: if false
  //   * Reglas en firestore.rules lineas 773-789.
  // ───────────────────────────────────────────────────────────────────────────
  describe("rrhh_produccion — tratos por trabajador (Oleada 3)", () => {
    async function seedProduccion(
      docId: string,
      overrides: Record<string, unknown> = {},
    ) {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("rrhh_produccion")
          .doc(docId)
          .set({ organizationId: ORG_A, trabajadorId: "t1", monto: 100000, ...overrides });
      });
    }

    it("PERMITE a un editor crear un registro de produccion en su org", async () => {
      await assertSucceeds(
        ctxEditorA()
          .collection("rrhh_produccion")
          .doc("prod-new-1")
          .set({ organizationId: ORG_A, trabajadorId: "t1", monto: 80000 }),
      );
    });

    it("RECHAZA a un lector crear un registro de produccion", async () => {
      await assertFails(
        ctxLectorA()
          .collection("rrhh_produccion")
          .doc("prod-new-2")
          .set({ organizationId: ORG_A, trabajadorId: "t1", monto: 80000 }),
      );
    });

    it("RECHAZA a un outsider leer registros de produccion de ORG_A", async () => {
      await seedProduccion("prod-outsider");
      await assertFails(
        ctxOutsider()
          .collection("rrhh_produccion")
          .doc("prod-outsider")
          .get(),
      );
    });

    it("PERMITE editar un registro NO liquidado", async () => {
      await seedProduccion("prod-editable", { liquidacionId: null });
      await assertSucceeds(
        updateDoc(
          doc(ctxEditorA(), "rrhh_produccion/prod-editable"),
          { monto: 90000, organizationId: ORG_A },
        ),
      );
    });

    it("RECHAZA editar un registro YA liquidado (liquidacionId presente)", async () => {
      await seedProduccion("prod-liquidado", { liquidacionId: "liq-oct-2026" });
      await assertFails(
        updateDoc(
          doc(ctxEditorA(), "rrhh_produccion/prod-liquidado"),
          { monto: 0, organizationId: ORG_A },
        ),
      );
    });

    it("PERMITE borrar un registro no validado", async () => {
      await seedProduccion("prod-borrable", { validado: false });
      await assertSucceeds(
        ctxEditorA()
          .collection("rrhh_produccion")
          .doc("prod-borrable")
          .delete(),
      );
    });

    it("RECHAZA borrar un registro validado por el jefe de obra", async () => {
      await seedProduccion("prod-validado", { validado: true });
      await assertFails(
        ctxEditorA()
          .collection("rrhh_produccion")
          .doc("prod-validado")
          .delete(),
      );
    });

    it("RECHAZA cross-tenant: editor de ORG_A no puede leer produccion de ORG_B", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("rrhh_produccion")
          .doc("prod-org-b")
          .set({ organizationId: ORG_B, trabajadorId: "t9", monto: 200000 });
      });
      await assertFails(
        ctxEditorA()
          .collection("rrhh_produccion")
          .doc("prod-org-b")
          .get(),
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // recepciones_oc (Oleada 3) — Recepcion de ordenes de compra
  //   * Subcoleccion: proyectos/{proyectoId}/recepciones_oc/{id}
  //   * Escritura SOLO via Admin SDK (procesarRecepcionOCAction):
  //       allow write: if coleccion != 'recepciones_oc'
  //   * Lectura: cualquier miembro de la org duena del proyecto.
  //   * Reglas en firestore.rules lineas 844-856.
  // ───────────────────────────────────────────────────────────────────────────
  describe("recepciones_oc — recepcion de OC (Oleada 3)", () => {
    const PROYECTO_REC_A = "proy-oc-a";
    const PROYECTO_REC_B = "proy-oc-b";

    async function seedRecepcion(proyectoId: string, docId: string, org: string) {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await db.collection("proyectos").doc(proyectoId).set({ organizationId: org });
        await db
          .collection("proyectos")
          .doc(proyectoId)
          .collection("recepciones_oc")
          .doc(docId)
          .set({
            ocId: "oc-001",
            fecha: "2026-10-30",
            cantidadRecibida: 10,
            organizationId: org,
          });
      });
    }

    it("PERMITE a un miembro leer una recepcion de su proyecto", async () => {
      await seedRecepcion(PROYECTO_REC_A, "rec-1", ORG_A);
      await assertSucceeds(
        ctxLectorA()
          .collection("proyectos")
          .doc(PROYECTO_REC_A)
          .collection("recepciones_oc")
          .doc("rec-1")
          .get(),
      );
    });

    it("RECHAZA a un outsider leer recepciones del proyecto de ORG_A", async () => {
      await seedRecepcion(PROYECTO_REC_A, "rec-2", ORG_A);
      await assertFails(
        ctxOutsider()
          .collection("proyectos")
          .doc(PROYECTO_REC_A)
          .collection("recepciones_oc")
          .doc("rec-2")
          .get(),
      );
    });

    it("RECHAZA crear una recepcion directamente desde el cliente (solo Admin SDK)", async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("proyectos").doc(PROYECTO_REC_A).set({ organizationId: ORG_A });
      });
      await assertFails(
        ctxEditorA()
          .collection("proyectos")
          .doc(PROYECTO_REC_A)
          .collection("recepciones_oc")
          .doc("rec-intento")
          .set({ ocId: "oc-002", cantidadRecibida: 5, organizationId: ORG_A }),
      );
    });

    it("RECHAZA editar una recepcion existente (solo Admin SDK)", async () => {
      await seedRecepcion(PROYECTO_REC_A, "rec-3", ORG_A);
      await assertFails(
        updateDoc(
          doc(ctxEditorA(), "proyectos/" + PROYECTO_REC_A + "/recepciones_oc/rec-3"),
          { cantidadRecibida: 99 },
        ),
      );
    });

    it("RECHAZA borrar una recepcion (solo Admin SDK)", async () => {
      await seedRecepcion(PROYECTO_REC_A, "rec-4", ORG_A);
      await assertFails(
        ctxEditorA()
          .collection("proyectos")
          .doc(PROYECTO_REC_A)
          .collection("recepciones_oc")
          .doc("rec-4")
          .delete(),
      );
    });

    it("RECHAZA cross-tenant: miembro de ORG_A no lee recepciones de proyecto de ORG_B", async () => {
      await seedRecepcion(PROYECTO_REC_B, "rec-5", ORG_B);
      await assertFails(
        ctxEditorA()
          .collection("proyectos")
          .doc(PROYECTO_REC_B)
          .collection("recepciones_oc")
          .doc("rec-5")
          .get(),
      );
    });
  });

  describe("Trazabilidad de precios unitarios y adicionales (Oleada 4)", () => {
    const PROY_A = "proy-oleada4-a";
    const PRES_A = "pres-oleada4-a";

    beforeEach(async () => {
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("proyectos").doc(PROY_A).set({
          nombre: "Edificio Horizonte",
          organizationId: ORG_A,
        });
        await ctx.firestore().collection("presupuestos").doc(PRES_A).set({
          nombre: "Presupuesto Inicial Horizonte",
          organizationId: ORG_A,
        });
      });
    });

    describe("presupuestos/{id}/historialPrecios — append-only", () => {
      it("permite a editor crear un registro de cambio de precio", async () => {
        await assertSucceeds(
          ctxEditorA()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .set({
              partidaId: "part-1",
              precioAnterior: 50000,
              precioNuevo: 55000,
              fecha: "2026-10-30T10:00:00Z",
              usuarioId: EDITOR_A,
              motivo: "Reajuste contractual IPC",
            }),
        );
      });

      it("permite a miembro leer el historial de precios", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .set({
              partidaId: "part-1",
              precioAnterior: 50000,
              precioNuevo: 55000,
              fecha: "2026-10-30T10:00:00Z",
              usuarioId: EDITOR_A,
              motivo: "Reajuste contractual IPC",
            });
        });

        await assertSucceeds(
          ctxLectorA()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .get(),
        );
      });

      it("RECHAZA modificar (update) un registro de historial (append-only inmutable)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .set({
              partidaId: "part-1",
              precioAnterior: 50000,
              precioNuevo: 55000,
              fecha: "2026-10-30T10:00:00Z",
              usuarioId: EDITOR_A,
              motivo: "Reajuste original",
            });
        });

        await assertFails(
          updateDoc(
            doc(ctxEditorA(), "presupuestos/" + PRES_A + "/historialPrecios/hist-1"),
            { motivo: "Motivo alterado" },
          ),
        );
      });

      it("RECHAZA borrar (delete) un registro de historial (append-only inmutable)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .set({
              partidaId: "part-1",
              precioAnterior: 50000,
              precioNuevo: 55000,
              fecha: "2026-10-30T10:00:00Z",
              usuarioId: EDITOR_A,
              motivo: "Reajuste",
            });
        });

        await assertFails(
          ctxEditorA()
            .collection("presupuestos")
            .doc(PRES_A)
            .collection("historialPrecios")
            .doc("hist-1")
            .delete(),
        );
      });
    });

    describe("proyectos/{id}/adicionales — solo el servidor escribe (ene-2027)", () => {
      const ctxJefeTerreno = () =>
        testEnv
          .authenticatedContext("user-jt", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "JEFE_TERRENO",
          })
          .firestore();

      const ctxDirectorObra = () =>
        testEnv
          .authenticatedContext("user-do", {
            organizationId: ORG_A,
            role: "editor",
            rolAplicacion: "GERENTE_PROYECTO",
          })
          .firestore();

      it("RECHAZA al navegador registrar un adicional, aunque sea solicitado (lo crea crearAdicionalAction)", async () => {
        await assertFails(
          ctxJefeTerreno()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-1")
            .set({
              numero: 1,
              descripcion: "Ampliación de vereda norte",
              montoNeto: 3500000,
              fechaPactada: "2026-10-28",
              estado: "solicitado",
            }),
        );
      });

      it("RECHAZA a jefe de terreno crear un adicional directamente en estado aprobado", async () => {
        await assertFails(
          ctxJefeTerreno()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-auto-aprobado")
            .set({
              numero: 2,
              descripcion: "Auto aprobado sin autorización",
              montoNeto: 5000000,
              fechaPactada: "2026-10-28",
              estado: "aprobado",
            }),
        );
      });

      it("RECHAZA a jefe de terreno pasar un adicional solicitado a aprobado", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-solicitado")
            .set({
              numero: 3,
              descripcion: "Muro perimetral adicional",
              montoNeto: 7000000,
              fechaPactada: "2026-10-28",
              estado: "solicitado",
            });
        });

        await assertFails(
          updateDoc(
            doc(ctxJefeTerreno(), "proyectos/" + PROY_A + "/adicionales/ad-solicitado"),
            { estado: "aprobado" },
          ),
        );
      });

      it("RECHAZA incluso a director de obra aprobar desde el navegador (lo hace el servidor)", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-para-aprobar")
            .set({
              numero: 4,
              descripcion: "Portón corredizo motorizado",
              montoNeto: 2800000,
              fechaPactada: "2026-10-28",
              estado: "solicitado",
            });
        });

        await assertFails(
          updateDoc(
            doc(ctxDirectorObra(), "proyectos/" + PROY_A + "/adicionales/ad-para-aprobar"),
            { estado: "aprobado", aprobadoPor: "user-do" },
          ),
        );
      });

      it("RECHAZA cambiar el monto de un adicional aprobado desde el navegador", async () => {
        await assertFails(
          updateDoc(
            doc(ctxDirectorObra(), "proyectos/" + PROY_A + "/adicionales/ad-para-aprobar"),
            { montoNeto: 1 },
          ),
        );
      });

      it("RECHAZA borrar un adicional que ya fue aprobado", async () => {
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
          await ctx
            .firestore()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-aprobado-firme")
            .set({
              numero: 5,
              descripcion: "Cámara desgrasadora adicional",
              montoNeto: 1800000,
              fechaPactada: "2026-10-28",
              estado: "aprobado",
            });
        });

        await assertFails(
          ctxDirectorObra()
            .collection("proyectos")
            .doc(PROY_A)
            .collection("adicionales")
            .doc("ad-aprobado-firme")
            .delete(),
        );
      });
    });

    describe("Colecciones estrictamente protegidas a nivel de servidor (Admin SDK)", () => {
      it("RECHAZA lectura y escritura directa de denuncias_karin para cualquier usuario cliente", async () => {
        // Bloqueo total desde el cliente para proteger la confidencialidad de la Ley Karin (Ley 21.643)
        await assertFails(
          ctxOwnerA()
            .collection("denuncias_karin")
            .doc("denuncia-123")
            .set({
              organizationId: ORG_A,
              denunciante: "Confidencial",
              motivo: "Acoso",
            }),
        );

        await assertFails(
          ctxOwnerA()
            .collection("denuncias_karin")
            .doc("denuncia-123")
            .get(),
        );

        await assertFails(
          ctxOutsider()
            .collection("denuncias_karin")
            .doc("denuncia-999")
            .set({
              organizationId: "otra-org",
            }),
        );
      });

      it("RECHAZA escritura de uso_ia desde el cliente (solo el servidor puede actualizar consumo IA)", async () => {
        await assertFails(
          ctxOwnerA()
            .collection("organizaciones")
            .doc(ORG_A)
            .collection("uso_ia")
            .doc("mes_actual")
            .set({
              tokens: 5000,
            }),
        );
      });
    });
  });
});

describe("Organizaciones cruzadas en colecciones planas (S-1)", () => {
  beforeEach(seedOrg);

  it("un editor no puede crear un doc con organizationId de otra org", async () => {
    await assertFails(
      ctxEditorA().collection("rdis").doc("cruz1").set({
        organizationId: ORG_B,
        empresaId: ORG_A,
      }),
    );
  });

  it("un doc con ambos campos coherentes sigue pudiéndose crear", async () => {
    await assertSucceeds(
      ctxEditorA().collection("rdis").doc("ok1").set({
        organizationId: ORG_A,
        empresaId: ORG_A,
      }),
    );
  });

  it("un doc con un solo campo de organización sigue pudiéndose crear y editar", async () => {
    await assertSucceeds(
      ctxEditorA().collection("rdis").doc("ok2").set({
        organizationId: ORG_A,
        estado: "Abierta",
      }),
    );
    await assertSucceeds(
      ctxEditorA().collection("rdis").doc("ok2").update({
        estado: "Cerrada",
      }),
    );
  });

  it("un editor no puede cambiar organizationId de un doc propio", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection("rdis").doc("own").set({
        empresaId: ORG_A,
      });
    });
    await assertFails(
      ctxEditorA().collection("rdis").doc("own").update({
        organizationId: ORG_B,
      }),
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// S-2 — No conformidades de obra y su correlativo
//   proyectos/{id}/no_conformidades/{ncId}
//   proyectos/{id}/contadores/no_conformidades
// Reglas propias, excluidas del comodín de subcolecciones del proyecto (que
// dejaba a cualquier editor reescribir historial y contador). Los flujos
// legítimos son los de src/lib/services/noConformidadesService.ts: crear() con
// el correlativo en una transacción, actualizarTratamiento() y cambiarEstado().
// ─────────────────────────────────────────────────────────────────────────────
describe("No conformidades y su correlativo (S-2)", () => {
  beforeEach(seedOrg);

  const PROY = "proy-nc-a"; // proyecto de ORG_A
  const PROY_B = "proy-nc-b"; // proyecto de ORG_B

  beforeEach(async () => {
    // Las reglas resuelven la organización con get() al documento del proyecto.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db
        .collection("proyectos")
        .doc(PROY)
        .set({ organizationId: ORG_A, nombre: "Edificio Alfa" });
      await db
        .collection("proyectos")
        .doc(PROY_B)
        .set({ organizationId: ORG_B, nombre: "Edificio Beta" });
    });
  });

  type Ctx = ReturnType<typeof ctxEditorA>;
  const ncs = (db: Ctx, proyecto = PROY) =>
    db.collection("proyectos").doc(proyecto).collection("no_conformidades");
  const contador = (db: Ctx, proyecto = PROY) =>
    db
      .collection("proyectos")
      .doc(proyecto)
      .collection("contadores")
      .doc("no_conformidades");

  /** Misma forma que escribe noConformidadesService.crear(). */
  const ncAbierta = (
    extra: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    numero: "NC-001",
    proyectoId: PROY,
    organizationId: ORG_A,
    estado: "Abierta",
    fechaDeteccion: "2026-11-10",
    descripcion: "Nidos de piedra en la losa del nivel 2",
    origen: "inspeccion",
    gravedad: "menor",
    responsable: "Jefe de obra",
    fechaCompromiso: "2026-11-20",
    creadoPor: EDITOR_A,
    creadoEn: "2026-11-10T10:00:00.000Z",
    actualizadoEn: "2026-11-10T10:00:00.000Z",
    historial: [],
    ...extra,
  });
  const entrada = (de: string, a: string) => ({
    fecha: "2026-11-11T12:00:00.000Z",
    uid: EDITOR_A,
    de,
    a,
  });
  const e1 = entrada("Abierta", "En revisión");
  const e2 = entrada("En revisión", "Cerrada");

  async function seedNCRaw(
    id: string,
    datos: Record<string, unknown>,
    proyecto = PROY,
  ) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("proyectos")
        .doc(proyecto)
        .collection("no_conformidades")
        .doc(id)
        .set(datos);
    });
  }
  const seedNC = (id: string, extra: Record<string, unknown> = {}) =>
    seedNCRaw(id, ncAbierta(extra));
  async function seedContador(ultimo: number) {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("proyectos")
        .doc(PROY)
        .collection("contadores")
        .doc("no_conformidades")
        .set({ ultimo });
    });
  }

  describe("alta", () => {
    it("owner y editor registran una NC en estado 'Abierta'", async () => {
      await assertSucceeds(ncs(ctxEditorA()).doc("nc-e").set(ncAbierta()));
      await assertSucceeds(
        ncs(ctxOwnerA())
          .doc("nc-o")
          .set(ncAbierta({ numero: "NC-002", creadoPor: OWNER_A })),
      );
    });

    it("RECHAZA una NC que nace cerrada, en revisión o sin estado", async () => {
      await assertFails(
        ncs(ctxEditorA()).doc("nc-n0").set(ncAbierta({ estado: "Cerrada" })),
      );
      await assertFails(
        ncs(ctxEditorA())
          .doc("nc-n1")
          .set(ncAbierta({ estado: "En revisión" })),
      );
      const sinEstado = ncAbierta();
      delete sinEstado.estado;
      await assertFails(ncs(ctxEditorA()).doc("nc-n2").set(sinEstado));
    });

    it("RECHAZA que un lector cree una NC", async () => {
      await assertFails(ncs(ctxLectorA()).doc("nc-l").set(ncAbierta()));
    });

    it("RECHAZA crear en el proyecto de otra organización, sin claims o sin sesión", async () => {
      await assertFails(
        ncs(ctxOwnerA(), PROY_B)
          .doc("nc-x")
          .set(ncAbierta({ proyectoId: PROY_B, organizationId: ORG_B })),
      );
      await assertFails(ncs(ctxOutsider()).doc("nc-y").set(ncAbierta()));
      await assertFails(ncs(ctxAnon()).doc("nc-z").set(ncAbierta()));
    });
  });

  describe("lectura", () => {
    it("cualquier miembro (lector incluido) lee una NC y lista la subcolección", async () => {
      await seedNC("nc-r");
      await assertSucceeds(ncs(ctxLectorA()).doc("nc-r").get());
      await assertSucceeds(ncs(ctxLectorA()).get());
      await assertSucceeds(ncs(ctxEditorA()).get());
    });

    it("RECHAZA leer NC de un proyecto de otra organización, sin claims o sin sesión", async () => {
      await seedNCRaw(
        "nc-b",
        ncAbierta({ proyectoId: PROY_B, organizationId: ORG_B }),
        PROY_B,
      );
      await assertFails(ncs(ctxOwnerA(), PROY_B).doc("nc-b").get());
      await assertFails(ncs(ctxOwnerA(), PROY_B).get());
      await seedNC("nc-a");
      await assertFails(ncs(ctxOutsider()).doc("nc-a").get());
      await assertFails(ncs(ctxAnon()).doc("nc-a").get());
    });
  });

  describe("edición", () => {
    it("actualizar el tratamiento (causa, acción, responsable) está permitido", async () => {
      await seedNC("nc-t");
      await assertSucceeds(
        ncs(ctxEditorA()).doc("nc-t").update({
          causaRaiz: "Vibrado insuficiente",
          accionCorrectiva: "Demoler y rehacer el paño",
          responsable: "Capataz de hormigones",
          actualizadoEn: "2026-11-11T09:00:00.000Z",
        }),
      );
    });

    it("cambiar de estado agregando UNA entrada al historial está permitido, hasta cerrar", async () => {
      await seedNC("nc-s");
      await assertSucceeds(
        ncs(ctxEditorA())
          .doc("nc-s")
          .update({
            estado: "En revisión",
            actualizadoEn: "2026-11-11T12:00:00.000Z",
            historial: [e1],
          }),
      );
      await assertSucceeds(
        ncs(ctxOwnerA())
          .doc("nc-s")
          .update({
            estado: "Cerrada",
            fechaCierre: "2026-11-12",
            cerradaPor: OWNER_A,
            historial: [e1, e2],
          }),
      );
    });

    it("una NC sin historial previo (anterior al campo) puede iniciarlo", async () => {
      const legado = ncAbierta();
      delete legado.historial;
      await seedNCRaw("nc-legado", legado);
      await assertSucceeds(
        ncs(ctxEditorA())
          .doc("nc-legado")
          .update({ estado: "En revisión", historial: [e1] }),
      );
    });

    it("RECHAZA tocar una NC 'Cerrada' (ni el owner): ni editarla, ni reabrirla", async () => {
      await seedNC("nc-c", {
        estado: "Cerrada",
        fechaCierre: "2026-11-12",
        cerradaPor: OWNER_A,
        historial: [e1, e2],
      });
      await assertFails(
        ncs(ctxOwnerA()).doc("nc-c").update({ descripcion: "Reescrita" }),
      );
      await assertFails(
        ncs(ctxEditorA()).doc("nc-c").update({ estado: "Abierta" }),
      );
      await assertFails(
        ncs(ctxEditorA()).doc("nc-c").update({ fechaCierre: "2026-01-01" }),
      );
    });

    it("RECHAZA cambiar `numero` o `creadoPor`", async () => {
      await seedNC("nc-n");
      await assertFails(
        ncs(ctxEditorA()).doc("nc-n").update({ numero: "NC-999" }),
      );
      await assertFails(
        ncs(ctxEditorA()).doc("nc-n").update({ creadoPor: "otro-uid" }),
      );
    });

    it("el historial solo crece: RECHAZA borrarlo, quitarle entradas o reescribir las anteriores", async () => {
      await seedNC("nc-h", { estado: "En revisión", historial: [e1] });
      const nc = () => ncs(ctxEditorA()).doc("nc-h");
      // Borrar todo el historial, o sacar el campo con un set completo.
      await assertFails(nc().update({ historial: [] }));
      const sinHistorial = ncAbierta({ estado: "En revisión" });
      delete sinHistorial.historial;
      await assertFails(nc().set(sinHistorial));
      // Cambiar la entrada anterior (aunque se agregue otra a continuación).
      await assertFails(
        nc().update({ historial: [{ ...e1, a: "Cerrada" }, e2] }),
      );
      // Reemplazar la entrada anterior por una nueva.
      await assertFails(nc().update({ historial: [e2] }));
      // Control: conservar la entrada anterior y agregar una sí pasa.
      await assertSucceeds(nc().update({ historial: [e1, e2] }));
    });

    it("RECHAZA que un lector o una organización ajena actualicen una NC", async () => {
      await seedNC("nc-u");
      await assertFails(
        ncs(ctxLectorA()).doc("nc-u").update({ accionCorrectiva: "x" }),
      );
      await seedNCRaw(
        "nc-ub",
        ncAbierta({ proyectoId: PROY_B, organizationId: ORG_B }),
        PROY_B,
      );
      await assertFails(
        ncs(ctxEditorA(), PROY_B)
          .doc("nc-ub")
          .update({ accionCorrectiva: "x" }),
      );
    });

    it("RECHAZA borrar una NC (ni el owner)", async () => {
      await seedNC("nc-d");
      await assertFails(ncs(ctxOwnerA()).doc("nc-d").delete());
      await assertFails(ncs(ctxEditorA()).doc("nc-d").delete());
    });
  });

  describe("contador del correlativo (contadores/no_conformidades)", () => {
    it("la transacción de crear() (leer contador, subirlo, crear la NC) sigue permitida", async () => {
      const db = ctxEditorA();
      const crear = (id: string) =>
        db.runTransaction(async (tx) => {
          const c = await tx.get(contador(db));
          const n = (c.exists ? Number(c.data()?.ultimo) || 0 : 0) + 1;
          tx.set(contador(db), { ultimo: n }, { merge: true });
          tx.set(
            ncs(db).doc(id),
            ncAbierta({ numero: `NC-${String(n).padStart(3, "0")}` }),
          );
          return n;
        });
      expect(await assertSucceeds(crear("tx-1"))).toBe(1);
      expect(await assertSucceeds(crear("tx-2"))).toBe(2);
      const final = await contador(db).get();
      expect(final.data()?.ultimo).toBe(2);
    });

    it("RECHAZA bajar o reiniciar el correlativo; subirlo sí", async () => {
      await seedContador(5);
      const c = () => contador(ctxEditorA());
      await assertFails(c().set({ ultimo: 0 }, { merge: true }));
      await assertFails(c().update({ ultimo: 4 }));
      await assertFails(c().set({ ultimo: 1 }));
      await assertSucceeds(c().update({ ultimo: 6 }));
    });

    it("RECHAZA crearlo con un valor que no sea entero ≥ 1, dejarlo inválido o borrarlo", async () => {
      // Aún no existe: la primera escritura es un create.
      await assertFails(contador(ctxEditorA()).set({ ultimo: 0 }));
      await assertFails(contador(ctxEditorA()).set({ otro: 1 }));
      await seedContador(3);
      await assertFails(contador(ctxEditorA()).update({ ultimo: "9" }));
      await assertFails(contador(ctxEditorA()).update({ ultimo: 7.5 }));
      await assertFails(contador(ctxOwnerA()).delete());
    });

    it("un lector lo lee pero no lo escribe; otra organización ni lo lee", async () => {
      await seedContador(3);
      await assertSucceeds(contador(ctxLectorA()).get());
      await assertFails(contador(ctxLectorA()).update({ ultimo: 4 }));
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .collection("proyectos")
          .doc(PROY_B)
          .collection("contadores")
          .doc("no_conformidades")
          .set({ ultimo: 3 });
      });
      await assertFails(contador(ctxOwnerA(), PROY_B).get());
      await assertFails(contador(ctxOwnerA(), PROY_B).update({ ultimo: 4 }));
    });
  });

  it("las demás subcolecciones del proyecto (cde_documentos) siguen escribibles por owner/editor y no por lector", async () => {
    const doc1 = (db: Ctx) =>
      db
        .collection("proyectos")
        .doc(PROY)
        .collection("cde_documentos")
        .doc("d1");
    await assertSucceeds(doc1(ctxEditorA()).set({ nombre: "plano.pdf" }));
    await assertSucceeds(doc1(ctxOwnerA()).update({ estado: "Aprobado" }));
    await assertFails(doc1(ctxLectorA()).update({ estado: "Rechazado" }));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Estados de pago: se crean solo desde el servidor (crearEdpAction)
//   proyectos/{id}/estados_de_pago/{edpId}
//   proyectos/{id}/contadores/edp
// El número, la validación del EDP anterior y los montos los fija la Server
// Action con Admin SDK; desde el 29-dic-2026 el navegador solo los lee (avanzar
// y aprobar pasan por avanzarFlujoEdpAction).
// ─────────────────────────────────────────────────────────────────────────────
describe("Estados de pago solo se crean desde el servidor", () => {
  beforeEach(seedOrg);

  const PROY = "proy-edp-a";

  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db
        .collection("proyectos")
        .doc(PROY)
        .set({ organizationId: ORG_A, nombre: "Edificio Alfa" });
      await db
        .collection("proyectos")
        .doc(PROY)
        .collection("estados_de_pago")
        .doc("edp-1")
        .set({ numeroEdp: 1, flujoEstado: "borrador", montoNetoCobrado: 1000 });
    });
  });

  type Ctx = ReturnType<typeof ctxEditorA>;
  const edps = (db: Ctx) =>
    db.collection("proyectos").doc(PROY).collection("estados_de_pago");

  it("RECHAZA que un editor o el owner creen un EDP desde el navegador", async () => {
    await assertFails(
      edps(ctxEditorA()).doc("edp-falso").set({ numeroEdp: 99, flujoEstado: "borrador" }),
    );
    await assertFails(
      edps(ctxOwnerA()).add({ numeroEdp: 100, flujoEstado: "borrador" }),
    );
  });

  it("nadie avanza ni edita un EDP existente desde el navegador (editor ni lector)", async () => {
    await assertFails(
      edps(ctxEditorA()).doc("edp-1").update({ flujoEstado: "enviado" }),
    );
    await assertFails(
      edps(ctxLectorA()).doc("edp-1").update({ flujoEstado: "aprobado_mandante" }),
    );
  });

  it("el equipo lee los EDP; un lector CLIENTE y otra organización no", async () => {
    await assertSucceeds(edps(ctxEditorA()).doc("edp-1").get());
    await assertSucceeds(
      edps(testEnv.authenticatedContext("ito", { organizationId: ORG_A, role: "lector", rolAplicacion: "ITO" }).firestore())
        .doc("edp-1")
        .get(),
    );
    await assertFails(edps(ctxLectorA()).doc("edp-1").get());
    await assertFails(
      edps(testEnv.authenticatedContext("otro", { organizationId: ORG_B, role: "editor" }).firestore())
        .doc("edp-1")
        .get(),
    );
  });

  it("otras subcolecciones del proyecto siguen creándose desde el cliente", async () => {
    await assertSucceeds(
      ctxEditorA()
        .collection("proyectos")
        .doc(PROY)
        .collection("gastos")
        .doc("g1")
        .set({ monto: 1000 }),
    );
  });

  it("el contador de EDP no se escribe desde el cliente (ni se adelanta ni se crea)", async () => {
    const c = (db: Ctx) =>
      db.collection("proyectos").doc(PROY).collection("contadores").doc("edp");
    await assertFails(c(ctxEditorA()).set({ ultimo: 50 }));
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("proyectos")
        .doc(PROY)
        .collection("contadores")
        .doc("edp")
        .set({ ultimo: 3 });
    });
    await assertFails(c(ctxEditorA()).update({ ultimo: 50 }));
    await assertSucceeds(c(ctxLectorA()).get());
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// correos_salientes — bitácora de correos (Parte 20, 18-nov-2026)
// ─────────────────────────────────────────────────────────────────────────────
describe("correos_salientes: la escribe solo el servidor, la leen los administradores de su organización", () => {
  const sembrar = async (id: string, organizationId: string | null) => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection("correos_salientes").doc(id).set({
        organizationId,
        evento: "liquidacion_emitida",
        destinatario: "ana@correo.cl",
        asunto: "Tu liquidación",
        estado: "fallido",
      });
    });
  };
  const ctxAdminB = () =>
    testEnv
      .authenticatedContext("user-admin-b", {
        organizationId: ORG_B,
        role: "owner",
        rolAplicacion: "SUPER_ADMIN",
      })
      .firestore();

  it("SUPER_ADMIN y ADMIN de la organización leen sus correos", async () => {
    await sembrar("c1", ORG_A);
    await assertSucceeds(ctxOwnerA().collection("correos_salientes").doc("c1").get());
    await assertSucceeds(ctxEditorA().collection("correos_salientes").doc("c1").get());
  });

  it("un rol sin administración, otra organización o un anónimo no los leen", async () => {
    await sembrar("c1", ORG_A);
    await assertFails(ctxLectorA().collection("correos_salientes").doc("c1").get());
    await assertFails(ctxAdminB().collection("correos_salientes").doc("c1").get());
    await assertFails(ctxOutsider().collection("correos_salientes").doc("c1").get());
    await assertFails(ctxAnon().collection("correos_salientes").doc("c1").get());
  });

  it("los correos sin organización (avisos del sistema) no se leen desde el cliente", async () => {
    await sembrar("c2", null);
    await assertFails(ctxOwnerA().collection("correos_salientes").doc("c2").get());
  });

  it("nadie escribe desde el cliente: ni crear, ni cambiar el estado", async () => {
    await assertFails(
      ctxOwnerA().collection("correos_salientes").doc("c3").set({ organizationId: ORG_A, estado: "enviado" }),
    );
    await sembrar("c1", ORG_A);
    await assertFails(ctxOwnerA().collection("correos_salientes").doc("c1").update({ estado: "enviado" }));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// notificaciones — campana de la aplicación (Parte 24, 20-nov-2026)
// ─────────────────────────────────────────────────────────────────────────────
describe("notificaciones: solo el servidor las lee y las escribe", () => {
  it("ningún cliente las lee ni las escribe, ni siquiera el dueño de la organización", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection("notificaciones").doc("n1").set({
        organizationId: ORG_A,
        evento: "vencimientos_rrhh",
        audienciaRoles: ["ADMIN"],
        leidaPor: [],
      });
    });
    await assertFails(ctxOwnerA().collection("notificaciones").doc("n1").get());
    await assertFails(ctxAnon().collection("notificaciones").doc("n1").get());
    await assertFails(ctxOwnerA().collection("notificaciones").doc("n1").update({ leidaPor: ["x"] }));
    await assertFails(
      ctxOwnerA().collection("notificaciones").doc("n2").set({ organizationId: ORG_A, leidaPor: [] }),
    );
  });
});

// ─────────────────────────────────────────────
// trabajadores y config — cerrados a quien no los necesita (nov-2026)
// ─────────────────────────────────────────────
describe("trabajadores: la ficha (sueldo, AFP, datos bancarios) no la lee cualquier miembro", () => {
  const ctxRol = (uid: string, role: "editor" | "lector", rolAplicacion: string) =>
    testEnv
      .authenticatedContext(uid, { organizationId: ORG_A, role, rolAplicacion })
      .firestore();

  const sembrarFicha = async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("trabajadores")
        .doc("t1")
        .set({ organizationId: ORG_A, nombres: "Ana", sueldoBase: 900000, afp: "Modelo" });
    });
  };

  it.each(["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"])(
    "%s sigue leyendo la ficha",
    async (rol) => {
      await sembrarFicha();
      await assertSucceeds(ctxRol(`u-${rol}`, "editor", rol).collection("trabajadores").doc("t1").get());
    },
  );

  // Parte 29: GERENTE_PROYECTO y JEFE_TERRENO ya no leen la ficha (sueldo, banco);
  // usan /api/rrhh/dotacion y /api/finanzas/nomina-proyectada.
  it.each(["GERENTE_PROYECTO", "JEFE_TERRENO", "BODEGUERO", "ITO", "CLIENTE", "SUBCONTRATISTA", "PRESUPUESTADOR"])(
    "RECHAZA a %s leer la ficha del trabajador",
    async (rol) => {
      await sembrarFicha();
      await assertFails(ctxRol(`u-${rol}`, "editor", rol).collection("trabajadores").doc("t1").get());
    },
  );

  it("RECHAZA a un lector aunque su rol de aplicación sea de nómina (la escritura sigue siendo de editores)", async () => {
    await sembrarFicha();
    // Lectura: el rol de aplicación decide. Escritura: además exige tenancy owner/editor.
    await assertFails(
      ctxRol("u-lector-rrhh", "lector", "RRHH").collection("trabajadores").doc("t1").update({ afp: "Otra" }),
    );
  });

  it("RECHAZA una sesión sin claim de rol de aplicación (fail-closed)", async () => {
    await sembrarFicha();
    const sinRol = testEnv
      .authenticatedContext("u-sin-rol", { organizationId: ORG_A, role: "editor" })
      .firestore();
    await assertFails(sinRol.collection("trabajadores").doc("t1").get());
  });

  it("RECHAZA a otra organización y a una sesión anónima", async () => {
    await sembrarFicha();
    await assertFails(ctxOutsider().collection("trabajadores").doc("t1").get());
    await assertFails(ctxAnon().collection("trabajadores").doc("t1").get());
  });

  it("RECHAZA a un bodeguero crear o editar fichas", async () => {
    await sembrarFicha();
    const bodeguero = ctxRol("u-bodeguero", "editor", "BODEGUERO");
    await assertFails(bodeguero.collection("trabajadores").doc("t2").set({ organizationId: ORG_A, nombres: "X" }));
    await assertFails(bodeguero.collection("trabajadores").doc("t1").update({ sueldoBase: 1 }));
  });

  it("RRHH crea y edita fichas de su organización", async () => {
    const rrhh = ctxRol("u-rrhh", "editor", "RRHH");
    // El cliente crea fichas con addDoc (id automático de 20 caracteres): las reglas
    // exigen ese formato desde dic-2026 (SEC-01), no un id elegido a mano.
    const idAuto = "Aa1Bb2Cc3Dd4Ee5Ff6Gg";
    await assertSucceeds(rrhh.collection("trabajadores").doc(idAuto).set({ organizationId: ORG_A, nombres: "Luis" }));
    await assertSucceeds(rrhh.collection("trabajadores").doc(idAuto).update({ nombres: "Luis A." }));
  });

  it("la ruta antigua anidada organizaciones/{org}/trabajadores sigue el mismo criterio", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("trabajadores")
        .doc("12345678-9")
        .set({ nombres: "Ana", sueldoBase: 1 });
    });
    const ruta = (c: ReturnType<typeof ctxRol>) =>
      c.collection("organizaciones").doc(ORG_A).collection("trabajadores").doc("12345678-9").get();
    await assertSucceeds(ruta(ctxRol("u-rrhh2", "editor", "RRHH")));
    await assertFails(ruta(ctxRol("u-bod2", "editor", "BODEGUERO")));
    await assertFails(ruta(ctxLectorA()));
  });
});

describe("organizaciones/{org}/config: credenciales del webhook del ERP solo para el servidor", () => {
  const sembrarConfig = async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("config")
        .doc("erp_webhook")
        .set({ webhookUrl: "https://erp.ejemplo.cl/hook", headers: { Authorization: "Bearer x" } });
    });
  };
  const ref = (c: ReturnType<typeof ctxOwnerA>) =>
    c.collection("organizaciones").doc(ORG_A).collection("config").doc("erp_webhook");

  it("nadie la lee desde el cliente: ni lector, ni editor, ni el dueño", async () => {
    await sembrarConfig();
    await assertFails(ref(ctxLectorA()).get());
    await assertFails(ref(ctxEditorA()).get());
    await assertFails(ref(ctxOwnerA()).get());
  });

  it("nadie la escribe desde el cliente: no se puede cambiar la URL de destino", async () => {
    await sembrarConfig();
    await assertFails(ref(ctxEditorA()).update({ webhookUrl: "https://atacante.example/x" }));
    await assertFails(ref(ctxOwnerA()).set({ webhookUrl: "https://atacante.example/x" }));
    await assertFails(ref(ctxOwnerA()).delete());
  });

  it("otras subcolecciones de la organización siguen funcionando como antes", async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx
        .firestore()
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("proveedores")
        .doc("p1")
        .set({ nombre: "Ferretería" });
    });
    await assertSucceeds(
      ctxEditorA().collection("organizaciones").doc(ORG_A).collection("proveedores").doc("p1").get(),
    );
    await assertSucceeds(
      ctxLectorA().collection("organizaciones").doc(ORG_A).collection("recursos").doc("r1").get(),
    );
  });
});

// ─────────────────────────────────────────────
// usuarios/{uid}.rolAplicacion y alta de organizaciones (nov-2026)
// ─────────────────────────────────────────────
describe("usuarios/users: el rol de aplicación no lo fija el propio usuario", () => {
  const UID = "user-escalador";
  const ctxEditor = () =>
    testEnv
      .authenticatedContext(UID, { organizationId: ORG_A, role: "editor", rolAplicacion: "BODEGUERO" })
      .firestore();

  it.each(["usuarios", "users"])("%s: RECHAZA crear el perfil con rolAplicacion", async (col) => {
    await assertFails(ctxEditor().collection(col).doc(UID).set({ email: "a@b.cl", rolAplicacion: "SUPER_ADMIN" }));
  });

  it.each(["usuarios", "users"])("%s: permite crear el perfil sin rolAplicacion", async (col) => {
    await assertSucceeds(ctxEditor().collection(col).doc(UID).set({ email: "a@b.cl", cargo: "Bodeguero" }));
  });

  it.each(["usuarios", "users"])("%s: RECHAZA subir su propio rolAplicacion (merge o update)", async (col) => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection(col).doc(UID).set({ email: "a@b.cl", rolAplicacion: "BODEGUERO" });
    });
    await assertFails(ctxEditor().collection(col).doc(UID).update({ rolAplicacion: "ADMIN" }));
    await assertFails(ctxEditor().collection(col).doc(UID).set({ rolAplicacion: "ADMIN" }, { merge: true }));
    await assertFails(ctxEditor().collection(col).doc(UID).update({ rolAplicacion: null }));
  });

  it.each(["usuarios", "users"])("%s: el perfil sigue editable (preferencias, cargo) y se conserva el rol", async (col) => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection(col).doc(UID).set({ email: "a@b.cl", rolAplicacion: "BODEGUERO" });
    });
    await assertSucceeds(
      ctxEditor().collection(col).doc(UID).set({ cargo: "Jefe de bodega", preferencias: { tema: "oscuro" } }, { merge: true }),
    );
  });

  it("nadie escribe el perfil de otro usuario", async () => {
    await assertFails(ctxEditor().collection("usuarios").doc("otro-uid").set({ email: "x@y.cl" }));
  });
});

describe("organizaciones: solo se crean con un id propio del usuario", () => {
  const UID = "user-nuevo";
  const ctxNuevo = () => testEnv.authenticatedContext(UID).firestore();
  const datos = { nombre: "Mi empresa", members: { [UID]: "owner" } };

  it("permite crear org_{uid}", async () => {
    await assertSucceeds(ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set(datos));
  });

  it("RECHAZA crear empresa_{uid}_… desde el navegador: las empresas nacen en /api/org/crear (RUT único)", async () => {
    await assertFails(ctxNuevo().collection("organizaciones").doc(`empresa_${UID}_1790000000000`).set(datos));
    await assertFails(
      ctxNuevo()
        .collection("organizaciones")
        .doc(`empresa_${UID}_1790000000000`)
        .set({ ...datos, rut: "76.543.210-3" }),
    );
  });

  it("la organización personal nace sin RUT ni plan", async () => {
    await assertFails(ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set({ ...datos, rut: "76.543.210-3" }));
    await assertFails(ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set({ ...datos, plan: "pro" }));
    await assertSucceeds(ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set({ ...datos, rut: "N/A" }));
  });

  it("RECHAZA reservar el org_{uid} de otra persona antes de que inicie sesión", async () => {
    await assertFails(ctxNuevo().collection("organizaciones").doc("org_uid-de-la-victima").set(datos));
  });

  it("RECHAZA empresa_{otro uid}_… y ids arbitrarios", async () => {
    await assertFails(ctxNuevo().collection("organizaciones").doc("empresa_uid-ajeno_1790000000000").set(datos));
    await assertFails(ctxNuevo().collection("organizaciones").doc("mi-org-cualquiera").set(datos));
    await assertFails(ctxNuevo().collection("organizaciones").doc(`empresa_${UID}_`).set(datos));
  });

  it("sigue exigiendo ser el único dueño", async () => {
    await assertFails(
      ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set({ nombre: "X", members: { [UID]: "owner", otro: "owner" } }),
    );
    await assertFails(
      ctxNuevo().collection("organizaciones").doc(`org_${UID}`).set({ nombre: "X", members: { [UID]: "editor" } }),
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Endurecimiento de reglas de seguridad (auditoría 2026-12-05: H5, H6, H7/H8)
// ─────────────────────────────────────────────────────────────────────────────
describe("H5 — cubicaciones: el comodín de proyectos no anula la restricción de rol", () => {
  const PROY = "proy-cub-h5";
  const ctxRol = (uid: string, role: "owner" | "editor" | "lector", rolAplicacion: string) =>
    testEnv.authenticatedContext(uid, { organizationId: ORG_A, role, rolAplicacion }).firestore();

  beforeEach(async () => {
    await seedOrg();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection("proyectos").doc(PROY).set({ organizationId: ORG_A, nombre: "Obra Cubicación" });
      await db
        .collection("proyectos")
        .doc(PROY)
        .collection("cubicaciones")
        .doc("cub-1")
        .set({ organizationId: ORG_A, proyectoId: PROY, nombre: "Losa piso 1" });
    });
  });

  it("RECHAZA que un BODEGUERO o RRHH (editor sin rol de proyectos) lea o escriba cubicaciones", async () => {
    const bodeguero = ctxRol("u-bod", "editor", "BODEGUERO");
    const rrhh = ctxRol("u-rrhh", "editor", "RRHH");
    await assertFails(bodeguero.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").get());
    await assertFails(
      bodeguero.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-2").set({
        organizationId: ORG_A,
        nombre: "Indebida",
      }),
    );
    await assertFails(
      rrhh.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").update({
        nombre: "Editada",
      }),
    );
    await assertFails(
      bodeguero.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").delete(),
    );
  });

  it("PERMITE a PRESUPUESTADOR y JEFE_TERRENO leer/escribir y a ITO solo leer", async () => {
    const pres = ctxRol("u-pres", "editor", "PRESUPUESTADOR");
    const jefe = ctxRol("u-jefe", "editor", "JEFE_TERRENO");
    const ito = ctxRol("u-ito", "lector", "ITO");

    await assertSucceeds(pres.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").get());
    await assertSucceeds(
      pres.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-2").set({
        organizationId: ORG_A,
        nombre: "Pilares",
      }),
    );
    await assertSucceeds(
      jefe.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").update({
        organizationId: ORG_A,
        nombre: "Losa piso 1 v2",
      }),
    );
    await assertSucceeds(ito.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-1").get());
    await assertFails(
      ito.collection("proyectos").doc(PROY).collection("cubicaciones").doc("cub-3").set({
        organizationId: ORG_A,
        nombre: "ITO no escribe",
      }),
    );
  });
});

describe("H6 — estados_de_pago: sin borrado ni alteración de montos o EDPs cerrados desde el cliente", () => {
  const PROY = "proy-edp-h6";
  const ctxRol = (uid: string, role: "owner" | "editor" | "lector", rolAplicacion: string) =>
    testEnv.authenticatedContext(uid, { organizationId: ORG_A, role, rolAplicacion }).firestore();

  beforeEach(async () => {
    await seedOrg();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection("proyectos").doc(PROY).set({ organizationId: ORG_A, nombre: "Obra EDP" });
      await db
        .collection("proyectos")
        .doc(PROY)
        .collection("estados_de_pago")
        .doc("edp-borrador")
        .set({ numeroEdp: 1, flujoEstado: "borrador", montoNetoCobrado: 1000000 });
      await db
        .collection("proyectos")
        .doc(PROY)
        .collection("estados_de_pago")
        .doc("edp-aprobado")
        .set({ numeroEdp: 2, flujoEstado: "aprobado_mandante", montoNetoCobrado: 2000000 });
    });
  });

  const edp = (db: ReturnType<typeof ctxEditorA>, id: string) =>
    db.collection("proyectos").doc(PROY).collection("estados_de_pago").doc(id);

  it("RECHAZA borrar un EDP desde el cliente (incluso owner o admin)", async () => {
    await assertFails(edp(ctxEditorA(), "edp-borrador").delete());
    await assertFails(edp(ctxOwnerA(), "edp-aprobado").delete());
  });

  it("RECHAZA alterar montos o número de EDP, o modificar un EDP ya aprobado", async () => {
    await assertFails(edp(ctxEditorA(), "edp-borrador").update({ montoNetoCobrado: 99999999 }));
    await assertFails(edp(ctxEditorA(), "edp-borrador").update({ numeroEdp: 99 }));
    await assertFails(edp(ctxEditorA(), "edp-aprobado").update({ flujoEstado: "borrador" }));
  });

  it("RECHAZA que un BODEGUERO o RRHH avance un EDP", async () => {
    const bodeguero = ctxRol("u-bod", "editor", "BODEGUERO");
    await assertFails(edp(bodeguero, "edp-borrador").update({ flujoEstado: "enviado" }));
  });

  it("RECHAZA que incluso roles autorizados avancen el flujo desde el cliente (solo avanzarFlujoEdpAction)", async () => {
    const contador = ctxRol("u-cont", "editor", "CONTADOR");
    await assertFails(edp(contador, "edp-borrador").update({ flujoEstado: "enviado" }));
    await assertFails(
      edp(ctxEditorA(), "edp-borrador").update({
        flujoEstado: "aprobado_mandante",
        aprobadoPor: EDITOR_A,
        aprobadoEn: "2026-12-06T12:00:00.000Z",
      }),
    );
    await assertFails(edp(ctxOwnerA(), "edp-borrador").update({ flujoEstado: "enviado" }));
  });

  it("PERMITE a miembros de la organización leer sus EDP", async () => {
    await assertSucceeds(edp(ctxEditorA(), "edp-borrador").get());
  });
});

describe("H7/H8 — datos de personal restringidos por rol (vacaciones, tratos, producción, documentos_empresa, asistencia)", () => {
  const ctxRol = (uid: string, role: "owner" | "editor" | "lector", rolAplicacion: string) =>
    testEnv.authenticatedContext(uid, { organizationId: ORG_A, role, rolAplicacion }).firestore();

  beforeEach(async () => {
    await seedOrg();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection("vacaciones").doc("v1").set({ organizationId: ORG_A, trabajadorId: "t1", dias: 5 });
      await db.collection("rrhh_tratos").doc("tr1").set({ organizationId: ORG_A, trabajadorId: "t1", monto: 50000 });
      await db.collection("rrhh_produccion").doc("pr1").set({ organizationId: ORG_A, trabajadorId: "t1", monto: 80000 });
      await db.collection("documentos_empresa").doc(`${ORG_A}_f30_1`).set({ organizationId: ORG_A, tipo: "f30_1" });
      await db.collection("asistencia_diaria").doc("ad1").set({ organizationId: ORG_A, trabajadorId: "t1", estado: "presente" });
      await db
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("marcajes_asistencia")
        .doc("m1")
        .set({ organizationId: ORG_A, trabajadorId: "t1", tipo: "entrada" });
      await db
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("resumen_jornada")
        .doc("rj1")
        .set({ organizationId: ORG_A, trabajadorId: "t1" });
      await db
        .collection("organizaciones")
        .doc(ORG_A)
        .collection("asistencia_tails")
        .doc("t1")
        .set({ hash: "abc" });
    });
  });

  it("RECHAZA a BODEGUERO y CLIENTE leer vacaciones, rrhh_tratos, rrhh_produccion, documentos_empresa y asistencia", async () => {
    const bodeguero = ctxRol("u-bod", "editor", "BODEGUERO");
    const cliente = ctxLectorA();
    for (const ctx of [bodeguero, cliente]) {
      await assertFails(ctx.collection("vacaciones").doc("v1").get());
      await assertFails(ctx.collection("rrhh_tratos").doc("tr1").get());
      await assertFails(ctx.collection("rrhh_produccion").doc("pr1").get());
      await assertFails(ctx.collection("documentos_empresa").doc(`${ORG_A}_f30_1`).get());
      await assertFails(ctx.collection("asistencia_diaria").doc("ad1").get());
      await assertFails(ctx.collection("organizaciones").doc(ORG_A).collection("marcajes_asistencia").doc("m1").get());
      await assertFails(ctx.collection("organizaciones").doc(ORG_A).collection("resumen_jornada").doc("rj1").get());
    }
    // asistencia_tails es solo puntero interno del servidor
    await assertFails(ctxOwnerA().collection("organizaciones").doc(ORG_A).collection("asistencia_tails").doc("t1").get());
  });

  it("PERMITE a RRHH leer/escribir personal y a JEFE_TERRENO leer asistencia y producción de obra", async () => {
    const rrhh = ctxRol("u-rrhh", "editor", "RRHH");
    const jefe = ctxRol("u-jefe", "editor", "JEFE_TERRENO");

    await assertSucceeds(rrhh.collection("vacaciones").doc("v1").get());
    await assertSucceeds(rrhh.collection("rrhh_tratos").doc("tr1").get());
    await assertSucceeds(rrhh.collection("rrhh_produccion").doc("pr1").get());
    await assertSucceeds(rrhh.collection("documentos_empresa").doc(`${ORG_A}_f30_1`).get());
    await assertSucceeds(rrhh.collection("asistencia_diaria").doc("ad1").get());
    await assertSucceeds(rrhh.collection("organizaciones").doc(ORG_A).collection("marcajes_asistencia").doc("m1").get());
    await assertSucceeds(rrhh.collection("organizaciones").doc(ORG_A).collection("resumen_jornada").doc("rj1").get());

    // Jefe de terreno opera producción y asistencia en obra, pero no documentos de empresa ni vacaciones
    await assertSucceeds(jefe.collection("rrhh_produccion").doc("pr1").get());
    await assertSucceeds(jefe.collection("asistencia_diaria").doc("ad1").get());
    await assertSucceeds(jefe.collection("organizaciones").doc(ORG_A).collection("marcajes_asistencia").doc("m1").get());
    await assertSucceeds(jefe.collection("organizaciones").doc(ORG_A).collection("resumen_jornada").doc("rj1").get());
    await assertFails(jefe.collection("vacaciones").doc("v1").get());
    await assertFails(jefe.collection("documentos_empresa").doc(`${ORG_A}_f30_1`).get());
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Correo confirmado (30-dic-2026): misma regla que el servidor (emailVerificado.ts)
// ─────────────────────────────────────────────────────────────────────────────
describe("correo confirmado para leer y escribir datos de la organización", () => {
  const ORG = "org-correo";
  const claims = (extra: Record<string, unknown>) => ({
    organizationId: ORG,
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
    plan: "pro",
    ...extra,
  });

  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection("organizaciones").doc(ORG).set({ nombre: "Correo", members: { u1: "owner" } });
    });
  });

  it("RECHAZA una cuenta de correo y contraseña sin confirmar", async () => {
    const db = testEnv
      .authenticatedContext("u1", claims({ email_verified: false, firebase: { sign_in_provider: "password" } }))
      .firestore();
    await assertFails(db.collection("organizaciones").doc(ORG).get());
  });

  it("permite la misma cuenta una vez confirmado el correo", async () => {
    const db = testEnv
      .authenticatedContext("u1", claims({ email_verified: true, firebase: { sign_in_provider: "password" } }))
      .firestore();
    await assertSucceeds(db.collection("organizaciones").doc(ORG).get());
  });

  it("Google y las sesiones anónimas no se exigen", async () => {
    await assertSucceeds(
      testEnv
        .authenticatedContext("u1", claims({ email_verified: false, firebase: { sign_in_provider: "google.com" } }))
        .firestore()
        .collection("organizaciones")
        .doc(ORG)
        .get(),
    );
    await assertSucceeds(
      testEnv
        .authenticatedContext("u1", claims({ firebase: { sign_in_provider: "anonymous" } }))
        .firestore()
        .collection("organizaciones")
        .doc(ORG)
        .get(),
    );
  });
});

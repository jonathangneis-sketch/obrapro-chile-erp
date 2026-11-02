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
          .set({ rut: "76.111.222-3" }, { merge: true }),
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

    it("PERMITE leer a cualquier miembro de la organización dueña del proyecto", async () => {
      await seedProyecto();
      await assertSucceeds(ref(ctxLectorA()).get());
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
      const ref = ctxLectorA()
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
      await assertSucceeds(
        ctxOwnerA()
          .collection("empresas")
          .doc(ORG_A)
          .collection("counters")
          .doc("oc")
          .set({ numero: 1 }),
      );
      await assertFails(
        ctxLectorA()
          .collection("empresas")
          .doc(ORG_A)
          .collection("counters")
          .doc("oc")
          .set({ numero: 2 }),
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

    describe("proyectos/{id}/adicionales — aprobacion restringida", () => {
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

      it("permite a jefe de terreno registrar un adicional en estado solicitado", async () => {
        await assertSucceeds(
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

      it("PERMITE a director de obra o admin pasar un adicional a aprobado", async () => {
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

        await assertSucceeds(
          updateDoc(
            doc(ctxDirectorObra(), "proyectos/" + PROY_A + "/adicionales/ad-para-aprobar"),
            { estado: "aprobado", aprobadoPor: "user-do" },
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

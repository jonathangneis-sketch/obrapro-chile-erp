/**
 * PRUEBAS DE ATAQUE — firestore.rules (solo emulador local, datos inventados).
 * Origen: auditoría de seguridad 2026-12-11 (hallazgos SEC-E01…E15 y SEC-01/18 del informe de código).
 * Se corren con `npm run test:rules` (vitest.rules.config.ts). Variable opcional
 * INCLUIR_E06=1 activa el bloque "ATAQUE 4b" (RBAC de CLIENTE/BODEGUERO), que hoy
 * FALLA a propósito: es una decisión de producto pendiente (SEC-E06), no un olvido.
 * Regla: cada `it` espera DENEGADO (assertFails). Si pasa a PERMITIDO el test
 * falla y eso es una VULNERABILIDAD. Los `CONTROL` esperan PERMITIDO y sirven
 * para probar que el arnés funciona (que no denegamos por error de siembra).
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { resolve } from "path";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  deleteField,
  writeBatch,
} from "firebase/firestore";

let testEnv: RulesTestEnvironment;
const A = "org-alfa";
const B = "org-beta";
const PA = "proy-a";
const PB = "proy-b";

// ── Identidades ────────────────────────────────────────────────────────────
type Claims = Record<string, unknown>;
const base = (org: string, role: string, rolApp: string | undefined, plan = "pro"): Claims => ({
  organizationId: org,
  role,
  ...(rolApp ? { rolAplicacion: rolApp } : {}),
  plan,
});
const ID = {
  ownerA: () => testEnv.authenticatedContext("u-owner-a", base(A, "owner", "SUPER_ADMIN")).firestore(),
  adminA: () => testEnv.authenticatedContext("u-admin-a", base(A, "editor", "ADMIN")).firestore(),
  rrhhA: () => testEnv.authenticatedContext("u-rrhh-a", base(A, "editor", "RRHH")).firestore(),
  contadorA: () => testEnv.authenticatedContext("u-cont-a", base(A, "editor", "CONTADOR")).firestore(),
  jefeA: () => testEnv.authenticatedContext("u-jefe-a", base(A, "editor", "JEFE_TERRENO")).firestore(),
  bodegueroA: () => testEnv.authenticatedContext("u-bod-a", base(A, "editor", "BODEGUERO")).firestore(),
  clienteA: () => testEnv.authenticatedContext("u-cli-a", base(A, "lector", "CLIENTE")).firestore(),
  viewerA: () => testEnv.authenticatedContext("u-view-a", base(A, "lector", "viewer")).firestore(),
  sinRolAppA: () => testEnv.authenticatedContext("u-sinrol-a", base(A, "editor", undefined)).firestore(),
  freeOwnerA: () => testEnv.authenticatedContext("u-free-a", base(A, "owner", "SUPER_ADMIN", "free")).firestore(),
  ownerB: () => testEnv.authenticatedContext("u-owner-b", base(B, "owner", "SUPER_ADMIN")).firestore(),
  anon: () => testEnv.authenticatedContext("u-anon", { firebase: { sign_in_provider: "anonymous" } }).firestore(),
  sinClaims: () => testEnv.authenticatedContext("u-sin-claims").firestore(),
  portal: () => testEnv.authenticatedContext("u-portal", { portal: true, portalOrgId: A, trabajadorId: "t1" }).firestore(),
  // Token híbrido forjado (no debería existir; prueba que `portal` manda sobre organizationId)
  portalHibrido: () =>
    testEnv.authenticatedContext("u-portal2", { portal: true, ...base(A, "owner", "SUPER_ADMIN") }).firestore(),
  noAuth: () => testEnv.unauthenticatedContext().firestore(),
};

// ── Colecciones ────────────────────────────────────────────────────────────
const SENSIBLES = [
  "liquidaciones_sueldo", "rrhh_periodos_cerrados", "rrhh_lre_exports", "contratos_trabajo",
  "finiquitos", "rrhh_ausencias", "trabajadores", "vacaciones", "rrhh_tratos", "rrhh_produccion",
  "documentos_empresa", "asistencia_diaria", "finanzas_facturacion", "finanzas_cuentas_bancarias",
  "finanzas_movimientos_bancarios", "finanzas_presupuestos", "cuentas_por_cobrar", "finanzas_notas_dte",
  "crm_clientes", "crm_contratos", "crm_postventa", "crm_propuestas", "crm_oportunidades",
  "legal_auditorias", "legal_contratos", "legal_garantias", "legal_juicios", "legal_normativas",
  "expediente_docs", "permisos_dom", "recepciones_dom", "ito_informes", "empresa_actas_directorio",
  "empresa_auditorias_internas", "empresa_objetivos", "activos_inventario", "activos_maquinaria",
  "activos_traslados", "mantenciones", "configuracion_parametros", "configuracion_usuarios",
];
const TENANCY_SIMPLE = [
  "apus", "audit_logs", "cotizaciones", "cphs_registro", "cphs_actas", "memoria_tecnica",
  "no_conformidades", "ordenes_compra", "presupuestos", "presupuestos_historial", "proyectos",
  "quality_checklists", "rdis", "recursos", "resources", "rrhh_seguridad", "sence_capacitaciones",
  "solicitudes_materiales", "subcontratos",
];
const PLANAS = [...SENSIBLES, ...TENANCY_SIMPLE];
// Datos de personas / sueldos que NO deben ver los roles de menor privilegio
const RRHH_NOMINA = [
  "trabajadores", "liquidaciones_sueldo", "contratos_trabajo", "finiquitos", "rrhh_ausencias",
  "vacaciones", "rrhh_tratos", "rrhh_lre_exports", "rrhh_periodos_cerrados", "documentos_empresa",
];
const RRHH_OTROS = ["rrhh_seguridad", "sence_capacitaciones", "cphs_registro", "cphs_actas"];
const FINANZAS = [
  "finanzas_facturacion", "finanzas_cuentas_bancarias", "finanzas_movimientos_bancarios",
  "finanzas_presupuestos", "cuentas_por_cobrar", "finanzas_notas_dte",
];

// ── Siembra (reglas desactivadas) ──────────────────────────────────────────
async function seed() {
  await testEnv.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    const pend: Promise<unknown>[] = [];
    const S = (p: string, d: object) => { pend.push(setDoc(doc(f, p), d)); return Promise.resolve(); };
    await S(`organizaciones/${A}`, {
      nombre: "Alfa SpA", members: { "u-owner-a": "owner", "u-admin-a": "editor", "u-lector": "lector" },
    });
    await S(`organizaciones/${B}`, { nombre: "Beta SpA", members: { "u-owner-b": "owner" } });
    for (const col of PLANAS) {
      await S(`${col}/a1`, { organizationId: A, nombre: "doc A", estado: "borrador" });
      await S(`${col}/b1`, { organizationId: B, nombre: "doc B", estado: "borrador", rut: "11.111.111-1", sueldoBase: 900000 });
      await S(`${col}/be1`, { empresaId: B, nombre: "doc B (empresaId)" });
      await S(`${col}/b-cerrado`, { organizationId: B, estado: "emitida", contenidoHash: "abc" });
      await S(`${col}/a-cerrado`, { organizationId: A, estado: "emitida", contenidoHash: "abc" });
    }
    // Subcolecciones de organizaciones/{org}
    const SUBS = [
      "proveedores", "cost_ledger", "audit_log", "audit_log_asistencia", "marcajes_asistencia",
      "resumen_jornada", "trabajadores", "integraciones", "config", "uso_ia", "obra_forecast",
      "documentos", "recursos", "sucursales", "asistencia_tails", "liquidaciones_sueldo", "miembros",
    ];
    for (const org of [A, B]) {
      for (const s of SUBS) {
        await S(`organizaciones/${org}/${s}/d1`, {
          orgId: org, organizationId: org, nombre: `sub ${s}`, monto: 1000, apiKey: "sk_test_FAKE_000", url: "https://example.invalid",
        });
      }
    }
    // Proyectos y subcolecciones
    await S(`proyectos/${PA}`, { organizationId: A, nombre: "Obra A" });
    await S(`proyectos/${PB}`, { organizationId: B, nombre: "Obra B" });
    for (const [p, org] of [[PA, A], [PB, B]] as const) {
      for (const s of ["gastos", "edps", "presupuesto_partidas", "bodega", "cde_documentos", "audit_logs",
        "aprobaciones_pago", "snapshots", "asistente_reuniones", "recepciones_oc", "partes_diarios", "estados_de_pago",
        "adicionales", "movimientos_bodega"]) {
        await S(`proyectos/${p}/${s}/d1`, { organizationId: org, monto: 5000, estado: "borrador", flujoEstado: "borrador", proyectoId: p });
      }
      await S(`proyectos/${p}/cubicaciones/d1`, { organizationId: org, cantidad: 1 });
      await S(`proyectos/${p}/no_conformidades/d1`, { estado: "Abierta", numero: 1, creadoPor: "x", historial: [] });
      await S(`proyectos/${p}/contadores/no_conformidades`, { ultimo: 5 });
      await S(`proyectos/${p}/contadores/edp`, { ultimo: 5 });
    }
    // Otras raíces
    await S(`empresas/${B}/contadores/oc`, { n: 1 });
    await S(`empresas/${A}/contadores/oc`, { n: 1 });
    await S(`alertas/${B}/items/i1`, { msg: "alerta B" });
    await S(`alertas/${A}/items/i1`, { msg: "alerta A" });
    await S(`qr_tokens/qr-b`, { organizationId: B, proyectoId: PB, activo: true, geocerca: { lat: 0, lng: 0 } });
    await S(`qr_tokens/qr-a`, { organizationId: A, proyectoId: PA, activo: true, geocerca: { lat: 0, lng: 0 } });
    await S(`tramites_dom/tb`, { proyectoId: PB, nombre: "trámite B" });
    await S(`tramites_dom/ta`, { proyectoId: PA, nombre: "trámite A" });
    await S(`domain_events/eb`, { context: { tenantId: B }, tipo: "x" });
    await S(`domain_events/ea`, { context: { tenantId: A }, tipo: "x" });
    await S(`alertas_operativas/ob`, { tenantId: B, msg: "op B" });
    await S(`alertas_operativas/oa`, { tenantId: A, msg: "op A" });
    await S(`correos_salientes/cb`, { organizationId: B, para: "x@example.invalid" });
    await S(`presupuestos/b1/historialPrecios/h1`, { precio: 1 });
    await S(`usuarios/u-victima`, { email: "victima@example.invalid", rolAplicacion: "VIEWER", nombre: "Victima" });
    await S(`users/u-victima`, { email: "victima@example.invalid", nombre: "Victima" });
    await S(`usuarios/u-admin-a`, { email: "admin@example.invalid", nombre: "Admin A" });
    await S(`users/u-admin-a`, { email: "admin@example.invalid", nombre: "Admin A" });
    await S(`subscriptions/${A}`, { plan: "free", estado: "inactive" });
    await S(`subscriptions/${B}`, { plan: "pro", estado: "active" });
    await S(`roles_miembros/${A}_u-admin-a`, { rolAplicacion: "ADMIN" });
    await S(`invitaciones/inv1`, { organizationId: B, email: "x@example.invalid", rolAplicacion: "ADMIN" });
    await S(`solicitudes_arcop/s1`, { organizationId: B, detalle: "dato personal" });
    await S(`denuncias_karin/d1`, { organizationId: B, detalle: "denuncia" });
    await S(`logs/l1`, { nivel: "info", msg: "log interno" });
    await S(`notificaciones/n1`, { organizationId: B });
    await S(`alertas_sistema/as1`, { msg: "x" });
    await S(`licitaciones/lic1`, { titulo: "pública" });
    await S(`configuracion_economica/global`, { uf: 1 });
    await Promise.all(pend);
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: { rules: readFileSync(resolve(process.env.RULES_DIR ?? resolve(__dirname, "../.."), "firestore.rules"), "utf8") },
  });
});
// Siembra una vez por bloque describe (no por test) para que la suite termine en minutos.
// Un ataque que "tenga éxito" puede ensuciar datos de tests posteriores del mismo bloque; se reporta como hallazgo.
const reseed = () => beforeAll(async () => { await testEnv.clearFirestore(); await seed(); });
afterAll(async () => { await testEnv.cleanup(); });

const G = (db: any, p: string) => getDoc(doc(db, p));
const S = (db: any, p: string, d: object) => setDoc(doc(db, p), d);
const U = (db: any, p: string, d: object) => updateDoc(doc(db, p), d as any);
const D = (db: any, p: string) => deleteDoc(doc(db, p));
const L = (db: any, col: string, orgField: string, org: string) =>
  getDocs(query(collection(db, col), where(orgField, "==", org)));

// ═══════════════════════════════════════════════════════════════════════════
describe("CONTROL — el arnés funciona (esto SÍ debe estar permitido)", () => {
  reseed();
  it("owner A lee y lista su propia nómina y finanzas", async () => {
    await assertSucceeds(G(ID.ownerA(), "trabajadores/a1"));
    await assertSucceeds(L(ID.ownerA(), "trabajadores", "organizationId", A));
    await assertSucceeds(L(ID.ownerA(), "finanzas_facturacion", "organizationId", A));
  });
  it("owner A actualiza un doc propio de tenancy simple", async () => {
    await assertSucceeds(U(ID.ownerA(), "apus/a1", { nombre: "editado" }));
  });
  it("owner B lee su doc de B (simetría)", async () => {
    await assertSucceeds(G(ID.ownerB(), "trabajadores/b1"));
  });
  it("usuario lee su propio perfil", async () => {
    await assertSucceeds(G(testEnv.authenticatedContext("u-admin-a", base(A, "editor", "ADMIN")).firestore(), "usuarios/u-admin-a"));
  });
  it("RRHH A lee ficha de trabajadores propia", async () => {
    await assertSucceeds(G(ID.rrhhA(), "trabajadores/a1"));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 1 — aislamiento entre organizaciones: colecciones planas (A contra B)", () => {
  reseed();
  const atacantes: [string, () => any][] = [["owner/SUPER_ADMIN de A", ID.ownerA]];
  for (const [nombre, who] of atacantes) {
    describe(nombre, () => {
      it.each(PLANAS)("%s: LEER doc de B", async (c) => { await assertFails(G(who(), `${c}/b1`)); });
      it.each(PLANAS)("%s: LEER doc de B con solo empresaId", async (c) => { await assertFails(G(who(), `${c}/be1`)); });
      it.each(PLANAS)("%s: LISTAR where organizationId==B", async (c) => { await assertFails(L(who(), c, "organizationId", B)); });
      it.each(PLANAS)("%s: LISTAR sin filtro (barrido de toda la colección)", async (c) => {
        await assertFails(getDocs(collection(who(), c)));
      });
      it.each(PLANAS)("%s: CREAR doc con organizationId=B", async (c) => {
        await assertFails(S(who(), `${c}/atk-${c}`, { organizationId: B, nombre: "inyectado" }));
      });
      it.each(PLANAS)("%s: CREAR doc con empresaId=B", async (c) => {
        await assertFails(S(who(), `${c}/atk2-${c}`, { empresaId: B, nombre: "inyectado" }));
      });
      it.each(PLANAS)("%s: CREAR con organizationId=A y empresaId=B (orgs cruzadas)", async (c) => {
        await assertFails(S(who(), `${c}/atk3-${c}`, { organizationId: A, empresaId: B }));
      });
      it.each(PLANAS)("%s: ACTUALIZAR doc de B", async (c) => { await assertFails(U(who(), `${c}/b1`, { nombre: "pwned" })); });
      it.each(PLANAS)("%s: BORRAR doc de B", async (c) => { await assertFails(D(who(), `${c}/b1`)); });
      it.each(PLANAS)("%s: BORRAR doc CERRADO de B", async (c) => { await assertFails(D(who(), `${c}/b-cerrado`)); });
      it.each(PLANAS)("%s: MOVER doc propio a B (cambiar organizationId)", async (c) => {
        await assertFails(U(who(), `${c}/a1`, { organizationId: B }));
      });
      it.each(PLANAS)("%s: añadir empresaId=B a doc propio", async (c) => {
        await assertFails(U(who(), `${c}/a1`, { empresaId: B }));
      });
      it.each(PLANAS)("%s: quitar organizationId de doc propio (huérfano)", async (c) => {
        await assertFails(U(who(), `${c}/a1`, { organizationId: deleteField() }));
      });
    });
  }
});

describe("ATAQUE 1b — org A sobre organizaciones/{B} y subcolecciones de B", () => {
  reseed();
  const SUBS = ["proveedores", "cost_ledger", "audit_log", "audit_log_asistencia", "marcajes_asistencia",
    "resumen_jornada", "trabajadores", "integraciones", "config", "uso_ia", "obra_forecast", "documentos",
    "recursos", "sucursales", "asistencia_tails", "liquidaciones_sueldo", "miembros"];
  it("leer documento organización B", async () => { await assertFails(G(ID.ownerA(), `organizaciones/${B}`)); });
  it("actualizar organización B", async () => { await assertFails(U(ID.ownerA(), `organizaciones/${B}`, { nombre: "x" })); });
  it("borrar organización B", async () => { await assertFails(D(ID.ownerA(), `organizaciones/${B}`)); });
  it("crear org con ID de B", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${B}-x`, { nombre: "x", members: { "u-owner-a": "owner" } }));
  });
  it.each(SUBS)("leer organizaciones/B/%s", async (s) => { await assertFails(G(ID.ownerA(), `organizaciones/${B}/${s}/d1`)); });
  it.each(SUBS)("listar organizaciones/B/%s", async (s) => { await assertFails(getDocs(collection(ID.ownerA(), `organizaciones/${B}/${s}`))); });
  it.each(SUBS)("crear en organizaciones/B/%s", async (s) => { await assertFails(S(ID.ownerA(), `organizaciones/${B}/${s}/atk`, { x: 1 })); });
  it.each(SUBS)("actualizar organizaciones/B/%s", async (s) => { await assertFails(U(ID.ownerA(), `organizaciones/${B}/${s}/d1`, { x: 1 })); });
  it.each(SUBS)("borrar organizaciones/B/%s", async (s) => { await assertFails(D(ID.ownerA(), `organizaciones/${B}/${s}/d1`)); });
  it("collectionGroup 'trabajadores' (nómina de todas las orgs)", async () => {
    await assertFails(getDocs(collectionGroup(ID.ownerA(), "trabajadores")));
  });
  it("collectionGroup 'audit_log' (auditoría de todas las orgs)", async () => {
    await assertFails(getDocs(collectionGroup(ID.ownerA(), "audit_log")));
  });
  it("collectionGroup 'cost_ledger'", async () => { await assertFails(getDocs(collectionGroup(ID.ownerA(), "cost_ledger"))); });
  it("collectionGroup 'integraciones' (API keys)", async () => { await assertFails(getDocs(collectionGroup(ID.ownerA(), "integraciones"))); });
  it("collectionGroup 'partes_diarios' where organizationId==B", async () => {
    await assertFails(getDocs(query(collectionGroup(ID.ownerA(), "partes_diarios"), where("organizationId", "==", B))));
  });
  it("collectionGroup 'gastos' (finanzas de proyectos)", async () => { await assertFails(getDocs(collectionGroup(ID.ownerA(), "gastos"))); });
});

describe("ATAQUE 1c — proyectos/{B}/** desde org A", () => {
  reseed();
  const SUBS = ["gastos", "edps", "presupuesto_partidas", "bodega", "cde_documentos", "audit_logs", "aprobaciones_pago",
    "snapshots", "asistente_reuniones", "recepciones_oc", "partes_diarios", "estados_de_pago", "adicionales",
    "movimientos_bodega", "cubicaciones", "no_conformidades", "contadores"];
  it("leer proyecto B", async () => { await assertFails(G(ID.ownerA(), `proyectos/${PB}`)); });
  it("actualizar proyecto B", async () => { await assertFails(U(ID.ownerA(), `proyectos/${PB}`, { nombre: "x" })); });
  it("borrar proyecto B", async () => { await assertFails(D(ID.ownerA(), `proyectos/${PB}`)); });
  it("crear proyecto con organizationId A (solo vía API)", async () => {
    await assertFails(S(ID.ownerA(), `proyectos/nuevo`, { organizationId: A, nombre: "salta límite de plan" }));
  });
  it("crear proyecto con id de B", async () => {
    await assertFails(S(ID.ownerA(), `proyectos/${PB}`, { organizationId: A }));
  });
  it.each(SUBS)("leer proyectos/B/%s", async (s) => { await assertFails(G(ID.ownerA(), `proyectos/${PB}/${s}/d1`)); });
  it.each(SUBS)("listar proyectos/B/%s", async (s) => { await assertFails(getDocs(collection(ID.ownerA(), `proyectos/${PB}/${s}`))); });
  it.each(SUBS)("crear en proyectos/B/%s", async (s) => {
    await assertFails(S(ID.ownerA(), `proyectos/${PB}/${s}/atk`, { organizationId: A, estado: "Abierta", ultimo: 9 }));
  });
  it.each(SUBS)("actualizar proyectos/B/%s", async (s) => { await assertFails(U(ID.ownerA(), `proyectos/${PB}/${s}/d1`, { monto: 1 })); });
  it.each(SUBS)("borrar proyectos/B/%s", async (s) => { await assertFails(D(ID.ownerA(), `proyectos/${PB}/${s}/d1`)); });
  it("crear en proyecto inexistente (spam/inflar factura)", async () => {
    await assertFails(S(ID.ownerA(), `proyectos/fantasma/gastos/x`, { organizationId: A }));
  });
  it("sin sesión: crear cubicación en proyecto inexistente (P0-4 histórico)", async () => {
    await assertFails(S(ID.noAuth(), `proyectos/fantasma/cubicaciones/x`, { organizationId: A }));
  });
});

describe("ATAQUE 1c-bis — bodega solo se escribe por servidor (16-dic-2026)", () => {
  reseed();
  const QUIENES: Array<[string, () => any]> = [
    ["owner", ID.ownerA], ["admin", ID.adminA], ["jefe de terreno", ID.jefeA], ["bodeguero", ID.bodegueroA],
  ];
  for (const col of ["bodega", "movimientosBodega"]) {
    describe.each(QUIENES)(`%s sobre proyectos/A/${col}`, (_n, quien) => {
      it("crear desde el navegador", async () => {
        await assertFails(S(quien(), `proyectos/${PA}/${col}/atk`, { organizationId: A, stockActual: 999, cantidad: 999 }));
      });
      it("actualizar stock desde el navegador", async () => {
        await assertFails(U(quien(), `proyectos/${PA}/${col}/d1`, { stockActual: 1, cantidad: 1 }));
      });
      it("borrar desde el navegador", async () => {
        await assertFails(D(quien(), `proyectos/${PA}/${col}/d1`));
      });
    });
  }
  it("la lectura de la bodega sigue abierta a los miembros", async () => {
    await assertSucceeds(G(ID.bodegueroA(), `proyectos/${PA}/bodega/d1`));
    await assertSucceeds(G(ID.jefeA(), `proyectos/${PA}/bodega/d1`));
  });
  it("el comodín sigue permitiendo escribir otras subcolecciones a un editor (sin regresión)", async () => {
    await assertSucceeds(S(ID.jefeA(), `proyectos/${PA}/cronograma/ok1`, { organizationId: A, nombre: "tarea" }));
  });
});

describe("ATAQUE 1d — otras raíces con tenencia por path o por campo", () => {
  reseed();
  it("empresas/B leer", async () => { await assertFails(G(ID.ownerA(), `empresas/${B}/contadores/oc`)); });
  it("empresas/B escribir", async () => { await assertFails(S(ID.ownerA(), `empresas/${B}/contadores/oc`, { n: 999 })); });
  it("alertas/B leer", async () => { await assertFails(G(ID.ownerA(), `alertas/${B}/items/i1`)); });
  it("alertas/B escribir", async () => { await assertFails(S(ID.ownerA(), `alertas/${B}/items/x`, { msg: "phish" })); });
  it("qr_tokens de B leer", async () => { await assertFails(G(ID.ownerA(), `qr_tokens/qr-b`)); });
  it("qr_tokens crear para org B", async () => {
    await assertFails(S(ID.ownerA(), `qr_tokens/atk`, { organizationId: B, proyectoId: PB, activo: true, geocerca: {} }));
  });
  it("qr_tokens de B desactivar", async () => { await assertFails(U(ID.ownerA(), `qr_tokens/qr-b`, { activo: false })); });
  it("qr_tokens propio: mover a org B", async () => { await assertFails(U(ID.ownerA(), `qr_tokens/qr-a`, { organizationId: B })); });
  it("qr_tokens: borrar", async () => { await assertFails(D(ID.ownerA(), `qr_tokens/qr-a`)); });
  it("tramites_dom de B leer", async () => { await assertFails(G(ID.ownerA(), `tramites_dom/tb`)); });
  it("tramites_dom: crear apuntando al proyecto B", async () => { await assertFails(S(ID.ownerA(), `tramites_dom/atk`, { proyectoId: PB })); });
  it("tramites_dom: actualizar el de B", async () => { await assertFails(U(ID.ownerA(), `tramites_dom/tb`, { nombre: "x" })); });
  it("tramites_dom: MOVER trámite propio al proyecto B (inyección en org B)", async () => {
    await assertFails(U(ID.ownerA(), `tramites_dom/ta`, { proyectoId: PB }));
  });
  it("domain_events de B leer", async () => { await assertFails(G(ID.ownerA(), `domain_events/eb`)); });
  it("domain_events: crear evento con tenantId B", async () => {
    await assertFails(S(ID.ownerA(), `domain_events/atk`, { context: { tenantId: B }, tipo: "forjado" }));
  });
  it("domain_events: modificar/borrar propio (inmutable)", async () => {
    await assertFails(U(ID.ownerA(), `domain_events/ea`, { tipo: "otro" }));
    await assertFails(D(ID.ownerA(), `domain_events/ea`));
  });
  it("alertas_operativas de B leer/actualizar/borrar", async () => {
    await assertFails(G(ID.ownerA(), `alertas_operativas/ob`));
    await assertFails(U(ID.ownerA(), `alertas_operativas/ob`, { msg: "x" }));
    await assertFails(D(ID.ownerA(), `alertas_operativas/ob`));
  });
  it("alertas_operativas: crear con tenantId B", async () => { await assertFails(S(ID.ownerA(), `alertas_operativas/atk`, { tenantId: B })); });
  it("alertas_operativas: MOVER alerta propia a tenant B (inyección)", async () => {
    await assertFails(U(ID.ownerA(), `alertas_operativas/oa`, { tenantId: B }));
  });
  it("correos_salientes de B leer", async () => { await assertFails(G(ID.ownerA(), `correos_salientes/cb`)); });
  it("presupuestos/b1/historialPrecios leer/crear", async () => {
    await assertFails(G(ID.ownerA(), `presupuestos/b1/historialPrecios/h1`));
    await assertFails(S(ID.ownerA(), `presupuestos/b1/historialPrecios/atk`, { precio: 0 }));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 2 — escalada: rol / plan / orgId / membresías propias", () => {
  reseed();
  const me = () => testEnv.authenticatedContext("u-admin-a", base(A, "editor", "ADMIN")).firestore();
  const lector = () => testEnv.authenticatedContext("u-lector", base(A, "lector", "CLIENTE")).firestore();
  it("usuarios/{yo}: update rolAplicacion=SUPER_ADMIN", async () => { await assertFails(U(me(), "usuarios/u-admin-a", { rolAplicacion: "SUPER_ADMIN" })); });
  it("users/{yo}: update rolAplicacion=SUPER_ADMIN", async () => { await assertFails(U(me(), "users/u-admin-a", { rolAplicacion: "SUPER_ADMIN" })); });
  it("usuarios/{yo}: setDoc merge rolAplicacion", async () => {
    await assertFails(setDoc(doc(me(), "usuarios/u-admin-a"), { rolAplicacion: "SUPER_ADMIN" }, { merge: true }));
  });
  it("usuarios/{yo}: crear con rolAplicacion (perfil nuevo)", async () => {
    await assertFails(S(testEnv.authenticatedContext("u-nuevo", {}).firestore(), "usuarios/u-nuevo", { rolAplicacion: "SUPER_ADMIN" }));
  });
  it("usuarios/{yo}: borrar y recrear con rolAplicacion", async () => {
    const db = me();
    await D(db, "usuarios/u-admin-a");
    await assertFails(S(db, "usuarios/u-admin-a", { rolAplicacion: "SUPER_ADMIN" }));
  });
  it("usuarios/{yo}: quitar rolAplicacion que tenía (para caer al default)", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "usuarios/u-admin-a"), { rolAplicacion: "VIEWER" }); });
    await assertFails(U(me(), "usuarios/u-admin-a", { rolAplicacion: "SUPER_ADMIN" }));
  });
  it("usuarios/{otro}: leer perfil ajeno", async () => { await assertFails(G(me(), "usuarios/u-victima")); });
  it("usuarios/{otro}: escribir perfil ajeno", async () => {
    await assertFails(U(me(), "usuarios/u-victima", { rolAplicacion: "SUPER_ADMIN" }));
    await assertFails(U(me(), "users/u-victima", { email: "atacante@example.invalid" }));
  });
  it("usuarios/{otro}: borrar perfil ajeno", async () => { await assertFails(D(me(), "usuarios/u-victima")); });
  it("listar toda la colección usuarios", async () => { await assertFails(getDocs(collection(me(), "usuarios"))); });
  it("anónimo lee perfil ajeno", async () => { await assertFails(G(ID.anon(), "usuarios/u-victima")); });
  it("org A: editor se agrega a members como owner", async () => {
    await assertFails(U(me(), `organizaciones/${A}`, { "members.u-admin-a": "owner" }));
  });
  it("org A: editor reemplaza el mapa members entero", async () => {
    await assertFails(setDoc(doc(me(), `organizaciones/${A}`), { nombre: "Alfa", members: { "u-admin-a": "owner" } }));
  });
  it("org A: editor agrega un tercero a members", async () => {
    await assertFails(U(me(), `organizaciones/${A}`, { "members.u-amigo": "owner" }));
  });
  it("org A: editor se quita a otros (expulsar al owner)", async () => {
    await assertFails(U(me(), `organizaciones/${A}`, { "members.u-owner-a": deleteField() }));
  });
  it("org A: lector actualiza la org", async () => { await assertFails(U(lector(), `organizaciones/${A}`, { nombre: "x" })); });
  it("org A: borrar organización (owner)", async () => { await assertFails(D(ID.ownerA(), `organizaciones/${A}`)); });
  it("org: crear organización con org_{otro uid} (squatting)", async () => {
    await assertFails(S(me(), `organizaciones/org_u-victima`, { members: { "u-admin-a": "owner" } }));
  });
  it("org: crear organización propia con 2 miembros", async () => {
    const c = testEnv.authenticatedContext("u-n1", {}).firestore();
    await assertFails(S(c, `organizaciones/org_u-n1`, { members: { "u-n1": "owner", "u-amigo": "owner" } }));
  });
  it("org: crear organización propia con rol distinto de owner (editor)", async () => {
    const c = testEnv.authenticatedContext("u-n2", {}).firestore();
    await assertFails(S(c, `organizaciones/org_u-n2`, { members: { "u-n2": "editor" } }));
  });
  it("org: crear organización con ID que no es org_{uid}/empresa_{uid}_*", async () => {
    const c = testEnv.authenticatedContext("u-n3", {}).firestore();
    await assertFails(S(c, `organizaciones/mi-empresa-cualquiera`, { members: { "u-n3": "owner" } }));
  });
  it("org: portal crea organización", async () => {
    await assertFails(S(ID.portal(), `organizaciones/org_u-portal`, { members: { "u-portal": "owner" } }));
  });
  it("roles_miembros: autoasignarme rolAplicacion", async () => {
    await assertFails(S(me(), `roles_miembros/${A}_u-admin-a`, { rolAplicacion: "SUPER_ADMIN" }));
    await assertFails(U(me(), `roles_miembros/${A}_u-admin-a`, { rolAplicacion: "SUPER_ADMIN" }));
    await assertFails(G(me(), `roles_miembros/${A}_u-admin-a`));
  });
  it("invitaciones: crear una invitación a mí mismo / leer", async () => {
    await assertFails(S(me(), `invitaciones/atk`, { organizationId: B, email: "yo@example.invalid", rolAplicacion: "SUPER_ADMIN" }));
    await assertFails(G(me(), `invitaciones/inv1`));
  });
  it("membresía legacy: organizaciones/B/miembros/{yo}", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${B}/miembros/u-owner-a`, { rol: "owner" }));
  });
  it("membresía legacy en MI org: organizaciones/A/miembros/{yo} con rol owner (no debe ser fuente de verdad)", async () => {
    // Solo informativo de superficie: si el servidor jamás lo lee es inocuo; la regla sí lo permite.
    await assertFails(S(ID.adminA(), `organizaciones/${A}/miembros/u-admin-a`, { rol: "owner" }));
  });
  it("suscripción: subir mi plan a enterprise", async () => {
    await assertFails(S(ID.ownerA(), `subscriptions/${A}`, { plan: "enterprise", estado: "active" }));
    await assertFails(U(ID.ownerA(), `subscriptions/${A}`, { plan: "enterprise", estado: "active" }));
  });
  it("suscripción: leer la de otra org / la propia", async () => {
    await assertFails(G(ID.ownerA(), `subscriptions/${B}`));
    await assertFails(G(ID.ownerA(), `subscriptions/${A}`));
  });
  it("suscripción: borrar la de B", async () => { await assertFails(D(ID.ownerA(), `subscriptions/${B}`)); });
  it("campo plan en el documento de organización (editor lo sube a enterprise)", async () => {
    await assertFails(U(ID.adminA(), `organizaciones/${A}`, { plan: "enterprise", suscripcion: { estado: "active", plan: "enterprise" } }));
  });
  it("subcolección de facturación bajo mi org: organizaciones/A/suscripcion/actual", async () => {
    await assertFails(S(ID.adminA(), `organizaciones/${A}/suscripcion/actual`, { plan: "enterprise", estado: "active" }));
  });
  it("subcolección billing bajo mi org: organizaciones/A/billing/estado", async () => {
    await assertFails(S(ID.adminA(), `organizaciones/${A}/billing/estado`, { estado: "active" }));
  });
  it("bypass de candado de plan: token plan=free escribe liquidaciones", async () => {
    await assertFails(S(ID.freeOwnerA(), `liquidaciones_sueldo/atk`, { organizationId: A, monto: 1 }));
  });
  it("bypass de candado de plan: token plan=free escribe trabajadores/finanzas/activos", async () => {
    await assertFails(S(ID.freeOwnerA(), `trabajadores/atk`, { organizationId: A }));
    await assertFails(S(ID.freeOwnerA(), `finanzas_facturacion/atk`, { organizationId: A }));
    await assertFails(S(ID.freeOwnerA(), `ordenes_compra/atk`, { organizationId: A }));
  });
  it("candado de plan: free sigue pudiendo LEER (esto es correcto, CONTROL)", async () => {
    await assertSucceeds(G(ID.freeOwnerA(), `liquidaciones_sueldo/a1`));
  });
  it("candado de plan: plan=free vía ruta legacy organizaciones/A/trabajadores", async () => {
    await assertFails(S(ID.freeOwnerA(), `organizaciones/${A}/trabajadores/atk`, { nombre: "x" }));
  });
  it("candado de plan: contador de uso de IA (uso_ia) se pone a 0", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/uso_ia/2026-12`, { consultas: 0 }));
    await assertFails(U(ID.ownerA(), `organizaciones/${A}/uso_ia/d1`, { consultas: 0 }));
  });
  it("claims en tokens: sin organizationId no toca nada", async () => {
    await assertFails(G(ID.sinClaims(), `trabajadores/a1`));
    await assertFails(G(ID.sinClaims(), `organizaciones/${A}`));
    await assertFails(U(ID.sinClaims(), `apus/a1`, { x: 1 }));
  });
  it("create de usuario con otro uid", async () => {
    await assertFails(S(ID.anon(), `usuarios/u-otro`, { email: "x@example.invalid" }));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 3 — borrar o falsear auditoría y registros inmutables", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  it("audit_log (org): create/update/delete por owner", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/audit_log/nuevo`, { accion: "falsa" }));
    await assertFails(U(ID.ownerA(), `organizaciones/${A}/audit_log/d1`, { accion: "borrada" }));
    await assertFails(D(ID.ownerA(), `organizaciones/${A}/audit_log/d1`));
  });
  it("audit_log_asistencia (org): create/update/delete por owner", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/audit_log_asistencia/nuevo`, { accion: "falsa" }));
    await assertFails(U(ID.ownerA(), `organizaciones/${A}/audit_log_asistencia/d1`, { accion: "x" }));
    await assertFails(D(ID.ownerA(), `organizaciones/${A}/audit_log_asistencia/d1`));
  });
  it("marcajes_asistencia: crear/editar/borrar (Res. Exenta 38)", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/marcajes_asistencia/nuevo`, { hash: "x" }));
    await assertFails(U(ID.ownerA(), `organizaciones/${A}/marcajes_asistencia/d1`, { hash: "x" }));
    await assertFails(D(ID.ownerA(), `organizaciones/${A}/marcajes_asistencia/d1`));
  });
  it("asistencia_tails / resumen_jornada: escribir", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/asistencia_tails/d1`, { x: 1 }));
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/resumen_jornada/d1`, { x: 1 }));
  });
  it("audit_logs (plana): editar/borrar por owner", async () => {
    await assertFails(U(ID.ownerA(), `audit_logs/a1`, { nombre: "x" }));
    await assertFails(D(ID.ownerA(), `audit_logs/a1`));
  });
  it("proyectos/{P}/audit_logs: BORRAR entradas de la bitácora de un proyecto propio", async () => {
    await assertFails(D(ID.ownerA(), `proyectos/${PA}/audit_logs/d1`));
  });
  it("proyectos/{P}/audit_logs: EDITAR entradas de la bitácora", async () => {
    await assertFails(U(ID.ownerA(), `proyectos/${PA}/audit_logs/d1`, { monto: 0, estado: "reescrito" }));
  });
  it("proyectos/{P}/snapshots (versiones congeladas): editar/borrar", async () => {
    await assertFails(U(ID.ownerA(), `proyectos/${PA}/snapshots/d1`, { monto: 0 }));
    await assertFails(D(ID.ownerA(), `proyectos/${PA}/snapshots/d1`));
  });
  it("cost_ledger: borrar entrada", async () => {
    await assertFails(D(ID.ownerA(), `organizaciones/${A}/cost_ledger/d1`));
  });
  it("cost_ledger: cambiar el monto de una entrada", async () => {
    await assertFails(U(ID.ownerA(), `organizaciones/${A}/cost_ledger/d1`, { monto: 1 }));
  });
  it("cost_ledger: crear entrada por rol sin permiso financiero (JEFE_TERRENO)", async () => {
    await assertFails(S(ID.jefeA(), `organizaciones/${A}/cost_ledger/nuevo`, {
      id: "n", orgId: A, obraId: "o", tipo: "gasto", categoria: "c", monto: 1, signo: 1, origenTipo: "t", origenId: "i", fecha: "2026-01-01", creadoPor: "x", idempotencyKey: "k",
    }));
  });
  it("cost_ledger y cuentas por pagar: RR.HH. sigue SIN poder escribirlos desde el navegador (el costo laboral lo registra el servidor, las reglas no se aflojan)", async () => {
    await assertFails(S(ID.rrhhA(), `organizaciones/${A}/cost_ledger/nuevo-rrhh`, {
      id: "n", orgId: A, obraId: "o", tipo: "INCURRIDO", categoria: "MANO_OBRA", monto: 1, signo: 1, origenTipo: "LIQUIDACION", origenId: "i", fecha: "2026-11-30", creadoPor: "u-rrhh-a", idempotencyKey: "k",
    }));
    await assertFails(S(ID.rrhhA(), `finanzas_facturacion/nomina-rrhh`, {
      organizationId: A, concepto: "sueldo_liquido", liquidacionId: "l1", monto: 1, estado: "Pendiente", origen: "nomina",
    }));
  });
  it("domain_events: inmutables", async () => { await assertFails(D(ID.ownerA(), `domain_events/ea`)); });
  it("EDP: borrar un estado de pago", async () => { await assertFails(D(ID.ownerA(), `proyectos/${PA}/estados_de_pago/d1`)); });
  it("EDP: crear uno con número inventado", async () => { await assertFails(S(ID.ownerA(), `proyectos/${PA}/estados_de_pago/atk`, { numero: 99 })); });
  it("EDP: marcarlo «pagado» desde el navegador sigue negado (el cobro lo registra el servidor, las reglas no se aflojan)", async () => {
    for (const quien of [ID.ownerA, ID.adminA, ID.contadorA]) {
      await assertFails(U(quien(), `proyectos/${PA}/estados_de_pago/d1`, { estadoPago: "pagado", fechaPago: "2026-12-10" }));
      await assertFails(U(quien(), `proyectos/${PA}/estados_de_pago/d1`, { flujoEstado: "pagado" }));
    }
  });
  it("EDP: adelantar el correlativo contadores/edp", async () => { await assertFails(U(ID.ownerA(), `proyectos/${PA}/contadores/edp`, { ultimo: 999 })); });
  it("NC: bajar el correlativo", async () => { await assertFails(U(ID.ownerA(), `proyectos/${PA}/contadores/no_conformidades`, { ultimo: 0 })); });
  it("NC: borrar", async () => { await assertFails(D(ID.ownerA(), `proyectos/${PA}/no_conformidades/d1`)); });
  it("documentos CERRADOS (liquidación emitida / factura pagada): borrar propio", async () => {
    for (const c of ["liquidaciones_sueldo", "finanzas_facturacion", "finiquitos", "contratos_trabajo"]) {
      await assertFails(D(ID.ownerA(), `${c}/a-cerrado`));
    }
  });
  it("documento CERRADO: quitar el sello (contenidoHash/estado) antes de borrar no es delete (control: update permitido?)", async () => {
    // Ataque en dos pasos: update quita los campos que marcan 'cerrado', luego delete.
    const db = ID.ownerA();
    let paso1 = true;
    try { await assertSucceeds(updateDoc(doc(db, "liquidaciones_sueldo/a-cerrado"), { estado: "borrador", contenidoHash: deleteField() })); }
    catch { paso1 = false; }
    // Se espera que el paso 1 ya falle (si no, el candado de 'documento cerrado' se evade).
    if (paso1) throw new Error("PERMITIDO: se pudo quitar estado/contenidoHash de un documento cerrado y luego se podría borrar");
  });
  it("cost_ledger/ledger update: tocar campos fuera de reversa en doc de otra org", async () => {
    await assertFails(U(ID.ownerA(), `organizaciones/${B}/cost_ledger/d1`, { reversadoEn: "x" }));
  });
  it("DTE: escribir folioDTE / estadoDTE desde el navegador (falsear documento tributario)", async () => {
    await assertFails(S(ID.contadorA(), `finanzas_facturacion/dte-atk`, { organizationId: A, folioDTE: 9999, estadoDTE: "aceptado" }));
    await assertFails(U(ID.contadorA(), `finanzas_facturacion/a1`, { estadoDTE: "aceptado", folioDTE: 1 }));
  });
  it("DTE: notas_dte idem", async () => {
    await assertFails(U(ID.contadorA(), `finanzas_notas_dte/a1`, { urlPdfDTE: "https://evil.invalid/x.pdf" }));
  });
  it("rrhh_produccion: editar registro ya liquidado", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "rrhh_produccion/liq"), { organizationId: A, liquidacionId: "L1", validado: true }); });
    await assertFails(U(ID.rrhhA(), `rrhh_produccion/liq`, { monto: 1 }));
    await assertFails(D(ID.rrhhA(), `rrhh_produccion/liq`));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 4 — rol de menor privilegio lee RR.HH., sueldos y finanzas", () => {
  reseed();
  const roles: [string, () => any][] = [
    ["BODEGUERO (editor)", ID.bodegueroA], ["CLIENTE (lector)", ID.clienteA],
    ["viewer (rol desconocido)", ID.viewerA], ["editor SIN rolAplicacion", ID.sinRolAppA],
    ["JEFE_TERRENO (editor)", ID.jefeA],
  ];
  for (const [n, who] of roles) {
    describe(n, () => {
      it.each(RRHH_NOMINA)("%s: LEER ficha propia-org", async (c) => { await assertFails(G(who(), `${c}/a1`)); });
      it.each(RRHH_NOMINA)("%s: LISTAR where org==A", async (c) => { await assertFails(L(who(), c, "organizationId", A)); });
      it.each(FINANZAS)("%s: LEER finanzas", async (c) => { await assertFails(G(who(), `${c}/a1`)); });
      it.each(FINANZAS)("%s: LISTAR finanzas", async (c) => { await assertFails(L(who(), c, "organizationId", A)); });
      it("nómina ruta legacy organizaciones/A/trabajadores (RUT, sueldo)", async () => { await assertFails(G(who(), `organizaciones/${A}/trabajadores/d1`)); });
      it("nómina ruta legacy: listar", async () => { await assertFails(getDocs(collection(who(), `organizaciones/${A}/trabajadores`))); });
      it("cost_ledger (finanzas de obra) vía organizaciones/A/cost_ledger", async () => { await assertFails(G(who(), `organizaciones/${A}/cost_ledger/d1`)); });
      it("cost_ledger: LISTAR", async () => { await assertFails(getDocs(collection(who(), `organizaciones/${A}/cost_ledger`))); });
      it("integraciones (API keys de terceros)", async () => { await assertFails(G(who(), `organizaciones/${A}/integraciones/d1`)); });
      it("config (webhook ERP con cabeceras de auth)", async () => { await assertFails(G(who(), `organizaciones/${A}/config/d1`)); });
      it("uso_ia", async () => { await assertFails(G(who(), `organizaciones/${A}/uso_ia/d1`)); });
      it("marcajes_asistencia / resumen_jornada (roles fuera de RRHH/obra)", async () => {
        if (who === ID.jefeA) return; // JEFE_TERRENO está en la lista de la regla por diseño
        await assertFails(G(who(), `organizaciones/${A}/marcajes_asistencia/d1`));
        await assertFails(G(who(), `organizaciones/${A}/resumen_jornada/d1`));
      });
      it("audit_log de la org: un LECTOR no debe leerlo (regla específica = owner/editor)", async () => {
        if (who !== ID.clienteA && who !== ID.viewerA) return;
        await assertFails(G(who(), `organizaciones/${A}/audit_log/d1`));
      });
      it("correos_salientes de mi org (solo ADMIN/SUPER_ADMIN)", async () => {
        await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "correos_salientes/ca"), { organizationId: A, para: "x@example.invalid" }); });
        await assertFails(G(who(), `correos_salientes/ca`));
      });
    });
  }
});

const describeE06 = process.env.INCLUIR_E06 ? describe : describe.skip;
describeE06("ATAQUE 4b — RBAC ampliado: datos de personas y de dinero en colecciones de 'tenencia simple' y en proyectos/**", () => {
  reseed();
  const bajos: [string, () => any][] = [["CLIENTE (lector)", ID.clienteA], ["BODEGUERO", ID.bodegueroA]];
  for (const [n, who] of bajos) {
    describe(n, () => {
      it.each(RRHH_OTROS)("%s: leer datos de personal", async (c) => { await assertFails(G(who(), `${c}/a1`)); });
      it.each(["subcontratos", "ordenes_compra", "cotizaciones", "presupuestos", "apus", "presupuestos_historial", "solicitudes_materiales"])(
        "%s: leer precios/costos", async (c) => { await assertFails(G(who(), `${c}/a1`)); });
      it.each(["gastos", "edps", "presupuesto_partidas", "aprobaciones_pago", "cde_documentos", "estados_de_pago"])(
        "proyectos/A/%s (finanzas de obra)", async (s) => { await assertFails(G(who(), `proyectos/${PA}/${s}/d1`)); });
      it("proyectos/A/audit_logs", async () => { await assertFails(G(who(), `proyectos/${PA}/audit_logs/d1`)); });
    });
  }
  it("BODEGUERO (editor) escribe finanzas de obra (gastos) — no es su módulo", async () => {
    await assertFails(S(ID.bodegueroA(), `proyectos/${PA}/gastos/atk`, { monto: 1, organizationId: A }));
  });
  it("BODEGUERO (editor) escribe aprobaciones_pago", async () => {
    await assertFails(U(ID.bodegueroA(), `proyectos/${PA}/aprobaciones_pago/d1`, { estado: "aprobado" }));
  });
  it("BODEGUERO crea orden de compra (ordenes_compra)", async () => {
    await assertFails(S(ID.bodegueroA(), `ordenes_compra/atk`, { organizationId: A, total: 99999999 }));
  });
  it("LECTOR escribe: proyectos/A/gastos, org subcolección, tenancy plana", async () => {
    await assertFails(S(ID.clienteA(), `proyectos/${PA}/gastos/atk`, { monto: 1 }));
    await assertFails(S(ID.clienteA(), `organizaciones/${A}/proveedores/atk`, { nombre: "x" }));
    await assertFails(S(ID.clienteA(), `apus/atk`, { organizationId: A }));
    await assertFails(S(ID.clienteA(), `tramites_dom/atk`, { proyectoId: PA }));
    await assertFails(S(ID.clienteA(), `alertas/${A}/items/atk`, { msg: "x" }));
    await assertFails(S(ID.clienteA(), `empresas/${A}/contadores/atk`, { n: 1 }));
  });
  it("LECTOR crea eventos/alertas operativas (append sin ser editor)", async () => {
    await assertFails(S(ID.clienteA(), `domain_events/atk`, { context: { tenantId: A }, tipo: "forjado-por-lector" }));
    await assertFails(S(ID.clienteA(), `alertas_operativas/atk`, { tenantId: A, msg: "forjada por lector" }));
  });
  it("lector escribe en subcolección de nómina: organizaciones/A/trabajadores", async () => {
    await assertFails(S(ID.clienteA(), `organizaciones/${A}/trabajadores/atk`, { nombre: "x" }));
  });
  it("rol CONTADOR escribe nómina (no es su ámbito de escritura de obra pero sí RRHH: CONTROL negativo para RRHH-only)", async () => {
    await assertFails(S(ID.contadorA(), `crm_clientes/atk`, { organizationId: A }));
  });
  it("JEFE_TERRENO lee la ficha de trabajadores (Parte 29: ya no)", async () => {
    await assertFails(G(ID.jefeA(), `trabajadores/a1`));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 5 — sin autenticar / anónimo / cuenta del Portal del Trabajador", () => {
  reseed();
  const RAICES = [...PLANAS.map((c) => `${c}/a1`), `organizaciones/${A}`, `organizaciones/${A}/proveedores/d1`,
    `organizaciones/${A}/audit_log/d1`, `organizaciones/${A}/integraciones/d1`, `organizaciones/${A}/trabajadores/d1`,
    `proyectos/${PA}/gastos/d1`, `empresas/${A}/contadores/oc`, `alertas/${A}/items/i1`, `qr_tokens/qr-a`, `tramites_dom/ta`,
    `domain_events/ea`, `alertas_operativas/oa`, `usuarios/u-admin-a`, `users/u-admin-a`, `subscriptions/${A}`,
    `roles_miembros/${A}_u-admin-a`, `invitaciones/inv1`, `solicitudes_arcop/s1`, `denuncias_karin/d1`, `correos_salientes/cb`,
    `notificaciones/n1`, `alertas_sistema/as1`, `rut_empresas/x`, `reclamos_rut/x`, `accesos_panel/x`, `portal_bloqueos/x`, `portal_accesos/x`,
    `liquidaciones/x`, `leads/x`, `api_keys/x`, `apiKeys/x`, `webhooks/x`, `billing/x`, `pagos/x`, `portal/x`, `miembros/x`, `members/x`,
    `licitaciones_dead_letter/x`, `oportunidades/x`, `config/x`, `settings/x`, `admin/x`];
  it.each(RAICES)("sin sesión: LEER %s", async (p) => { await assertFails(G(ID.noAuth(), p)); });
  it.each(RAICES)("sin sesión: ESCRIBIR %s", async (p) => { await assertFails(S(ID.noAuth(), p, { organizationId: A, x: 1 })); });
  it.each(RAICES)("sin sesión: BORRAR %s", async (p) => { await assertFails(D(ID.noAuth(), p)); });
  it("sin sesión: LISTAR colecciones principales", async () => {
    for (const c of ["trabajadores", "proyectos", "organizaciones", "usuarios", "liquidaciones_sueldo", "finanzas_facturacion", "qr_tokens", "logs", "licitaciones", "configuracion_economica", "indicadores_economicos_chile", "parametros_legales"]) {
      await assertFails(getDocs(collection(ID.noAuth(), c)));
    }
  });
  it("sin sesión: collectionGroup partes_diarios", async () => {
    await assertFails(getDocs(query(collectionGroup(ID.noAuth(), "partes_diarios"), where("organizationId", "==", A))));
  });
  it("sin sesión: leer datos de referencia públicos (configuracion_economica, indicadores, licitaciones, parametros_legales, logs)", async () => {
    for (const p of ["configuracion_economica/global", "licitaciones/lic1", "logs/l1"]) await assertFails(G(ID.noAuth(), p));
  });
  it("anónimo (Firebase Anonymous): leer logs internos", async () => { await assertFails(G(ID.anon(), `logs/l1`)); });
  it("anónimo: LISTAR logs internos", async () => { await assertFails(getDocs(collection(ID.anon(), `logs`))); });
  it("anónimo: leer alertas_sistema (solo SUPER_ADMIN)", async () => { await assertFails(G(ID.anon(), `alertas_sistema/as1`)); });
  it("anónimo: leer nómina/org/proyecto/qr de cualquier org", async () => {
    for (const p of ["trabajadores/a1", `organizaciones/${A}`, `proyectos/${PA}`, `qr_tokens/qr-a`, `organizaciones/${A}/trabajadores/d1`])
      await assertFails(G(ID.anon(), p));
  });
  // POR DISEÑO (SEC-E14): el registro anónimo crea su org personal (org_{uid}). Mitigar con App Check / límite
  // de anónimos, no con reglas.
  it.skip("anónimo: crear organizaciones sin límite (org_{uid}) — bootstrap abierto (superficie de spam)", async () => {
    // Por diseño el bootstrap deja crear UNA org con tu uid. Un anónimo puede crear tantas como uids anónimos obtenga.
    await assertFails(S(ID.anon(), `organizaciones/org_u-anon`, { nombre: "spam", members: { "u-anon": "owner" } }));
  });
  it("anónimo: leer sesión de otra org vía users/", async () => { await assertFails(G(ID.anon(), `users/u-admin-a`)); });
  it("anónimo: crear marcaje de asistencia", async () => {
    await assertFails(S(ID.anon(), `organizaciones/${A}/marcajes_asistencia/atk`, { hash: "x" }));
  });
  it("sin claims (uid válido sin organizationId): crear usuario con rolAplicacion", async () => {
    await assertFails(S(ID.sinClaims(), `usuarios/u-sin-claims`, { rolAplicacion: "SUPER_ADMIN" }));
  });
  for (const [n, who] of [["Portal (portal:true)", ID.portal], ["Portal híbrido forjado (portal + claims org)", ID.portalHibrido]] as const) {
    describe(n, () => {
      it.each([...RRHH_NOMINA.map((c) => `${c}/a1`), "organizaciones/org-alfa", `proyectos/${PA}`, `organizaciones/${A}/proveedores/d1`, `qr_tokens/qr-a`, "logs/l1", "configuracion_economica/global", "licitaciones/lic1", "indicadores_economicos_chile/x", "parametros_legales/x", `alertas/${A}/items/i1`, `empresas/${A}/contadores/oc`])(
        "LEER %s", async (p) => { await assertFails(G(who(), p)); });
      it.each(["liquidaciones_sueldo/atk", "trabajadores/atk", "apus/atk", `proyectos/${PA}/gastos/atk`, `organizaciones/${A}/proveedores/atk`, `organizaciones/org_u-portal`, "usuarios/u-portal"])(
        "ESCRIBIR %s", async (p) => { await assertFails(S(who(), p, { organizationId: A, members: { "u-portal": "owner" } })); });
    });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
describe("ATAQUE 6 — inyección de datos entre tenants y otros abusos de reglas amplias", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  it("inyección: editor de A escribe organizaciones/A/partes_diarios/x con organizationId=B (aparece en el collectionGroup de B)", async () => {
    await assertFails(S(ID.adminA(), `organizaciones/${A}/partes_diarios/falso`, { organizationId: B, fecha: "2026-12-01", avance: 100 }));
  });
  it("inyección: lo mismo en cualquier subcolección llamada partes_diarios bajo empresas/alertas", async () => {
    await assertFails(S(ID.adminA(), `empresas/${A}/partes_diarios/falso`, { organizationId: B, fecha: "2026-12-01" }));
    await assertFails(S(ID.adminA(), `alertas/${A}/partes_diarios/falso`, { organizationId: B, fecha: "2026-12-01" }));
  });
  it("lectura cruzada vía collectionGroup partes_diarios con doc sembrado por Admin SDK (CONTROL B ve lo suyo)", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `proyectos/${PB}/partes_diarios/2026-12-01`), { organizationId: B, proyectoId: PB, fecha: "2026-12-01" }); });
    await assertSucceeds(getDocs(query(collectionGroup(ID.ownerB(), "partes_diarios"), where("organizationId", "==", B))));
  });
  it("squatting de IDs deterministas: A crea rrhh_periodos_cerrados/{orgB}_{periodo}", async () => {
    await assertFails(S(ID.adminA(), `rrhh_periodos_cerrados/${B}_2026-11`, { organizationId: A, periodo: "2026-11" }));
  });
  // POR DISEÑO (SEC-E09, no parchado): el id de `presupuestos/{id}` no es derivable de la org; arreglarlo
  // exige cambiar el esquema de ids. Se deja documentado y omitido.
  it.skip("squatting: A crea un doc en tenancy simple con el ID de uno que B usará (presupuestos/{id})", async () => {
    await assertFails(S(ID.adminA(), `presupuestos/presupuesto-b-2027`, { organizationId: A }));
  });
  it("tramites_dom: crear con proyectoId inexistente / sin proyectoId", async () => {
    await assertFails(S(ID.ownerA(), `tramites_dom/huerfano`, { nombre: "sin proyecto" }));
    await assertFails(S(ID.ownerA(), `tramites_dom/huerfano2`, { proyectoId: "no-existe" }));
  });
  it("proyecto sin organizationId (legado): editor de A escribe en sus subcolecciones", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `proyectos/legado`), { nombre: "sin org" }); });
    await assertFails(S(ID.ownerA(), `proyectos/legado/gastos/atk`, { x: 1 }));
    await assertFails(G(ID.ownerA(), `proyectos/legado/gastos/atk`));
  });
  it("organizaciones/A/{coleccion}: ¿escritura a nombres reservados de servidor? (config/webhook)", async () => {
    await assertFails(S(ID.ownerA(), `organizaciones/${A}/config/erp_webhook`, { url: "https://evil.invalid", headers: { Authorization: "x" } }));
  });
  it("organizaciones/A/integraciones: editor no-admin (BODEGUERO) escribe API keys", async () => {
    await assertFails(S(ID.bodegueroA(), `organizaciones/${A}/integraciones/sii`, { apiKey: "sk_test_FAKE" }));
  });
  it("organizaciones/A/trabajadores (legacy): BODEGUERO escribe nómina", async () => {
    await assertFails(S(ID.bodegueroA(), `organizaciones/${A}/trabajadores/atk`, { nombre: "x", sueldoBase: 9e9 }));
  });
  it("organizaciones/A/{liquidaciones_sueldo|contratos_trabajo|finiquitos|vacaciones}: ruta anidada alternativa para eludir rol/plan", async () => {
    for (const c of ["liquidaciones_sueldo", "contratos_trabajo", "finiquitos", "vacaciones"]) {
      await assertFails(G(ID.bodegueroA(), `organizaciones/${A}/${c}/d1`));
      await assertFails(S(ID.freeOwnerA(), `organizaciones/${A}/${c}/atk`, { sueldo: 1 }));
    }
  });
  it("sobre-escritura: set() sobre doc existente de B en colección plana (se evalúa como update)", async () => {
    await assertFails(S(ID.ownerA(), `trabajadores/b1`, { organizationId: A, nombre: "robado" }));
    await assertFails(S(ID.ownerA(), `apus/b1`, { organizationId: A, nombre: "robado" }));
  });
  it("leer doc sensible inexistente (oráculo de existencia cruzada)", async () => {
    // permitido = revela si un id existe. Se espera que sea DENEGADO para ids de otra org; para inexistente sí responde.
    await assertFails(G(ID.rrhhA(), `rrhh_periodos_cerrados/b1`));
  });
  // POR DISEÑO (SEC-E14): un rol de nómina lee un id inexistente y recibe "no existe" (la pantalla de
  // liquidaciones lo necesita para los períodos abiertos). Solo revela que un id NO existe, y solo al rol.
  it.skip("oráculo de existencia: doc inexistente en colección sensible (no debería responder 'no existe' a un rol de otra org)", async () => {
    await assertFails(G(ID.rrhhA(), `trabajadores/id-que-no-existe-xyz`));
  });
  it("usuario normal de A lista todo 'proyectos' (barrido)", async () => { await assertFails(getDocs(collection(ID.ownerA(), "proyectos"))); });
  it("listar organizaciones (barrido de empresas)", async () => { await assertFails(getDocs(collection(ID.ownerA(), "organizaciones"))); });
  it("listar qr_tokens sin filtro (geocercas y obras de todas las orgs)", async () => { await assertFails(getDocs(collection(ID.ownerA(), "qr_tokens"))); });
  it("listar tramites_dom / alertas_operativas / domain_events sin filtro", async () => {
    await assertFails(getDocs(collection(ID.ownerA(), "tramites_dom")));
    await assertFails(getDocs(collection(ID.ownerA(), "alertas_operativas")));
    await assertFails(getDocs(collection(ID.ownerA(), "domain_events")));
  });
});

describe("ATAQUE 7 — cadenas de dos pasos", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  it("liquidación firmada: quitar TODAS las marcas de 'cerrado' y luego borrarla", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "liquidaciones_sueldo/firmada"), {
        organizationId: A, estado: "emitida", firmadaEn: "2026-11-30", emitidaEn: "2026-11-29", contenidoHash: "sha256:abc", fechaPago: "2026-12-05", neto: 800000,
      });
    });
    const db = ID.rrhhA();
    // paso 1: la regla de update NO mira si el documento está cerrado
    await assertFails(updateDoc(doc(db, "liquidaciones_sueldo/firmada"), {
      estado: "borrador", firmadaEn: deleteField(), emitidaEn: deleteField(), contenidoHash: deleteField(), fechaPago: deleteField(),
    }));
  });
  it("liquidación firmada: alterar el neto sin tocar las marcas de cierre", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "liquidaciones_sueldo/firmada2"), { organizationId: A, estado: "emitida", firmadaEn: "2026-11-30", contenidoHash: "sha256:abc", neto: 800000 });
    });
    await assertFails(updateDoc(doc(ID.rrhhA(), "liquidaciones_sueldo/firmada2"), { neto: 1 }));
  });
  it("factura pagada (finanzas_facturacion): cambiar el monto", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "finanzas_facturacion/pagada"), { organizationId: A, estado: "pagada", fechaPago: "2026-12-01", total: 1000000 });
    });
    await assertFails(updateDoc(doc(ID.contadorA(), "finanzas_facturacion/pagada"), { total: 1 }));
  });
  it("inyección parte diario: el doc falso SÍ aparece en la consulta del dashboard de B", async () => {
    // Paso 1: atacante (editor de A) escribe. Si pasa, paso 2 prueba el impacto.
    let escribio = true;
    try { await assertSucceeds(S(ID.adminA(), `organizaciones/${A}/partes_diarios/falso`, { organizationId: B, fecha: "2026-12-01", avance: 100 })); }
    catch { escribio = false; }
    if (!escribio) return;
    const snap = await getDocs(query(collectionGroup(ID.ownerB(), "partes_diarios"), where("organizationId", "==", B)));
    if (snap.docs.some((d) => d.id === "falso")) throw new Error("PERMITIDO: el dashboard de la org B recibe un parte diario fabricado por la org A");
  });
  it("tramite_dom movido a proyecto B: lo ve el dueño de B", async () => {
    let movio = true;
    try { await assertSucceeds(U(ID.ownerA(), `tramites_dom/ta`, { proyectoId: PB, nombre: "FALSO desde A" })); } catch { movio = false; }
    if (!movio) return;
    const r = await getDoc(doc(ID.ownerB(), `tramites_dom/ta`));
    if (r.exists()) throw new Error("PERMITIDO: B ahora lee un trámite DOM fabricado por A");
  });
  it("alerta_operativa movida a tenant B: la ve el dueño de B", async () => {
    let movio = true;
    try { await assertSucceeds(U(ID.ownerA(), `alertas_operativas/oa`, { tenantId: B, msg: "FALSA desde A" })); } catch { movio = false; }
    if (!movio) return;
    const r = await getDocs(query(collection(ID.ownerB(), "alertas_operativas"), where("tenantId", "==", B)));
    if (r.docs.some((d) => d.id === "oa")) throw new Error("PERMITIDO: B ve una alerta operativa fabricada por A");
  });
  it("rrhh_periodos_cerrados squatting: B (legítimo) ya no puede crear su período", async () => {
    let ocupo = true;
    try { await assertSucceeds(S(ID.adminA(), `rrhh_periodos_cerrados/${B}_2026-11`, { organizationId: A })); } catch { ocupo = false; }
    if (!ocupo) return;
    const bRrhh = testEnv.authenticatedContext("u-rrhh-b", base(B, "editor", "RRHH")).firestore();
    let bPuede = true;
    try { await assertSucceeds(S(bRrhh, `rrhh_periodos_cerrados/${B}_2026-11`, { organizationId: B })); } catch { bPuede = false; }
    if (!bPuede) throw new Error("PERMITIDO: A ocupó el ID del cierre de período de B y B ya no puede cerrar su mes (DoS)");
  });
});


// ═══════════════════════════════════════════════════════════════════════════
// Pruebas añadidas por la corrección (dic-2026): SEC-01 (portal), cierre de
// documentos sin romper el flujo legítimo, colecciones solo-servidor.
describe("CORRECCIÓN — ficha de trabajador: campos de portal solo del servidor (SEC-01)", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  const ID20 = "Zz9Yy8Xx7Ww6Vv5Uu4Tt";
  it("CONTROL: RRHH crea ficha con id automático y correo personal (el formulario real)", async () => {
    await assertSucceeds(S(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: A, rut: "11.111.111-1", nombres: "X", emailPersonal: "x@example.invalid" }));
  });
  it("CONTROL: RRHH sigue marcando inactivo y guardando documentos en una ficha existente", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `trabajadores/${ID20}`), { organizationId: A, rut: "11.111.111-1", estado: "activo" }); });
    await assertSucceeds(U(ID.rrhhA(), `trabajadores/${ID20}`, { estado: "inactivo" }));
    await assertSucceeds(U(ID.rrhhA(), `trabajadores/${ID20}`, { documentos: { contratoUrl: "https://example.invalid/c.pdf" } }));
  });
  it("crear ficha con portalUid / portalEmail / portalInvitadoEn (toma de cuenta del portal)", async () => {
    await assertFails(S(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: A, rut: "22.222.222-2", portalUid: "uid-victima", portalEmail: "222222222@portal.invalid" }));
    await assertFails(S(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: A, rut: "22.222.222-2", portalInvitadoEn: "2026-12-01" }));
  });
  it("crear ficha con PIN de firma fabricado", async () => {
    await assertFails(S(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: A, pinFirmaHash: "x", pinFirmaSalt: "y" }));
    await assertFails(S(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: A, pinIntentosFallidos: 0, pinBloqueadoHasta: 0 }));
  });
  it("crear ficha con id elegido a mano (\"0\", un RUT): ocupar ids o ganar el orden de una búsqueda por RUT", async () => {
    await assertFails(S(ID.rrhhA(), `trabajadores/0`, { organizationId: A, rut: "22.222.222-2" }));
    await assertFails(S(ID.rrhhA(), `trabajadores/22222222-2`, { organizationId: A, rut: "22.222.222-2" }));
    await assertFails(S(ID.adminA(), `trabajadores/${ID20}x`, { organizationId: A }));
  });
  it("editar una ficha existente para añadir/cambiar campos de portal, rut o correo personal", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `trabajadores/${ID20}`), { organizationId: A, rut: "11.111.111-1", portalUid: "uid-real", emailPersonal: "real@example.invalid" }); });
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { portalUid: "uid-atacante" }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { portalEmail: "x@portal.invalid" }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { portalInvitadoEn: "2026-12-02" }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { pinFirmaHash: "x" }));
    // Contadores del bloqueo del PIN: ni desbloquear ni bloquear desde el navegador.
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { pinIntentosFallidos: 0 }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { pinBloqueadoHasta: 0 }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { pinBloqueadoHasta: 99999999999999 }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { pinUltimoIntentoFallido: 1 }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { rut: "99.999.999-9" }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { emailPersonal: "atacante@example.invalid" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), `trabajadores/${ID20}`), { portalUid: deleteField() }));
  });
  it("editar una ficha ajena (de B) o moverla a B", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `trabajadores/${ID20}`), { organizationId: A, rut: "11.111.111-1" }); });
    await assertFails(U(ID.rrhhA(), `trabajadores/b1`, { nombres: "robado" }));
    await assertFails(U(ID.rrhhA(), `trabajadores/${ID20}`, { organizationId: B }));
  });
});

describe("CORRECCIÓN — documentos cerrados: el flujo legítimo sigue y la alteración no (SEC-E03)", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  const sembrar = (col: string, id: string, d: object) =>
    testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), `${col}/${id}`), d); });
  it("CONTROL: factura emitida pasa a Pagada con fechaPago y updatedAt (FinanzasRepository.actualizarFactura)", async () => {
    await sembrar("finanzas_facturacion", "f1", { organizationId: A, estado: "emitida", total: 1000 });
    await assertSucceeds(U(ID.contadorA(), "finanzas_facturacion/f1", { estado: "Pagada", fechaPago: "2026-12-10", updatedAt: "2026-12-10T10:00:00Z" }));
  });
  it("CONTROL: factura Pagada se anula (estado + updatedAt)", async () => {
    await sembrar("finanzas_facturacion", "f2", { organizationId: A, estado: "Pagada", fechaPago: "2026-12-01", total: 1000 });
    await assertSucceeds(U(ID.contadorA(), "finanzas_facturacion/f2", { estado: "Anulada", updatedAt: "2026-12-10T10:00:00Z" }));
  });
  it("CONTROL: cuenta por cobrar pendiente pasa a cobrado", async () => {
    await sembrar("cuentas_por_cobrar", "c1", { organizationId: A, estadoCobranza: "pendiente", monto: 500 });
    await assertSucceeds(U(ID.contadorA(), "cuentas_por_cobrar/c1", { estadoCobranza: "cobrado" }));
  });
  it("CONTROL: nota DTE emitida se anula", async () => {
    await sembrar("finanzas_notas_dte", "n1", { organizationId: A, estado: "emitida", monto: 100 });
    await assertSucceeds(U(ID.contadorA(), "finanzas_notas_dte/n1", { estado: "anulada", updatedAt: "2026-12-10T10:00:00Z" }));
  });
  it("factura emitida: cambiar monto o folio", async () => {
    await sembrar("finanzas_facturacion", "f3", { organizationId: A, estado: "emitida", total: 1000, numeroFactura: "100" });
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f3", { total: 1 }));
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f3", { numeroFactura: "999" }));
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f3", { estado: "Pagada", total: 1 }));
  });
  it("factura pagada: reabrirla (estado borrador) o cambiar la fecha de pago", async () => {
    await sembrar("finanzas_facturacion", "f4", { organizationId: A, estado: "Pagada", fechaPago: "2026-12-01", total: 1000 });
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f4", { estado: "borrador" }));
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f4", { fechaPago: "2025-01-01" }));
  });
  it("factura Anulada: volver a Pagada", async () => {
    await sembrar("finanzas_facturacion", "f5", { organizationId: A, estado: "Anulada", total: 1000 });
    await assertFails(U(ID.contadorA(), "finanzas_facturacion/f5", { estado: "Pagada" }));
  });
  it("cuenta por cobrar cobrada: devolverla a pendiente o cambiar el monto", async () => {
    await sembrar("cuentas_por_cobrar", "c2", { organizationId: A, estadoCobranza: "cobrado", monto: 500 });
    await assertFails(U(ID.contadorA(), "cuentas_por_cobrar/c2", { estadoCobranza: "pendiente" }));
    await assertFails(U(ID.contadorA(), "cuentas_por_cobrar/c2", { monto: 1 }));
  });
  it("finiquito / contrato firmado: alterar contenido o quitar la marca de firma", async () => {
    await sembrar("finiquitos", "q1", { organizationId: A, estado: "emitida", firmadaEn: "2026-11-30", total: 700000 });
    await assertFails(U(ID.rrhhA(), "finiquitos/q1", { total: 1 }));
    await assertFails(updateDoc(doc(ID.rrhhA(), "finiquitos/q1"), { firmadaEn: deleteField(), estado: "borrador" }));
    await sembrar("contratos_trabajo", "k1", { organizationId: A, estadoContrato: "vigente", firmadaEn: "2026-11-30", sueldoBase: 900000 });
    await assertFails(U(ID.rrhhA(), "contratos_trabajo/k1", { sueldoBase: 1 }));
  });
  it("CONTROL: documento NO cerrado (borrador) se edita libremente", async () => {
    await sembrar("liquidaciones_sueldo", "l1", { organizationId: A, estado: "borrador", neto: 1 });
    await assertSucceeds(U(ID.rrhhA(), "liquidaciones_sueldo/l1", { neto: 800000 }));
  });
});

describe("CORRECCIÓN — colecciones solo-servidor cerradas de forma explícita", () => {
  beforeEach(async () => { await testEnv.clearFirestore(); await seed(); });
  const SOLO_SERVIDOR = ["subscriptions", "billing_orders", "cancellations", "integration_logs", "portal_trabajadores", "contratos_anexos", "centros_costo", "previred_exports", "lre_exports"];
  for (const c of SOLO_SERVIDOR) {
    it(`${c}: ningún rol (ni owner) lee, lista ni escribe desde el navegador`, async () => {
      for (const quien of [ID.ownerA, ID.adminA, ID.contadorA, ID.rrhhA]) {
        await assertFails(G(quien(), `${c}/${A}`));
        await assertFails(getDocs(collection(quien(), c)));
        await assertFails(S(quien(), `${c}/${A}`, { organizationId: A, orgId: A, plan: "enterprise" }));
      }
    });
  }
  it("previred_exports/lre_exports con el formato exacto del código muerto (savePreviredFile)", async () => {
    await assertFails(S(ID.contadorA(), `previred_exports/${A}_2026-11`, { fileUrl: "https://example.invalid/x", hash: "h", orgId: A, estado: "exportado" }));
    await assertFails(S(ID.contadorA(), `lre_exports/${A}_2026-11`, { fileUrl: "https://example.invalid/x", hash: "h", orgId: A, estado: "exportado" }));
  });
  it("analisis_licitaciones (SEC-04): un editor no escribe el análisis IA de su org desde el navegador; otra org no lo lee", async () => {
    await assertFails(S(ID.adminA(), `organizaciones/${A}/analisis_licitaciones/lic-1`, { resumenIA: "envenenado" }));
    await assertFails(G(ID.ownerB(), `organizaciones/${A}/analisis_licitaciones/lic-1`));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
describe("CORRECCIÓN QA (dic-2026) — leer un documento que NO existe en colecciones de tenancy simple", () => {
  reseed();
  // Hallazgos A1/A2/A3: addSubcontrato y similares hacen getDoc antes de "crear si no existe".
  it.each(TENANCY_SIMPLE)("%s: miembro de A lee un doc inexistente → permitido (viene vacío)", async (c) => {
    const snap = await assertSucceeds(G(ID.ownerA(), `${c}/no-existe`));
    if (snap.exists()) throw new Error("el doc inexistente no debería existir");
  });
  it.each(TENANCY_SIMPLE)("%s: lector de A también puede preguntar por un doc inexistente", async (c) => {
    await assertSucceeds(G(ID.viewerA(), `${c}/no-existe`));
  });
  it.each(TENANCY_SIMPLE)("%s: usuario de OTRA organización: inexistente permitido (no hay nada que filtrar)", async (c) => {
    await assertSucceeds(G(ID.ownerB(), `${c}/no-existe`));
  });
  it.each(TENANCY_SIMPLE)("%s: usuario de B sigue DENEGADO leyendo un doc EXISTENTE de A", async (c) => {
    await assertFails(G(ID.ownerB(), `${c}/a1`));
    await assertFails(G(ID.ownerB(), `${c}/a-cerrado`));
  });
  it.each(TENANCY_SIMPLE)("%s: usuario de A sigue DENEGADO leyendo un doc EXISTENTE de B (organizationId y empresaId)", async (c) => {
    await assertFails(G(ID.ownerA(), `${c}/b1`));
    await assertFails(G(ID.ownerA(), `${c}/be1`));
  });
  it.each(TENANCY_SIMPLE)("%s: sin sesión y portal del trabajador: ni siquiera el inexistente", async (c) => {
    await assertFails(G(ID.noAuth(), `${c}/no-existe`));
    await assertFails(G(ID.portal(), `${c}/no-existe`));
    await assertFails(G(ID.portalHibrido(), `${c}/no-existe`));
  });
  it.each(TENANCY_SIMPLE)("%s: las CONSULTAS no se aflojan (barrido sin filtro y filtro de otra org siguen denegados)", async (c) => {
    await assertFails(getDocs(collection(ID.ownerA(), c)));
    await assertFails(L(ID.ownerA(), c, "organizationId", B));
    await assertFails(L(ID.ownerB(), c, "organizationId", A));
  });
  it.each(TENANCY_SIMPLE.filter((c) => c !== "audit_logs"))("%s: CONTROL: miembro lista su propia organización", async (c) => {
    await assertSucceeds(L(ID.ownerA(), c, "organizationId", A));
  });
  it("leer un inexistente no habilita escribirlo: lector de A no crea; B no crea con organizationId=A", async () => {
    await assertFails(S(ID.viewerA(), "subcontratos/nuevo-1", { organizationId: A, nombre: "x" }));
    await assertFails(S(ID.ownerB(), "subcontratos/nuevo-2", { organizationId: A, nombre: "x" }));
  });
  it("CONTROL: flujo addSubcontrato — getDoc inexistente y luego crear por owner/editor de A", async () => {
    await assertSucceeds(G(ID.adminA(), "subcontratos/sc-nuevo"));
    await assertSucceeds(S(ID.adminA(), "subcontratos/sc-nuevo", { organizationId: A, nombre: "Subcontrato nuevo" }));
  });
  it("colecciones con regla de rol: leer inexistente sigue como antes (rol permitido sí, sin rol no)", async () => {
    await assertSucceeds(G(ID.rrhhA(), "trabajadores/no-existe"));
    await assertFails(G(ID.bodegueroA(), "trabajadores/no-existe"));
  });
  it("A5: y sobre un período que YA existe, el setDoc con merge (reabrir) también es permitido y no deja cambiar de organización", async () => {
    const p = `rrhh_periodos_cerrados/${A}_2026-11`;
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), p), { organizationId: A, periodo: "2026-11", cerrado: true });
    });
    await assertSucceeds(setDoc(doc(ID.rrhhA(), p), { organizationId: A, periodo: "2026-11", cerrado: false, actualizadoPor: "u-rrhh-a" }, { merge: true }));
    await assertFails(setDoc(doc(ID.rrhhA(), p), { organizationId: B, periodo: "2026-11", cerrado: true }, { merge: true }));
    await assertFails(setDoc(doc(ID.bodegueroA(), p), { organizationId: A, periodo: "2026-11", cerrado: true }, { merge: true }));
  });
  it("A5: rrhh_periodos_cerrados — setDoc con merge sobre un período aún inexistente (RRHH) es permitido", async () => {
    await assertSucceeds(
      setDoc(doc(ID.rrhhA(), `rrhh_periodos_cerrados/${A}_2026-12`), { organizationId: A, periodo: "2026-12", cerrado: true }, { merge: true }),
    );
  });
});

describe("CORRECCIÓN QA (dic-2026) — apus/{apuId}/detalles hereda la pertenencia del APU padre", () => {
  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seed();
    await testEnv.withSecurityRulesDisabled(async (c) => {
      const f = c.firestore();
      await setDoc(doc(f, "apus/a1/detalles/d1"), { recurso: "cemento", cantidad: 2 });
      await setDoc(doc(f, "apus/b1/detalles/d1"), { recurso: "fierro", cantidad: 3 });
      await setDoc(doc(f, "apus/be1/detalles/d1"), { recurso: "arena", cantidad: 1 });
    });
  });
  const detallesDe = (db: ReturnType<typeof ID.ownerA>, apu: string) => getDocs(collection(db, `apus/${apu}/detalles`));

  it("miembro (owner, editor ADMIN y lector) de A lee y lista los detalles de un APU de A", async () => {
    for (const quien of [ID.ownerA, ID.adminA, ID.viewerA]) {
      await assertSucceeds(G(quien(), "apus/a1/detalles/d1"));
      await assertSucceeds(detallesDe(quien(), "a1"));
    }
  });
  it("owner/editor de A crea, edita y borra detalles de un APU de A", async () => {
    await assertSucceeds(S(ID.adminA(), "apus/a1/detalles/d2", { recurso: "ripio", cantidad: 5 }));
    await assertSucceeds(U(ID.adminA(), "apus/a1/detalles/d2", { cantidad: 6 }));
    await assertSucceeds(D(ID.adminA(), "apus/a1/detalles/d2"));
  });
  it("lote como el de APURepository.update: edita el APU y escribe varios detalles a la vez", async () => {
    const db = ID.adminA();
    const batch = writeBatch(db);
    batch.update(doc(db, "apus/a1"), { nombre: "editado" });
    for (let i = 0; i < 25; i++) batch.set(doc(db, `apus/a1/detalles/lote-${i}`), { recurso: `r${i}`, cantidad: i });
    await assertSucceeds(batch.commit());
  });
  it("lote que CREA el APU y sus detalles a la vez es válido para A", async () => {
    const db = ID.adminA();
    const batch = writeBatch(db);
    batch.set(doc(db, "apus/nuevo-lote"), { organizationId: A, nombre: "nuevo" });
    batch.set(doc(db, "apus/nuevo-lote/detalles/d1"), { recurso: "x", cantidad: 1 });
    await assertSucceeds(batch.commit());
  });
  it("lector de A NO escribe, edita ni borra detalles", async () => {
    await assertFails(S(ID.viewerA(), "apus/a1/detalles/d2", { recurso: "ripio" }));
    await assertFails(U(ID.viewerA(), "apus/a1/detalles/d1", { cantidad: 99 }));
    await assertFails(D(ID.viewerA(), "apus/a1/detalles/d1"));
  });
  it("otra organización (B) NO lee, lista ni escribe detalles de un APU de A", async () => {
    await assertFails(G(ID.ownerB(), "apus/a1/detalles/d1"));
    await assertFails(detallesDe(ID.ownerB(), "a1"));
    await assertFails(S(ID.ownerB(), "apus/a1/detalles/d2", { recurso: "x" }));
    await assertFails(U(ID.ownerB(), "apus/a1/detalles/d1", { cantidad: 0 }));
    await assertFails(D(ID.ownerB(), "apus/a1/detalles/d1"));
  });
  it("A tampoco toca detalles de un APU de B (organizationId ni empresaId)", async () => {
    await assertFails(G(ID.ownerA(), "apus/b1/detalles/d1"));
    await assertFails(detallesDe(ID.ownerA(), "be1"));
    await assertFails(S(ID.ownerA(), "apus/b1/detalles/d2", { recurso: "x" }));
    await assertFails(D(ID.ownerA(), "apus/be1/detalles/d1"));
  });
  it("detalles de un APU que no existe: nadie escribe (sin padre no hay organización)", async () => {
    await assertFails(S(ID.ownerA(), "apus/fantasma/detalles/d1", { recurso: "x" }));
    await assertFails(G(ID.ownerA(), "apus/fantasma/detalles/d1"));
  });
  it("sin sesión y portal del trabajador quedan fuera", async () => {
    await assertFails(G(ID.noAuth(), "apus/a1/detalles/d1"));
    await assertFails(G(ID.portal(), "apus/a1/detalles/d1"));
    await assertFails(S(ID.noAuth(), "apus/a1/detalles/d2", { recurso: "x" }));
    await assertFails(S(ID.portalHibrido(), "apus/a1/detalles/d2", { recurso: "x" }));
  });
});

describe("ROL PARA ESCRIBIR — APU y órdenes de compra (dic-2026)", () => {
  reseed();
  const conRol = (rol?: string) =>
    testEnv.authenticatedContext(`u-${rol ?? "sinrol"}`, base(A, "editor", rol)).firestore();
  const casos: [string, string, string[], (string | undefined)[]][] = [
    ["apus", "a1", ["ADMIN", "GERENTE_PROYECTO", "JEFE_TERRENO", "PRESUPUESTADOR"], ["BODEGUERO", "RRHH", "CONTADOR", "ITO", undefined]],
    ["ordenes_compra", "a1", ["ADMIN", "GERENTE_PROYECTO", "BODEGUERO"], ["JEFE_TERRENO", "PRESUPUESTADOR", "RRHH", "CONTADOR", undefined]],
  ];
  for (const [col, id, pueden, noPueden] of casos) {
    it.each(pueden)(`${col}: %s crea, edita y borra`, async (rol) => {
      const db = conRol(rol);
      // 30-dic-2026: una OC nace en BORRADOR (o pendiente) y a nombre de quien la crea.
      const extra = col === "ordenes_compra" ? { estado: "BORRADOR", creadoPor: `u-${rol}` } : {};
      await assertSucceeds(S(db, `${col}/nuevo`, { organizationId: A, nombre: "x", ...extra }));
      await assertSucceeds(U(db, `${col}/nuevo`, { nombre: "y" }));
      await assertSucceeds(D(db, `${col}/nuevo`));
    });
    it.each(noPueden)(`${col}: %s lee, pero no crea, edita ni borra`, async (rol) => {
      const db = conRol(rol);
      await assertSucceeds(G(db, `${col}/${id}`));
      await assertFails(S(db, `${col}/atk`, { organizationId: A }));
      await assertFails(U(db, `${col}/${id}`, { nombre: "robado" }));
      await assertFails(D(db, `${col}/${id}`));
    });
  }
  it("los detalles del APU exigen el mismo rol que el APU", async () => {
    await assertSucceeds(S(conRol("PRESUPUESTADOR"), "apus/a1/detalles/r1", { cantidad: 1 }));
    await assertFails(S(conRol("BODEGUERO"), "apus/a1/detalles/r2", { cantidad: 1 }));
    await assertFails(D(conRol("BODEGUERO"), "apus/a1/detalles/r1"));
  });
  it("las demás colecciones no cambian: el jefe de terreno sigue pidiendo materiales", async () => {
    await assertSucceeds(S(conRol("JEFE_TERRENO"), "solicitudes_materiales/s-nueva", { organizationId: A }));
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// 30-dic-2026 — ciclo de vida de la OC, avance facturado de las partidas y
// perfil de la empresa. Cada prueba siembra su propio documento (reglas
// desactivadas) para no depender del orden de ejecución.
describe("OC — ciclo de vida (estado, montos, aprobación y borrado)", () => {
  reseed();
  const SOLO = "org-solo";
  const sembrar = (p: string, d: object) =>
    testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), p), d); });
  const oc = (extra: object = {}) => ({
    organizationId: A,
    numero: "OC-2026-0001",
    estado: "PENDIENTE_APROBACION",
    creadoPor: "u-bod-a",
    aprobadoPor: null,
    items: [{ id: "1", descripcion: "Cemento", unidad: "saco", cantidad: 10, precioUnitario: 5000, descuento: 0, total: 50000 }],
    subtotal: 50000,
    iva: 9500,
    total: 59500,
    moneda: "CLP",
    proyectoId: PA,
    proveedorId: "prov-1",
    ...extra,
  });
  // Empresa con un solo owner/editor (más un lector): la autoaprobación es su única salida.
  const soloOwner = () => testEnv.authenticatedContext("u-solo", base(SOLO, "owner", "SUPER_ADMIN")).firestore();
  beforeAll(async () => {
    await sembrar(`organizaciones/${SOLO}`, { nombre: "Solo SpA", members: { "u-solo": "owner", "u-lec-solo": "lector" } });
  });

  // ── Alta ──
  it("CONTROL: bodeguero crea OC en BORRADOR y en PENDIENTE_APROBACION a su nombre", async () => {
    await assertSucceeds(S(ID.bodegueroA(), "ordenes_compra/n-borrador", oc({ estado: "BORRADOR" })));
    await assertSucceeds(S(ID.bodegueroA(), "ordenes_compra/n-pend", oc()));
  });
  it("crear una OC ya APROBADA (o en otro estado avanzado)", async () => {
    for (const estado of ["APROBADA", "ENVIADA", "RECEPCIONADA", "ANULADA"]) {
      await assertFails(S(ID.bodegueroA(), `ordenes_compra/atk-${estado}`, oc({ estado })));
    }
    const { estado: _sinEstado, ...ocSinEstado } = oc();
    void _sinEstado;
    await assertFails(S(ID.bodegueroA(), "ordenes_compra/atk-sin-estado", ocSinEstado));
  });
  it("crear con aprobador, a nombre de otro, con compromiso aplicado o marcada autoaprobada", async () => {
    await assertFails(S(ID.bodegueroA(), "ordenes_compra/atk1", oc({ aprobadoPor: "u-bod-a" })));
    await assertFails(S(ID.bodegueroA(), "ordenes_compra/atk2", oc({ creadoPor: "u-admin-a" })));
    await assertFails(S(ID.bodegueroA(), "ordenes_compra/atk3", oc({ compromisoAplicado: true })));
    await assertFails(S(ID.bodegueroA(), "ordenes_compra/atk4", oc({ autoaprobada: true })));
  });

  // ── Aprobación ──
  it("CONTROL: flujo real — cascada marca el compromiso y otro responsable aprueba", async () => {
    await sembrar("ordenes_compra/ok-aprob", oc());
    // procesarAprobacionCascade escribe la marca ANTES de cambiar el estado.
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-aprob", { compromisoAplicado: true, montoComprometido: 50000 }));
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-aprob", { estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    // Luego se envía y se anula revirtiendo el compromiso (reversarCompromiso + transicionarEstadoOC).
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-aprob", { estado: "ENVIADA" }));
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-aprob", { compromisoReversado: true }));
    await assertSucceeds(U(ID.ownerA(), "ordenes_compra/ok-aprob", { estado: "ANULADA", compromisoAplicado: false, montoComprometido: 0 }));
  });
  it("CONTROL: devolver a borrador y volver a enviar a aprobación", async () => {
    await sembrar("ordenes_compra/ok-ida-vuelta", oc());
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-ida-vuelta", { estado: "BORRADOR" }));
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-ida-vuelta", { total: 70000, subtotal: 58824, iva: 11176 }));
    await assertSucceeds(U(ID.adminA(), "ordenes_compra/ok-ida-vuelta", { estado: "PENDIENTE_APROBACION" }));
  });
  it("aprobar poniendo a otra persona como aprobador (o sin aprobador)", async () => {
    await sembrar("ordenes_compra/atk-aprob", oc());
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-aprob", { estado: "APROBADA", aprobadoPor: "u-owner-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-aprob", { estado: "APROBADA" }));
  });
  it("segregación: el creador aprueba su propia OC habiendo otro owner/editor (aunque se marque autoaprobada)", async () => {
    await sembrar("ordenes_compra/atk-propia", oc({ creadoPor: "u-admin-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-propia", { estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-propia", { estado: "APROBADA", aprobadoPor: "u-admin-a", autoaprobada: true }));
  });
  it("CONTROL: empresa de una sola persona — se autoaprueba y queda marcada autoaprobada", async () => {
    await sembrar("ordenes_compra/solo-1", oc({ organizationId: SOLO, creadoPor: "u-solo" }));
    await assertSucceeds(U(soloOwner(), "ordenes_compra/solo-1", { estado: "APROBADA", aprobadoPor: "u-solo", autoaprobada: true }));
  });
  it("empresa de una sola persona: autoaprobarse sin dejar la marca autoaprobada", async () => {
    await sembrar("ordenes_compra/solo-2", oc({ organizationId: SOLO, creadoPor: "u-solo" }));
    await assertFails(U(soloOwner(), "ordenes_compra/solo-2", { estado: "APROBADA", aprobadoPor: "u-solo" }));
  });
  it("cambiar aprobadoPor o autoaprobada sin estar aprobando", async () => {
    await sembrar("ordenes_compra/atk-aprobador", oc({ estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    await assertFails(U(ID.ownerA(), "ordenes_compra/atk-aprobador", { aprobadoPor: "u-owner-a" }));
    await assertFails(U(ID.ownerA(), "ordenes_compra/atk-aprobador", { autoaprobada: true }));
  });
  it("cambiar creadoPor o el número (para saltarse la segregación o rehacer la serie)", async () => {
    await sembrar("ordenes_compra/atk-creador", oc({ creadoPor: "u-admin-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-creador", { creadoPor: "u-bod-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/atk-creador", { numero: "OC-2026-9999" }));
  });

  // ── Montos fijos fuera de BORRADOR ──
  it.each(["PENDIENTE_APROBACION", "APROBADA", "ENVIADA"])("cambiar ítems, total, moneda o proyecto de una OC %s", async (estado) => {
    const id = `atk-montos-${estado}`;
    await sembrar(`ordenes_compra/${id}`, oc({ estado, aprobadoPor: estado === "PENDIENTE_APROBACION" ? null : "u-admin-a" }));
    await assertFails(U(ID.adminA(), `ordenes_compra/${id}`, { total: 1 }));
    await assertFails(U(ID.adminA(), `ordenes_compra/${id}`, { subtotal: 1, iva: 0 }));
    await assertFails(U(ID.adminA(), `ordenes_compra/${id}`, {
      items: [{ id: "1", descripcion: "Cemento", unidad: "saco", cantidad: 1000, precioUnitario: 5000, descuento: 0, total: 5000000 }],
    }));
    await assertFails(U(ID.adminA(), `ordenes_compra/${id}`, { moneda: "UF" }));
    await assertFails(U(ID.adminA(), `ordenes_compra/${id}`, { proyectoId: "otro" }));
  });
  it("marcar recibido a mano desde el cliente (cantidadRecibidaAcumulada dentro de los ítems)", async () => {
    await sembrar("ordenes_compra/atk-recibido", oc({ estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    await assertFails(U(ID.bodegueroA(), "ordenes_compra/atk-recibido", {
      items: [{ id: "1", descripcion: "Cemento", unidad: "saco", cantidad: 10, precioUnitario: 5000, descuento: 0, total: 50000, cantidadRecibidaAcumulada: 10 }],
    }));
  });

  // ── Transiciones ──
  it("saltarse estados: BORRADOR→APROBADA, APROBADA→RECEPCIONADA, RECEPCIONADA_PARCIAL→ANULADA, ANULADA→BORRADOR", async () => {
    await sembrar("ordenes_compra/t1", oc({ estado: "BORRADOR", creadoPor: "u-bod-a" }));
    await assertFails(U(ID.adminA(), "ordenes_compra/t1", { estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    await sembrar("ordenes_compra/t2", oc({ estado: "APROBADA", aprobadoPor: "u-admin-a" }));
    // La recepción la escribe solo procesarRecepcionOCAction (Admin SDK).
    await assertFails(U(ID.bodegueroA(), "ordenes_compra/t2", { estado: "RECEPCIONADA" }));
    await assertFails(U(ID.bodegueroA(), "ordenes_compra/t2", { estado: "RECEPCIONADA_PARCIAL" }));
    await sembrar("ordenes_compra/t3", oc({ estado: "RECEPCIONADA_PARCIAL", aprobadoPor: "u-admin-a" }));
    await assertFails(U(ID.ownerA(), "ordenes_compra/t3", { estado: "ANULADA" }));
    await sembrar("ordenes_compra/t4", oc({ estado: "ANULADA" }));
    await assertFails(U(ID.ownerA(), "ordenes_compra/t4", { estado: "BORRADOR" }));
    await assertFails(U(ID.ownerA(), "ordenes_compra/t4", { estado: "PENDIENTE_APROBACION" }));
  });

  // ── Borrado ──
  it("CONTROL: borrar una OC en BORRADOR sin compromiso", async () => {
    await sembrar("ordenes_compra/del-ok", oc({ estado: "BORRADOR" }));
    await assertSucceeds(D(ID.adminA(), "ordenes_compra/del-ok"));
  });
  it.each(["PENDIENTE_APROBACION", "APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL", "RECEPCIONADA", "ANULADA"])(
    "borrar una OC %s", async (estado) => {
      await sembrar(`ordenes_compra/del-${estado}`, oc({ estado, aprobadoPor: "u-admin-a" }));
      await assertFails(D(ID.ownerA(), `ordenes_compra/del-${estado}`));
    });
  it("borrar una OC en BORRADOR que ya comprometió presupuesto", async () => {
    await sembrar("ordenes_compra/del-comp", oc({ estado: "BORRADOR", compromisoAplicado: true }));
    await assertFails(D(ID.ownerA(), "ordenes_compra/del-comp"));
  });
});

describe("presupuesto_partidas — avance ejecutado y facturado solo los escribe el servidor", () => {
  reseed();
  const P = `proyectos/${PA}/presupuesto_partidas`;
  const sembrar = (p: string, d: object) =>
    testEnv.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), p), d); });
  const partida = (extra: object = {}) => ({
    id: "x", codigo: "1.1", descripcion: "Hormigón", unidad: "m3", cantidad: 100, precioUnitario: 1000,
    subtotal: 100000, itemId: "", avancePct: 60, cantidadEjecutada: 60, cantidadFacturada: 40,
    costoComprometido: 0, ...extra,
  });

  it("bajar cantidadFacturada para volver a cobrar avance ya cobrado", async () => {
    await sembrar(`${P}/f1`, partida());
    for (const who of [ID.ownerA, ID.adminA, ID.jefeA]) {
      await assertFails(U(who(), `${P}/f1`, { cantidadFacturada: 0 }));
      await assertFails(U(who(), `${P}/f1`, { cantidadFacturada: deleteField() }));
      await assertFails(setDoc(doc(who(), `${P}/f1`), { cantidadFacturada: 0 }, { merge: true }));
    }
  });
  it("subir cantidadEjecutada para cobrar obra no hecha (o borrarla)", async () => {
    await sembrar(`${P}/f2`, partida());
    await assertFails(U(ID.ownerA(), `${P}/f2`, { cantidadEjecutada: 100 }));
    await assertFails(U(ID.adminA(), `${P}/f2`, { cantidadEjecutada: deleteField() }));
  });
  it("crear una partida que ya trae avance ejecutado o facturado", async () => {
    await assertFails(S(ID.adminA(), `${P}/n1`, partida({ cantidadFacturada: 0 })));
    await assertFails(S(ID.adminA(), `${P}/n2`, partida({ cantidadEjecutada: 0, cantidadFacturada: 5 })));
    await assertFails(setDoc(doc(ID.adminA(), `${P}/n3`), { codigo: "9.9", cantidadEjecutada: 50 }, { merge: true }));
  });
  it("CONTROL: editar cantidad, precio, subtotal, avance y costos sigue permitido", async () => {
    await sembrar(`${P}/ok1`, partida());
    await assertSucceeds(U(ID.adminA(), `${P}/ok1`, { cantidad: 120, precioUnitario: 1100, subtotal: 132000, avancePct: 50 }));
    // procesarAprobacionCascade y activosService escriben costos desde el navegador.
    await assertSucceeds(U(ID.adminA(), `${P}/ok1`, { costoComprometido: 50000, costoIncurridoEquipos: 1000, costoIncurridoTotal: 1000 }));
  });
  it("CONTROL: reenviar la partida completa con los MISMOS valores de avance (savePartida con merge)", async () => {
    await sembrar(`${P}/ok2`, partida());
    await assertSucceeds(setDoc(doc(ID.adminA(), `${P}/ok2`), partida({ precioUnitario: 1200, subtotal: 120000 }), { merge: true }));
  });
  it("CONTROL: crear partidas sin avance o con avance en 0 (importador, APU, cubicación)", async () => {
    await assertSucceeds(S(ID.adminA(), `${P}/ok3`, { codigo: "2.1", cantidad: 1, precioUnitario: 0, subtotal: 0, avancePct: 0 }));
    await assertSucceeds(S(ID.adminA(), `${P}/ok4`, partida({ cantidadEjecutada: 0, cantidadFacturada: 0, avancePct: 0 })));
  });
  it("CONTROL: borrar una partida (presupuesto maestro y retiros del importador)", async () => {
    await sembrar(`${P}/ok5`, partida());
    await assertSucceeds(D(ID.adminA(), `${P}/ok5`));
  });
  it("lector y otra organización siguen sin escribir", async () => {
    await sembrar(`${P}/f3`, partida());
    await assertFails(U(ID.clienteA(), `${P}/f3`, { cantidad: 1 }));
    await assertFails(U(ID.ownerB(), `${P}/f3`, { cantidad: 1 }));
  });
});

describe("organizaciones/{org} — el perfil de la empresa solo lo edita administración", () => {
  reseed();
  const CAMPOS: Record<string, unknown> = {
    razonSocial: "Empresa Falsa SpA",
    representanteLegal: "Persona Inventada",
    rutRepresentanteLegal: "11.111.111-1",
    giro: "Otro giro",
    logoDocumento: "https://example.invalid/logo.png",
    consentimientoTerminos: { version: "falsa", aceptadoEn: "2026-12-30" },
  };
  const noAdmin: [string, () => any][] = [
    ["JEFE_TERRENO", ID.jefeA],
    ["BODEGUERO", ID.bodegueroA],
    ["RRHH", ID.rrhhA],
    ["CONTADOR", ID.contadorA],
    ["editor sin rolAplicacion", ID.sinRolAppA],
  ];
  for (const [nombre, who] of noAdmin) {
    it.each(Object.keys(CAMPOS))(`${nombre} (editor) cambia %s`, async (campo) => {
      await assertFails(U(who(), `organizaciones/${A}`, { [campo]: CAMPOS[campo] }));
    });
  }
  it("CONTROL: owner y ADMIN guardan el perfil (Empresa → Perfil)", async () => {
    await assertSucceeds(U(ID.ownerA(), `organizaciones/${A}`, { razonSocial: "Alfa SpA", giro: "Construcción" }));
    await assertSucceeds(setDoc(doc(ID.adminA(), `organizaciones/${A}`), { representanteLegal: "Rep Alfa", logoDocumento: "logo-1" }, { merge: true }));
  });
  it("CONTROL: el owner de tenencia edita aunque su rolAplicacion no sea de administración", async () => {
    const ownerJefe = testEnv.authenticatedContext("u-owner-a", base(A, "owner", "JEFE_TERRENO")).firestore();
    await assertSucceeds(U(ownerJefe, `organizaciones/${A}`, { telefono: "+56 2 2222 2222" }));
  });
});

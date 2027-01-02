/**
 * Permisos por rol de aplicación dentro de una misma empresa (auditoría
 * dic-2026, H1–H10). Se corre con `npm run test:rules`. Cada bloque prueba lo
 * que queda DENEGADO y que quien hoy trabaja con esos datos sigue pudiendo.
 */
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;
const A = "org-alfa";
const PA = "proy-roles";

const como = (uid: string, rolAplicacion: string, role = "editor") =>
  testEnv.authenticatedContext(uid, { organizationId: A, role, rolAplicacion, plan: "pro" }).firestore();
const owner = () => como("u-owner", "SUPER_ADMIN", "owner");
const admin = () => como("u-admin", "ADMIN");
const gerente = () => como("u-gp", "GERENTE_PROYECTO");
const jefe = () => como("u-jefe", "JEFE_TERRENO");
const jefe2 = () => como("u-jefe2", "JEFE_TERRENO");
const presup = () => como("u-pre", "PRESUPUESTADOR");
const rrhh = () => como("u-rrhh", "RRHH");
const contador = () => como("u-cont", "CONTADOR");
const bodeguero = () => como("u-bod", "BODEGUERO");
const ito = () => como("u-ito", "ITO", "lector");
const cliente = () => como("u-cli", "CLIENTE", "lector");
const anonimo = () =>
  testEnv
    .authenticatedContext("u-anon", {
      organizationId: "org_u-anon",
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
      firebase: { sign_in_provider: "anonymous" },
    })
    .firestore();

type Db = ReturnType<typeof owner>;
const p = (db: Db, ruta: string) => doc(db, `proyectos/${PA}/${ruta}`);

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: { rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8") },
  });
});
afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const S = (ruta: string, d: object) => setDoc(doc(db, ruta), d);
    await Promise.all([
      S(`organizaciones/${A}`, { nombre: "Alfa", razonSocial: "Alfa SpA", members: { "u-owner": "owner" } }),
      S(`organizaciones/${A}/proveedores/pr1`, { razonSocial: "Áridos", organizationId: A }),
      S(`proyectos/${PA}`, { organizationId: A, nombre: "Obra", presupuestoVenta: 100, estado: "ACTIVO" }),
      S(`proyectos/${PA}/ast/borrador`, { estado: "borrador" }),
      S(`proyectos/${PA}/ast/cerrado`, { estado: "cerrado" }),
      S(`proyectos/${PA}/charlas_seguridad/c1`, { tema: "Altura" }),
      S(`proyectos/${PA}/checklists_seguridad/2026-12-30`, { completo: true }),
      S(`proyectos/${PA}/sso_accidentes/a1`, { fecha: "2026-01-01" }),
      S(`proyectos/${PA}/certificados_obra/cert1`, { tipo: "TE1", creadoPor: "u-jefe" }),
      S(`proyectos/${PA}/cde_documentos/d1`, { nombre: "plano.pdf", estado: "Pendiente", storagePath: "x" }),
      S(`proyectos/${PA}/edps/e1`, { numero: 1 }),
      S(`proyectos/${PA}/herramientas/sso`, { data: { accidentes: [{ id: "x1" }], horasHombre: 1 }, version: 1 }),
      S(`proyectos/${PA}/herramientas/sso/historial/v1`, { version: 1 }),
      S(`proyectos/${PA}/presupuesto_partidas/p1`, { precioUnitario: 10, costoComprometido: 0 }),
      S(`proyectos/${PA}/gastos/g1`, { montoTotal: 100, estadoPago: "pendiente" }),
      S(`proyectos/${PA}/aprobaciones_pago/ap1`, { estadoActual: "vb_prevencion", montoTotal: 100 }),
      S(`proyectos/${PA}/aprobaciones_pago/ap2`, { estadoActual: "vb_finanzas", montoTotal: 100 }),
      S(`proyectos/${PA}/subcontratos/legado`, { tieneF30_1AlDia: false }),
      S(`proyectos/${PA}/estados_de_pago/1`, { numero: 1 }),
      S(`proyectos/${PA}/asistencia/2026-12`, { dias: {} }),
      S(`proyectos/${PA}/cronograma/t1`, { nombre: "Excavar" }),
      S(`subcontratos/${PA}__1-9`, { organizationId: A, projectId: PA, tieneF30_1AlDia: false }),
      S(`rrhh_seguridad/s1`, { organizationId: A, trabajadorId: "t1" }),
    ]);
  });
});

describe("H1 — registros de seguridad y documentos de la obra", () => {
  it("un AST cerrado no se reescribe; el borrador sí, y ninguno se borra", async () => {
    await assertSucceeds(updateDoc(p(jefe(), "ast/borrador"), { estado: "cerrado" }));
    await assertFails(updateDoc(p(owner(), "ast/cerrado"), { estado: "borrador" }));
    await assertSucceeds(setDoc(p(presup(), "ast/nuevo"), { estado: "borrador" }));
    await assertFails(deleteDoc(p(owner(), "ast/borrador")));
  });

  it("charlas y checklist: se corrigen, no se borran; RR.HH. y bodega no escriben", async () => {
    await assertSucceeds(updateDoc(p(jefe(), "charlas_seguridad/c1"), { tema: "EPP" }));
    await assertSucceeds(setDoc(p(jefe(), "checklists_seguridad/2026-12-30"), { completo: false }, { merge: true }));
    await assertSucceeds(setDoc(p(jefe(), "checklists_seguridad/2026-12-31"), { completo: false }, { merge: true }));
    await assertFails(deleteDoc(p(owner(), "charlas_seguridad/c1")));
    await assertFails(deleteDoc(p(owner(), "checklists_seguridad/2026-12-30")));
    await assertFails(updateDoc(p(bodeguero(), "charlas_seguridad/c1"), { tema: "x" }));
    await assertFails(setDoc(p(rrhh(), "ast/x"), { estado: "borrador" }));
  });

  it("accidentes antiguos y EDP antiguos: nadie los toca desde el navegador", async () => {
    await assertSucceeds(getDoc(p(owner(), "sso_accidentes/a1")));
    await assertFails(updateDoc(p(owner(), "sso_accidentes/a1"), { fecha: "2020-01-01" }));
    await assertFails(deleteDoc(p(owner(), "sso_accidentes/a1")));
    await assertFails(setDoc(p(owner(), "sso_accidentes/a2"), { fecha: "x" }));
    await assertSucceeds(getDoc(p(gerente(), "edps/e1")));
    await assertFails(updateDoc(p(owner(), "edps/e1"), { numero: 2 }));
    await assertFails(deleteDoc(p(owner(), "edps/e1")));
  });

  it("certificados: borra gerencia o quien lo ingresó; el autor no se cambia", async () => {
    await assertFails(deleteDoc(p(jefe2(), "certificados_obra/cert1")));
    await assertFails(updateDoc(p(jefe2(), "certificados_obra/cert1"), { creadoPor: "u-jefe2" }));
    await assertSucceeds(updateDoc(p(jefe2(), "certificados_obra/cert1"), { tipo: "TC6" }));
    await assertSucceeds(setDoc(p(presup(), "certificados_obra/c2"), { tipo: "TE1", creadoPor: "u-pre" }));
    await assertFails(setDoc(p(presup(), "certificados_obra/c3"), { tipo: "TE1", creadoPor: "u-jefe" }));
    await assertSucceeds(deleteDoc(p(jefe(), "certificados_obra/cert1")));
    await assertSucceeds(deleteDoc(p(admin(), "certificados_obra/c2")));
  });

  it("CDE: la obra sube y cambia el estado; la ruta no se cambia y borra solo gerencia", async () => {
    await assertSucceeds(setDoc(p(jefe(), "cde_documentos/d2"), { nombre: "a.pdf", estado: "Pendiente" }));
    await assertSucceeds(setDoc(p(jefe(), "cde_documentos/d1"), { estado: "Aprobado" }, { merge: true }));
    await assertFails(updateDoc(p(jefe(), "cde_documentos/d1"), { storagePath: "otra" }));
    await assertFails(deleteDoc(p(jefe(), "cde_documentos/d1")));
    await assertSucceeds(deleteDoc(p(gerente(), "cde_documentos/d1")));
  });

  it("herramientas/sso: se guarda el estado pero no se borran ni inventan accidentes antiguos", async () => {
    const igual = { data: { accidentes: [{ id: "x1" }], horasHombre: 2 }, version: 2 };
    await assertSucceeds(setDoc(p(jefe(), "herramientas/sso"), igual));
    await assertFails(setDoc(p(owner(), "herramientas/sso"), { data: { horasHombre: 2 }, version: 3 }));
    await assertFails(setDoc(p(owner(), "herramientas/sso"), { data: { accidentes: [] }, version: 3 }));
    await assertFails(deleteDoc(p(owner(), "herramientas/sso")));
    await assertSucceeds(setDoc(p(jefe(), "herramientas/sso/historial/v2"), { version: 2 }));
    await assertFails(updateDoc(p(owner(), "herramientas/sso/historial/v1"), { version: 9 }));
    await assertFails(deleteDoc(p(owner(), "herramientas/sso/historial/v1")));
    await assertSucceeds(setDoc(p(jefe(), "herramientas/gas"), { data: { a: 1 }, version: 1 }));
    await assertFails(setDoc(p(bodeguero(), "herramientas/gas"), { data: { a: 2 }, version: 2 }));
  });

  it("herramientas/sso de una obra sin estado previo se puede crear sin accidentes", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await deleteDoc(doc(c.firestore(), `proyectos/${PA}/herramientas/sso`));
    });
    await assertFails(setDoc(p(jefe(), "herramientas/sso"), { data: { accidentes: [{ id: "falso" }] } }));
    await assertSucceeds(setDoc(p(jefe(), "herramientas/sso"), { data: { iperItems: [] }, version: 1 }));
  });
});

describe("H2/H3 — cifras de la obra", () => {
  it("partidas: la obra administra; bodega, RR.HH. y contabilidad solo suman costos", async () => {
    await assertSucceeds(updateDoc(p(jefe(), "presupuesto_partidas/p1"), { precioUnitario: 11 }));
    await assertSucceeds(setDoc(p(presup(), "presupuesto_partidas/p2"), { precioUnitario: 1 }));
    await assertSucceeds(updateDoc(p(bodeguero(), "presupuesto_partidas/p1"), { costoComprometido: 5 }));
    await assertSucceeds(
      updateDoc(p(rrhh(), "presupuesto_partidas/p1"), { costoIncurridoManoObra: 5, costoIncurridoTotal: 5 }),
    );
    await assertSucceeds(updateDoc(p(contador(), "presupuesto_partidas/p1"), { costoIncurridoTotal: 6 }));
    await assertFails(updateDoc(p(bodeguero(), "presupuesto_partidas/p1"), { precioUnitario: 999 }));
    await assertFails(updateDoc(p(rrhh(), "presupuesto_partidas/p1"), { precioUnitario: 999 }));
    await assertFails(setDoc(p(bodeguero(), "presupuesto_partidas/p3"), { precioUnitario: 1 }));
    await assertFails(deleteDoc(p(contador(), "presupuesto_partidas/p1")));
  });

  it("gastos: la obra ingresa pendientes; pagar, corregir o borrar es de finanzas", async () => {
    await assertSucceeds(setDoc(p(jefe(), "gastos/g2"), { montoTotal: 1, estadoPago: "pendiente" }));
    await assertFails(setDoc(p(jefe(), "gastos/g3"), { montoTotal: 1, estadoPago: "pagado" }));
    await assertFails(setDoc(p(rrhh(), "gastos/g4"), { montoTotal: 1, estadoPago: "pendiente" }));
    await assertFails(updateDoc(p(jefe(), "gastos/g1"), { montoTotal: 1 }));
    await assertFails(deleteDoc(p(bodeguero(), "gastos/g1")));
    await assertSucceeds(deleteDoc(p(admin(), "gastos/g2")));
    await assertSucceeds(updateDoc(p(contador(), "gastos/g1"), { estadoPago: "pagado" }));
    // ene-2027: un gasto pagado es respaldo del costo; ya no se borra.
    await assertFails(deleteDoc(p(admin(), "gastos/g1")));
  });

  it("aprobaciones de pago: nacen «recibido», finanzas aprueba y los montos no cambian", async () => {
    await assertSucceeds(setDoc(p(jefe(), "aprobaciones_pago/n1"), { estadoActual: "recibido", montoTotal: 1 }));
    await assertFails(setDoc(p(jefe(), "aprobaciones_pago/n2"), { estadoActual: "vb_finanzas", montoTotal: 1 }));
    await assertSucceeds(updateDoc(p(jefe(), "aprobaciones_pago/n1"), { estadoActual: "vb_terreno", firmaTerreno: { uid: "u-jefe", fecha: "2026-12-31" } }));
    await assertFails(updateDoc(p(jefe(), "aprobaciones_pago/ap1"), { estadoActual: "vb_finanzas" }));
    await assertFails(updateDoc(p(jefe(), "aprobaciones_pago/ap2"), { estadoActual: "recibido" }));
    await assertFails(updateDoc(p(owner(), "aprobaciones_pago/ap1"), { montoTotal: 999999 }));
    await assertSucceeds(
      updateDoc(p(contador(), "aprobaciones_pago/ap1"), { estadoActual: "vb_finanzas", firmaFinanzas: { uid: "u-cont", fecha: "2026-12-31" } }),
    );
    await assertSucceeds(updateDoc(p(gerente(), "aprobaciones_pago/ap2"), { estadoActual: "pagado" }));
    await assertFails(deleteDoc(p(jefe(), "aprobaciones_pago/ap1")));
    // ene-2027: lo visado o pagado es evidencia; solo se borra lo recibido o rechazado.
    await assertFails(deleteDoc(p(admin(), "aprobaciones_pago/ap2")));
    await assertSucceeds(setDoc(p(jefe(), "aprobaciones_pago/n3"), { estadoActual: "recibido", montoTotal: 1 }));
    await assertSucceeds(deleteDoc(p(admin(), "aprobaciones_pago/n3")));
  });

  it("subcontratos: el F30-1 solo lo certifica administración o finanzas", async () => {
    const nuevo = (db: Db, id: string, f30: boolean) =>
      setDoc(doc(db, `subcontratos/${id}`), { organizationId: A, projectId: PA, tieneF30_1AlDia: f30 });
    await assertSucceeds(nuevo(jefe(), "s1", false));
    await assertSucceeds(nuevo(bodeguero(), "s2", false));
    await assertFails(nuevo(jefe(), "s3", true));
    await assertFails(nuevo(bodeguero(), "s4", true));
    await assertFails(nuevo(rrhh(), "s5", false));
    await assertSucceeds(nuevo(admin(), "s6", true));
    const ref = (db: Db) => doc(db, `subcontratos/${PA}__1-9`);
    await assertFails(updateDoc(ref(jefe()), { tieneF30_1AlDia: true }));
    await assertFails(updateDoc(ref(bodeguero()), { tieneF30_1AlDia: true }));
    await assertSucceeds(updateDoc(ref(contador()), { tieneF30_1AlDia: true }));
    await assertFails(deleteDoc(ref(gerente())));
    await assertSucceeds(deleteDoc(ref(admin())));
    // Ruta antigua: el servidor también la lee al aprobar pagos.
    await assertFails(updateDoc(p(owner(), "subcontratos/legado"), { tieneF30_1AlDia: true }));
    await assertFails(setDoc(p(owner(), "subcontratos/falso"), { tieneF30_1AlDia: true }));
  });
});

describe("H4 — obra y seguridad del personal", () => {
  const obra = (db: Db) => doc(db, `proyectos/${PA}`);
  it("precio y estado solo gerencia; el resto de la ficha sigue editable en terreno", async () => {
    await assertFails(updateDoc(obra(jefe()), { presupuestoVenta: 1 }));
    await assertFails(updateDoc(obra(rrhh()), { estado: "ARCHIVADO" }));
    await assertSucceeds(updateDoc(obra(gerente()), { presupuestoVenta: 200 }));
    await assertSucceeds(setDoc(obra(jefe()), { gas_v3: { a: 1 }, especialidades: ["Gas"] }, { merge: true }));
  });
  it("solo administradores borran una obra", async () => {
    await assertFails(deleteDoc(obra(gerente())));
    await assertFails(deleteDoc(obra(jefe())));
    await assertSucceeds(deleteDoc(obra(admin())));
  });
  it("rrhh_seguridad solo para RR.HH., administración y jefaturas de obra", async () => {
    await assertSucceeds(getDoc(doc(rrhh(), "rrhh_seguridad/s1")));
    await assertSucceeds(getDoc(doc(jefe(), "rrhh_seguridad/s1")));
    await assertFails(getDoc(doc(bodeguero(), "rrhh_seguridad/s1")));
    await assertFails(getDoc(doc(cliente(), "rrhh_seguridad/s1")));
    await assertFails(deleteDoc(doc(presup(), "rrhh_seguridad/s1")));
  });
});

describe("H5/H6 — empresa y proveedores", () => {
  it("nombre, razón social y mutual solo los cambian administradores", async () => {
    const org = (db: Db) => doc(db, `organizaciones/${A}`);
    await assertFails(updateDoc(org(presup()), { razonSocial: "Otra SpA" }));
    await assertFails(updateDoc(org(jefe()), { organismoLey16744: "IST" }));
    await assertFails(updateDoc(org(rrhh()), { nombre: "Otra" }));
    // Antes este caso afirmaba que un JEFE_TERRENO podía cambiar el logo. Desde
    // la etapa 2 (ene-2027) todo el perfil de la empresa es solo del dueño o de
    // un administrador (auditoría multiempresa, arreglo 2).
    await assertFails(updateDoc(org(jefe()), { logo: "x", razonSocial: "Alfa SpA" }));
    await assertSucceeds(updateDoc(org(admin()), { razonSocial: "Alfa Ltda", organismoLey16744: "ACHS" }));
  });
  it("mutual, caja, giro, representante legal y logo: solo dueño o administrador", async () => {
    const org = (db: Db) => doc(db, `organizaciones/${A}`);
    for (const quien of [jefe, presup, rrhh, contador, bodeguero, gerente]) {
      await assertFails(updateDoc(org(quien()), { tasaCotizacionAdicional: "0,34" }));
      await assertFails(updateDoc(org(quien()), { cajaCompensacion: "los-andes" }));
      await assertFails(updateDoc(org(quien()), { giro: "Otro giro" }));
      await assertFails(updateDoc(org(quien()), { representanteLegal: "Otra Persona" }));
      await assertFails(updateDoc(org(quien()), { logoDocumento: "data:image/png;base64,AAAA" }));
    }
    await assertSucceeds(updateDoc(org(admin()), { tasaCotizacionAdicional: "0,95", cajaCompensacion: "los-andes", giro: "Construcción" }));
    await assertSucceeds(updateDoc(org(owner()), { representanteLegal: "Dueña Alfa", logoDocumento: "data:image/png;base64,BBBB" }));
    // Un dueño con rol granular distinto sigue pudiendo (es el dueño de la empresa).
    const duenoGerente = () => como("u-owner", "GERENTE_PROYECTO", "owner");
    await assertSucceeds(updateDoc(org(duenoGerente()), { giro: "Obras civiles" }));
    // El lector sigue sin escribir.
    await assertFails(updateDoc(org(ito()), { giro: "x" }));
  });
  it("proveedores: abastecimiento escribe, finanzas lee, obra y clientes no", async () => {
    const prov = (db: Db) => doc(db, `organizaciones/${A}/proveedores/pr1`);
    await assertSucceeds(updateDoc(prov(bodeguero()), { razonSocial: "B" }));
    await assertSucceeds(getDoc(prov(contador())));
    await assertSucceeds(getDocs(collection(gerente(), `organizaciones/${A}/proveedores`)));
    await assertFails(updateDoc(prov(contador()), { razonSocial: "C" }));
    await assertFails(updateDoc(prov(jefe()), { cuentaBancaria: "123" }));
    await assertFails(getDoc(prov(jefe())));
    await assertFails(getDocs(collection(cliente(), `organizaciones/${A}/proveedores`)));
  });
});

describe("H7 — bitácoras a nombre propio", () => {
  it("audit_logs raíz y de obra exigen el uid de quien escribe", async () => {
    await assertSucceeds(setDoc(doc(jefe(), "audit_logs/l1"), { organizationId: A, userId: "u-jefe" }));
    await assertFails(setDoc(doc(jefe(), "audit_logs/l2"), { organizationId: A, userId: "u-admin" }));
    await assertFails(setDoc(doc(jefe(), "audit_logs/l3"), { organizationId: A }));
    await assertSucceeds(setDoc(p(jefe(), "audit_logs/l1"), { userId: "u-jefe" }));
    await assertFails(setDoc(p(jefe(), "audit_logs/l2"), { userId: "u-admin" }));
    await assertFails(updateDoc(p(owner(), "audit_logs/l1"), { userId: "u-owner" }));
  });
});

describe("H8 — un cliente no lee dinero ni personal", () => {
  const INTERNAS = [
    "presupuesto_partidas/p1", "gastos/g1", "aprobaciones_pago/ap1", "subcontratos/legado",
    "estados_de_pago/1", "edps/e1", "asistencia/2026-12", "herramientas/sso",
    "herramientas/sso/historial/v1", "sso_accidentes/a1", "ast/borrador",
    "charlas_seguridad/c1", "checklists_seguridad/2026-12-30",
  ];
  it.each(INTERNAS)("%s: cliente denegado, ITO y jefe de obra permitidos", async (ruta) => {
    await assertFails(getDoc(p(cliente(), ruta)));
    await assertSucceeds(getDoc(p(ito(), ruta)));
    await assertSucceeds(getDoc(p(jefe(), ruta)));
  });
  it("listas: cliente denegado en partidas y subcontratos; el cronograma sigue abierto", async () => {
    await assertFails(getDocs(collection(cliente(), `proyectos/${PA}/presupuesto_partidas`)));
    const subs = (db: Db) => query(collection(db, "subcontratos"), where("organizationId", "==", A));
    await assertFails(getDocs(subs(cliente())));
    await assertSucceeds(getDocs(subs(rrhh())));
    await assertSucceeds(getDoc(p(cliente(), "cronograma/t1")));
  });
});

describe("PIN de firma del portal", () => {
  it("ningún navegador lee ni escribe pin_firmas, ni siquiera el dueño o RR.HH.", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "pin_firmas/t1"), { organizationId: A, hash: "h", salt: "s" });
    });
    for (const db of [owner(), admin(), rrhh(), contador()]) {
      await assertFails(getDoc(doc(db, "pin_firmas/t1")));
      await assertFails(getDocs(query(collection(db, "pin_firmas"), where("organizationId", "==", A))));
      await assertFails(setDoc(doc(db, "pin_firmas/t2"), { organizationId: A, hash: "x", salt: "y" }));
      await assertFails(deleteDoc(doc(db, "pin_firmas/t1")));
    }
  });
});

describe("H10 — perfil propio", () => {
  it("no se cambia de empresa ni se borra; las preferencias siguen editables", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "usuarios/u-jefe"), { organizationId: A, tema: "claro" });
    });
    const yo = (db: Db) => doc(db, "usuarios/u-jefe");
    await assertFails(updateDoc(yo(jefe()), { organizationId: "org-beta" }));
    await assertFails(deleteDoc(yo(jefe())));
    await assertSucceeds(setDoc(yo(jefe()), { tema: "oscuro" }, { merge: true }));
    await assertFails(setDoc(doc(jefe2(), "usuarios/u-jefe2"), { organizationId: "org-beta" }));
    await assertSucceeds(setDoc(doc(jefe2(), "usuarios/u-jefe2"), { organizationId: A }));
  });
});

describe("Sesiones anónimas", () => {
  it("no crean empresas ni escriben datos, aunque el token traiga rol de dueño", async () => {
    await assertFails(
      setDoc(doc(anonimo(), "organizaciones/org_u-anon"), { members: { "u-anon": "owner" }, rut: "N/A" }),
    );
    await assertFails(setDoc(doc(anonimo(), "trabajadores/abcdefghijklmnopqrst"), { organizationId: "org_u-anon" }));
    await assertFails(setDoc(doc(anonimo(), "apus/x"), { organizationId: "org_u-anon" }));
    await assertFails(setDoc(doc(anonimo(), "organizaciones/org_u-anon/recursos/r"), { a: 1 }));
  });
});

describe("montos de gastos y aprobaciones de pago: tipo, rango y tamaño", () => {
  const gasto = {
    montoNeto: 1000, montoIva: 190, montoTotal: 1190, razonSocial: "Áridos",
    rutProveedor: "1-9", descripcion: "Grava", estadoPago: "pendiente",
  };
  const aprobacion = {
    estadoActual: "recibido", montoNetoCobrado: 1000, montoIva: 190, montoTotal: 1190,
    retencionAplicada: 50, montoLiquido: 1140,
  };

  it("acepta lo que escriben las pantallas", async () => {
    await assertSucceeds(setDoc(p(jefe(), "gastos/ok"), gasto));
    await assertSucceeds(setDoc(p(jefe(), "aprobaciones_pago/ok"), aprobacion));
    // Sin porcentaje de retención la pantalla guarda NaN: sigue pasando.
    await assertSucceeds(
      setDoc(p(jefe(), "aprobaciones_pago/sinpct"), { ...aprobacion, retencionAplicada: NaN, montoLiquido: NaN }),
    );
  });

  it.each([
    ["monto como texto", { montoTotal: "1190" }],
    ["monto NaN", { montoNeto: NaN }],
    ["monto infinito", { montoTotal: Infinity }],
    ["monto absurdo", { montoIva: 1e15 }],
    ["descripción enorme", { descripcion: "x".repeat(5001) }],
  ])("gastos rechaza %s", async (_caso, cambio) => {
    await assertFails(setDoc(p(jefe(), "gastos/mal"), { ...gasto, ...cambio }));
    await assertFails(updateDoc(p(contador(), "gastos/g1"), cambio));
  });

  it("aprobaciones de pago rechaza montos que no son números válidos", async () => {
    await assertFails(setDoc(p(jefe(), "aprobaciones_pago/m1"), { ...aprobacion, montoTotal: "1190" }));
    await assertFails(setDoc(p(jefe(), "aprobaciones_pago/m2"), { ...aprobacion, montoNetoCobrado: Infinity }));
    await assertFails(setDoc(p(jefe(), "aprobaciones_pago/m3"), { ...aprobacion, montoLiquido: "x" }));
  });
});

describe("revisión final antes de publicar", () => {
  it("F30-1: un valor que no sea false (\"si\", 1) también exige el rol que certifica", async () => {
    const nuevo = (db: Db, id: string, f30: unknown) =>
      setDoc(doc(db, `subcontratos/${id}`), { organizationId: A, projectId: PA, tieneF30_1AlDia: f30 });
    await assertFails(nuevo(jefe(), "t1", "si"));
    await assertFails(nuevo(bodeguero(), "t2", 1));
    await assertFails(nuevo(jefe(), "t3", null));
    await assertSucceeds(nuevo(jefe(), "t4", false));
    await assertSucceeds(setDoc(doc(jefe(), "subcontratos/t5"), { organizationId: A, projectId: PA }));
    await assertSucceeds(nuevo(admin(), "t6", true));
    await assertSucceeds(nuevo(gerente(), "t7", true));
  });

  it("qr_tokens y comité paritario: solo RR.HH. y administración escriben", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "qr_tokens/q1"), { organizationId: A, proyectoId: PA, activo: true, geocerca: {} });
      await setDoc(doc(db, "cphs_registro/c1"), { organizationId: A, estado: "vigente" });
      await setDoc(doc(db, "cphs_actas/a1"), { organizationId: A, cphsId: "c1" });
    });
    const qr = { organizationId: A, proyectoId: PA, activo: true, geocerca: { lat: 0 } };
    for (const [i, db] of [jefe(), bodeguero(), contador(), presup()].entries()) {
      await assertFails(setDoc(doc(db, `qr_tokens/n${i}`), qr));
      await assertFails(updateDoc(doc(db, "qr_tokens/q1"), { activo: false }));
      await assertFails(setDoc(doc(db, `cphs_registro/n${i}`), { organizationId: A }));
      await assertFails(updateDoc(doc(db, "cphs_registro/c1"), { estado: "cerrado" }));
      await assertFails(setDoc(doc(db, `cphs_actas/n${i}`), { organizationId: A }));
      await assertFails(updateDoc(doc(db, "cphs_actas/a1"), { hashActa: "x" }));
      await assertFails(deleteDoc(doc(db, "cphs_actas/a1")));
    }
    for (const [i, db] of [owner(), admin(), rrhh()].entries()) {
      await assertSucceeds(setDoc(doc(db, `qr_tokens/ok${i}`), qr));
      await assertSucceeds(updateDoc(doc(db, "qr_tokens/q1"), { activo: false, geocerca: { i } }));
      await assertSucceeds(setDoc(doc(db, `cphs_registro/ok${i}`), { organizationId: A }));
      await assertSucceeds(updateDoc(doc(db, "cphs_actas/a1"), { hashActa: `h${i}` }));
    }
    // La lectura no cambia.
    await assertSucceeds(getDoc(doc(jefe(), "qr_tokens/q1")));
    await assertSucceeds(getDoc(doc(jefe(), "cphs_registro/c1")));
  });

  it("licitaciones por empresa: seguimiento y análisis solo para quienes llevan licitaciones", async () => {
    const seg = `organizaciones/${A}/oportunidades_seguimiento/l1`;
    const ana = `organizaciones/${A}/analisis_licitaciones/l1`;
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), seg), { notasInternas: "x" });
      await setDoc(doc(c.firestore(), ana), { resumenIA: "x" });
    });
    for (const db of [jefe(), bodeguero(), rrhh(), contador(), cliente()]) {
      await assertFails(getDoc(doc(db, seg)));
      await assertFails(getDoc(doc(db, ana)));
      await assertFails(updateDoc(doc(db, seg), { notasInternas: "y" }));
      await assertFails(getDocs(collection(db, `organizaciones/${A}/oportunidades_seguimiento`)));
    }
    for (const db of [owner(), admin(), gerente(), presup()]) {
      await assertSucceeds(getDoc(doc(db, seg)));
      await assertSucceeds(getDoc(doc(db, ana)));
      await assertSucceeds(updateDoc(doc(db, seg), { notasInternas: "y" }));
      await assertFails(updateDoc(doc(db, ana), { resumenIA: "envenenado" }));
    }
  });

  it("aprobaciones de pago: nadie firma a nombre de otra persona", async () => {
    const ap1 = (db: Db) => p(db, "aprobaciones_pago/ap1");
    const firma = (uid: string) => ({ uid, fecha: "2026-12-31" });
    await assertFails(updateDoc(ap1(jefe()), { estadoActual: "vb_terreno", firmaTerreno: firma("u-gp") }));
    await assertFails(updateDoc(ap1(jefe()), { estadoActual: "vb_terreno", firmaTerreno: {} }));
    await assertFails(updateDoc(ap1(jefe()), { estadoActual: "vb_prevencion", firmaPrevencion: firma("u-otro") }));
    await assertFails(updateDoc(ap1(contador()), { estadoActual: "vb_finanzas", firmaFinanzas: firma("u-owner") }));
    await assertSucceeds(updateDoc(ap1(jefe()), { estadoActual: "vb_terreno", firmaTerreno: firma("u-jefe") }));
    await assertSucceeds(updateDoc(ap1(contador()), { estadoActual: "vb_finanzas", firmaFinanzas: firma("u-cont") }));
    // La firma de otro que ya estaba no estorba para avanzar ni se puede borrar.
    await assertSucceeds(updateDoc(ap1(gerente()), { estadoActual: "pagado" }));
    await assertFails(updateDoc(ap1(owner()), { firmaTerreno: deleteField() }));
    const nueva = { estadoActual: "recibido", montoTotal: 1 };
    await assertFails(setDoc(p(jefe(), "aprobaciones_pago/f1"), { ...nueva, firmaTerreno: firma("u-gp") }));
    await assertSucceeds(setDoc(p(jefe(), "aprobaciones_pago/f2"), nueva));
  });
});

describe("Etapa 2 — contadores de folio (OC, solicitudes, cotizaciones)", () => {
  const anio = new Date().getUTCFullYear();
  const ctr = (db: Db, id = "oc") => doc(db, `empresas/${A}/counters/${id}`);
  const sembrar = (id: string, data: Record<string, unknown>) =>
    testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), `empresas/${A}/counters/${id}`), data);
    });

  it("dentro del año solo avanza de a 1", async () => {
    await sembrar("oc", { ultimo: 7, year: anio });
    await assertSucceeds(setDoc(ctr(admin()), { ultimo: 8, year: anio }, { merge: true }));
    await assertFails(setDoc(ctr(admin()), { ultimo: 20, year: anio }, { merge: true }));
    await assertFails(setDoc(ctr(admin()), { ultimo: 1, year: anio }, { merge: true }));
    await assertFails(setDoc(ctr(admin()), { ultimo: 8, year: anio }, { merge: true }));
  });

  it("solicitudes y cotizaciones siguen la misma regla; nadie lo borra", async () => {
    for (const id of ["solicitud", "cotizacion"]) {
      await sembrar(id, { ultimo: 3, year: anio });
      await assertSucceeds(setDoc(ctr(jefe(), id), { ultimo: 4, year: anio }, { merge: true }));
      await assertFails(updateDoc(ctr(jefe(), id), { ultimo: 100 }));
      await assertFails(deleteDoc(ctr(owner(), id)));
    }
  });

  it("primer folio o año nuevo: se siembra con el mayor existente, solo hacia el año en curso", async () => {
    await assertSucceeds(setDoc(ctr(bodeguero(), "oc"), { ultimo: 12, year: anio }));
    await sembrar("solicitud", { ultimo: 40, year: anio - 1 });
    await assertSucceeds(setDoc(ctr(admin(), "solicitud"), { ultimo: 1, year: anio }, { merge: true }));
    await sembrar("cotizacion", { ultimo: 5, year: anio });
    await assertFails(setDoc(ctr(admin(), "cotizacion"), { ultimo: 1, year: anio + 5 }, { merge: true }));
    await assertFails(setDoc(ctr(admin(), "nuevo"), { ultimo: 1, year: anio + 5 }));
    await assertFails(setDoc(ctr(admin(), "nuevo"), { ultimo: 0, year: anio }));
  });

  it("el resto de empresas/{org} sigue como antes y el lector no escribe", async () => {
    await assertSucceeds(setDoc(doc(admin(), `empresas/${A}/otra/x`), { a: 1 }));
    await assertFails(setDoc(ctr(cliente(), "oc"), { ultimo: 1, year: anio }));
  });
});

/**
 * PRUEBAS DE REGLAS (emulador de Firestore, datos inventados) — dic-2026.
 *
 * Cierra dos brechas de la auditoria de datos y seguridad (N-01 y N-03):
 *
 *  1. `organizaciones/{org}/qr_vinculos/{uid}` lo escribe solo el servidor
 *     (`vinculoQr.ts`, Admin SDK). Con el comodin de subcolecciones, cualquier
 *     editor podia vincular una sesion a nombre de otro trabajador y marcar
 *     asistencia sin PIN.
 *  2. `emailRrhh` / `emailContacto` / `emailAdmin` del documento de la
 *     organizacion reciben las denuncias Ley Karin y las solicitudes ARCOP.
 *     Ya no se escriben desde el cliente: van por `PUT /api/org/contactos`
 *     (Admin SDK), porque un rol de aplicacion ADMIN/RRHH tambien es tenencia
 *     "editor" y la regla no puede distinguirlo de un JEFE_TERRENO.
 *
 * Ademas (3): al emitir el finiquito, un contrato FIRMADO puede pasar a
 * `estadoContrato: "terminado"` con `fechaTermino`, y nada mas del contrato.
 *
 * Se corre con `npm run test:rules` (vitest.rules.config.ts).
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
import { deleteField, doc, getDoc, setDoc, Timestamp, updateDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;
const A = "org-alfa";
const B = "org-beta";

const claims = (org: string, role: string, rolApp: string) => ({
  organizationId: org,
  role,
  rolAplicacion: rolApp,
  plan: "pro",
});
const ID = {
  ownerA: () => testEnv.authenticatedContext("u-owner-a", claims(A, "owner", "SUPER_ADMIN")).firestore(),
  adminA: () => testEnv.authenticatedContext("u-admin-a", claims(A, "editor", "ADMIN")).firestore(),
  rrhhA: () => testEnv.authenticatedContext("u-rrhh-a", claims(A, "editor", "RRHH")).firestore(),
  jefeA: () => testEnv.authenticatedContext("u-jefe-a", claims(A, "editor", "JEFE_TERRENO")).firestore(),
  bodegueroA: () => testEnv.authenticatedContext("u-bod-a", claims(A, "editor", "BODEGUERO")).firestore(),
  lectorA: () => testEnv.authenticatedContext("u-lector-a", claims(A, "lector", "CLIENTE")).firestore(),
  ownerB: () => testEnv.authenticatedContext("u-owner-b", claims(B, "owner", "SUPER_ADMIN")).firestore(),
};

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: {
      rules: readFileSync(resolve(process.env.RULES_DIR ?? resolve(__dirname, "../.."), "firestore.rules"), "utf8"),
    },
  });
});
afterAll(async () => {
  await testEnv.cleanup();
});
beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (c) => {
    const f = c.firestore();
    await setDoc(doc(f, `organizaciones/${A}`), {
      nombre: "Alfa SpA",
      razonSocial: "Alfa SpA",
      emailRrhh: "rrhh@alfa.example.invalid",
      emailContacto: "contacto@alfa.example.invalid",
      emailAdmin: "admin@alfa.example.invalid",
      members: { "u-owner-a": "owner", "u-admin-a": "editor", "u-rrhh-a": "editor", "u-jefe-a": "editor" },
    });
    await setDoc(doc(f, `organizaciones/${B}`), { nombre: "Beta SpA", members: { "u-owner-b": "owner" } });
    await setDoc(doc(f, `organizaciones/${A}/qr_vinculos/sesion-1`), {
      trabajadorId: "trab-legitimo",
      organizationId: A,
      proyectoId: "p1",
      metodo: "pin",
      vinculadoEn: 1,
      ultimoMarcajeEn: null,
    });
    await setDoc(doc(f, `organizaciones/${A}/proveedores/prov-1`), { nombre: "Proveedor", organizationId: A });
  });
});

const vinculoFalso = {
  trabajadorId: "trab-companero",
  organizationId: A,
  proyectoId: "p1",
  metodo: "pin",
  vinculadoEn: 2,
  ultimoMarcajeEn: null,
};

describe("N-01 - qr_vinculos solo lo escribe el servidor", () => {
  const editores = [
    ["BODEGUERO", ID.bodegueroA],
    ["JEFE_TERRENO", ID.jefeA],
    ["ADMIN", ID.adminA],
    ["owner SUPER_ADMIN", ID.ownerA],
  ] as const;

  for (const [nombre, quien] of editores) {
    it(`${nombre} no puede crear un vinculo a nombre de otro trabajador`, async () => {
      await assertFails(setDoc(doc(quien(), `organizaciones/${A}/qr_vinculos/sesion-falsa`), vinculoFalso));
    });
    it(`${nombre} no puede reemplazar ni borrar un vinculo existente`, async () => {
      await assertFails(updateDoc(doc(quien(), `organizaciones/${A}/qr_vinculos/sesion-1`), { trabajadorId: "trab-companero" }));
      await assertFails(setDoc(doc(quien(), `organizaciones/${A}/qr_vinculos/sesion-1`), vinculoFalso));
    });
  }

  it("otra organizacion tampoco escribe ni lee los vinculos de A", async () => {
    await assertFails(setDoc(doc(ID.ownerB(), `organizaciones/${A}/qr_vinculos/sesion-falsa`), vinculoFalso));
    await assertFails(getDoc(doc(ID.ownerB(), `organizaciones/${A}/qr_vinculos/sesion-1`)));
  });

  it("ningun cliente lee los vinculos (solo servidor)", async () => {
    await assertFails(getDoc(doc(ID.bodegueroA(), `organizaciones/${A}/qr_vinculos/sesion-1`)));
    await assertFails(getDoc(doc(ID.adminA(), `organizaciones/${A}/qr_vinculos/sesion-1`)));
  });

  it("CONTROL: el comodin sigue funcionando para otras subcolecciones (proveedores)", async () => {
    await assertSucceeds(getDoc(doc(ID.bodegueroA(), `organizaciones/${A}/proveedores/prov-1`)));
    await assertSucceeds(setDoc(doc(ID.adminA(), `organizaciones/${A}/proveedores/prov-2`), { nombre: "Otro", organizationId: A }));
  });
});

describe("N-03 - correos de RR.HH. del documento de la organizacion", () => {
  const CAMPOS = ["emailRrhh", "emailContacto", "emailAdmin"] as const;
  const quienes = [
    ["JEFE_TERRENO", ID.jefeA],
    ["RRHH", ID.rrhhA],
    ["ADMIN", ID.adminA],
    ["owner SUPER_ADMIN", ID.ownerA],
  ] as const;

  for (const [nombre, quien] of quienes) {
    for (const campo of CAMPOS) {
      it(`${nombre} no puede cambiar ${campo} desde el cliente`, async () => {
        await assertFails(updateDoc(doc(quien(), `organizaciones/${A}`), { [campo]: "atacante@example.invalid" }));
      });
    }
    it(`${nombre} no puede borrar ${CAMPOS[0]} ni agregarlo con setDoc merge`, async () => {
      await assertFails(updateDoc(doc(quien(), `organizaciones/${A}`), { emailRrhh: deleteField() }));
      await assertFails(
        setDoc(doc(quien(), `organizaciones/${A}`), { emailRrhh: "atacante@example.invalid" }, { merge: true }),
      );
    });
  }

  it("CONTROL: un administrador sigue guardando el resto del perfil (razonSocial, telefono, giro)", async () => {
    await assertSucceeds(updateDoc(doc(ID.adminA(), `organizaciones/${A}`), { razonSocial: "Alfa Ltda", telefono: "+56 9 1111 1111" }));
    await assertSucceeds(setDoc(doc(ID.adminA(), `organizaciones/${A}`), { giro: "Construccion" }, { merge: true }));
  });

  it("etapa 2: un JEFE_TERRENO ya no cambia el perfil de la empresa (antes este control afirmaba que sí)", async () => {
    await assertFails(setDoc(doc(ID.jefeA(), `organizaciones/${A}`), { giro: "Construccion" }, { merge: true }));
  });

  it("CONTROL: reescribir los correos con el MISMO valor no cambia nada y pasa (no rompe guardados antiguos)", async () => {
    await assertSucceeds(
      setDoc(
        doc(ID.adminA(), `organizaciones/${A}`),
        { emailRrhh: "rrhh@alfa.example.invalid", razonSocial: "Alfa SpA 2" },
        { merge: true },
      ),
    );
  });

  it("sigue vigente: plan/suscripcion/billing y members siguen cerrados al cliente", async () => {
    await assertFails(updateDoc(doc(ID.adminA(), `organizaciones/${A}`), { plan: "enterprise" }));
    await assertFails(updateDoc(doc(ID.ownerA(), `organizaciones/${A}`), { billing: { x: 1 } }));
    await assertFails(updateDoc(doc(ID.adminA(), `organizaciones/${A}`), { "members.u-jefe-a": "owner" }));
  });

  it("otra organizacion no toca los correos de A", async () => {
    await assertFails(updateDoc(doc(ID.ownerB(), `organizaciones/${A}`), { emailRrhh: "atacante@example.invalid" }));
  });

  it("un lector no actualiza la organizacion", async () => {
    await assertFails(updateDoc(doc(ID.lectorA(), `organizaciones/${A}`), { telefono: "1" }));
  });
});

describe("Finiquito - un contrato firmado solo puede pasar a terminado (selloDeCierreIntacto)", () => {
  const CT = "contratos_trabajo/k1";
  const fecha = () => Timestamp.fromDate(new Date("2026-12-20T00:00:00Z"));
  const sembrarContrato = (extra: object = {}) =>
    testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), CT), {
        organizationId: A,
        trabajadorId: "t1",
        estadoContrato: "vigente",
        firmadaEn: Timestamp.fromDate(new Date("2026-01-10T00:00:00Z")),
        contenidoHash: "abc123",
        sueldoBase: 900000,
        fechaInicio: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
        ...extra,
      });
    });
  const rolesNomina = [
    ["RRHH", ID.rrhhA],
    ["ADMIN", ID.adminA],
    ["owner SUPER_ADMIN", ID.ownerA],
  ] as const;

  for (const [nombre, quien] of rolesNomina) {
    it(`(a) ${nombre}: contrato firmado pasa a terminado con fechaTermino`, async () => {
      await sembrarContrato();
      await assertSucceeds(updateDoc(doc(quien(), CT), { estadoContrato: "terminado", fechaTermino: fecha() }));
    });
  }

  it("(a) tambien se puede pasar a terminado sin tocar fechaTermino (se conserva la anterior)", async () => {
    await sembrarContrato({ fechaTermino: Timestamp.fromDate(new Date("2026-06-30T00:00:00Z")) });
    await assertSucceeds(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado" }));
  });

  it("(a) un contrato 'a plazo' ya vencido tambien puede cerrarse", async () => {
    await sembrarContrato({ estadoContrato: "vencido" });
    await assertSucceeds(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado", fechaTermino: fecha() }));
  });

  it("(b) en la misma escritura no se puede tocar remuneracion ni ningun otro campo del contrato firmado", async () => {
    await sembrarContrato();
    const base = { estadoContrato: "terminado", fechaTermino: fecha() };
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, sueldoBase: 1 }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, contenidoHash: "otro" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, firmadaEn: Timestamp.fromDate(new Date("2026-12-01T00:00:00Z")) }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, fechaInicio: Timestamp.fromDate(new Date("2020-01-01T00:00:00Z")) }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, firmadaEn: deleteField() }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, trabajadorId: "t2" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { ...base, nuevoCampo: "x" }));
  });

  it("(b) sin pasar a terminado, fechaTermino sola o el sueldo siguen sellados", async () => {
    await sembrarContrato();
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { sueldoBase: 1 }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { fechaTermino: fecha() }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "vigente", sueldoBase: 1 }));
  });

  it("(b) fechaTermino debe ser un timestamp (no texto, numero ni nulo)", async () => {
    await sembrarContrato();
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado", fechaTermino: "2026-12-20" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado", fechaTermino: 1766188800000 }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado", fechaTermino: null }));
  });

  it("(b) estadoContrato solo puede pasar a 'terminado' (no a otros valores)", async () => {
    await sembrarContrato();
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "vencido" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "borrador" }));
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "Terminado" }));
  });

  it("(c) un contrato terminado no vuelve a vigente ni se le cambia la fecha despues", async () => {
    await sembrarContrato({ estadoContrato: "terminado", fechaTermino: fecha() });
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "vigente" }));
    await assertFails(updateDoc(doc(ID.adminA(), CT), { estadoContrato: "vigente", fechaTermino: deleteField() }));
    await assertFails(
      updateDoc(doc(ID.rrhhA(), CT), { fechaTermino: Timestamp.fromDate(new Date("2030-01-01T00:00:00Z")) }),
    );
  });

  it("(d) otra organizacion no puede cerrar el contrato", async () => {
    await sembrarContrato();
    await assertFails(updateDoc(doc(ID.ownerB(), CT), { estadoContrato: "terminado", fechaTermino: fecha() }));
  });

  it("(d) no se puede mover el contrato a otra organizacion al cerrarlo", async () => {
    await sembrarContrato();
    await assertFails(updateDoc(doc(ID.rrhhA(), CT), { estadoContrato: "terminado", organizationId: B }));
  });

  it("(e) roles sin permiso de RR.HH. no pueden cerrarlo (JEFE_TERRENO, BODEGUERO, lector)", async () => {
    await sembrarContrato();
    const cierre = { estadoContrato: "terminado", fechaTermino: fecha() };
    await assertFails(updateDoc(doc(ID.jefeA(), CT), cierre));
    await assertFails(updateDoc(doc(ID.bodegueroA(), CT), cierre));
    await assertFails(updateDoc(doc(ID.lectorA(), CT), cierre));
  });

  it("otros documentos cerrados NO heredan la excepcion (finiquito y factura emitida)", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "finiquitos/q1"), { organizationId: A, estadoContrato: "vigente", firmadaEn: "2026-11-30", total: 1 });
      await setDoc(doc(c.firestore(), "finanzas_facturacion/f1"), { organizationId: A, estado: "emitida", estadoContrato: "vigente", total: 1 });
    });
    await assertFails(updateDoc(doc(ID.rrhhA(), "finiquitos/q1"), { estadoContrato: "terminado", fechaTermino: fecha() }));
    await assertFails(updateDoc(doc(ID.adminA(), "finanzas_facturacion/f1"), { estadoContrato: "terminado" }));
  });

  it("CONTROL: un contrato sin firmar se sigue editando libremente", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "contratos_trabajo/k2"), { organizationId: A, estadoContrato: "borrador", sueldoBase: 1 });
    });
    await assertSucceeds(updateDoc(doc(ID.rrhhA(), "contratos_trabajo/k2"), { sueldoBase: 950000 }));
  });
});

describe("integraciones: las claves de terceros van solo por el servidor", () => {
  const ruta = `organizaciones/${A}/integraciones/openweather`;
  it("ni el dueño ni un administrador las leen o escriben desde el navegador", async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), ruta), { apiKey: "clave-inventada" });
    });
    for (const db of [ID.ownerA(), ID.adminA()]) {
      await assertFails(getDoc(doc(db, ruta)));
      await assertFails(setDoc(doc(db, ruta), { apiKey: "otra" }, { merge: true }));
    }
  });
});

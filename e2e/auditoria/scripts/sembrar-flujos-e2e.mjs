/**
 * Siembra datos de prueba SOLO en los emuladores locales de Firebase
 * (Auth + Firestore). Rechaza ejecutarse si faltan las variables del emulador
 * para nunca tocar un proyecto real.
 */
import { randomBytes, scryptSync } from "node:crypto";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("ERROR: Este script solo corre contra los emuladores locales (FIRESTORE_EMULATOR_HOST y FIREBASE_AUTH_EMULATOR_HOST).");
  process.exit(1);
}

const projectId = process.env.GCLOUD_PROJECT || "estudios-mvp";
if (!getApps().length) {
  initializeApp({ projectId });
}

const auth = getAuth();
const db = getFirestore();

export const E2E_USER_EMAIL = "e2e-dueno@obrapro.cl";
export const E2E_USER_PASS = "ObraProE2E!2026Test";
export const E2E_ORG_ID = "org_e2e_local";
export const E2E_PROY_ID = "proy-e2e-1";
export const E2E_QR_TOKEN = "qr-e2e-obra-1";
export const E2E_TRAB_RUT = "12.345.678-5";
export const E2E_TRAB_PIN = "654321";

async function asegurarUsuario(email, password, displayName) {
  try {
    return await auth.getUserByEmail(email);
  } catch {
    return await auth.createUser({
      email,
      password,
      emailVerified: true,
      displayName,
    });
  }
}

async function main() {
  const dueno = await asegurarUsuario(E2E_USER_EMAIL, E2E_USER_PASS, "Dueño E2E");
  const orgId = `org_${dueno.uid}`;

  await auth.setCustomUserClaims(dueno.uid, {
    organizationId: orgId,
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
    plan: "pro",
  });

  const ahora = new Date().toISOString();

  await db.collection("organizaciones").doc(orgId).set({
    nombre: "Constructora E2E SpA",
    rut: "76.123.456-7",
    plan: "pro",
    subscriptionStatus: "active",
    members: { [dueno.uid]: "owner" },
    creadoEn: ahora,
    actualizadoEn: ahora,
  });

  await db.collection("subscriptions").doc(orgId).set({
    organizationId: orgId,
    plan: "pro",
    estado: "active",
    venceEn: "2028-12-31T23:59:59.000Z",
    actualizadoEn: ahora,
  });

  await db.collection("usuarios").doc(dueno.uid).set({
    uid: dueno.uid,
    email: E2E_USER_EMAIL,
    nombre: "Dueño E2E",
    nombreCompleto: "Dueño E2E",
    rut: "12.345.678-5",
    cargo: "Administrador de Obra",
    organizationId: orgId,
    role: "owner",
    rolAplicacion: "SUPER_ADMIN",
    creadoEn: ahora,
  });

  await db.collection("proyectos").doc(E2E_PROY_ID).set({
    id: E2E_PROY_ID,
    organizationId: orgId,
    nombre: "Edificio Prueba E2E",
    codigo: "OB-E2E-01",
    cliente: "Inmobiliaria E2E",
    mandante: "Inmobiliaria E2E",
    direccion: "Av. Providencia 1234",
    comuna: "Providencia",
    region: "Metropolitana",
    estado: "ACTIVO",
    moneda: "CLP",
    presupuestoTotal: 120_000_000,
    presupuestoVenta: 120_000_000,
    presupuestoMeta: 95_000_000,
    avance: 35,
    fechaInicio: "2026-09-01",
    fechaTermino: "2027-03-01",
    createdBy: dueno.uid,
    creadoEn: ahora,
    actualizadoEn: ahora,
  });

  await db
    .collection("proyectos")
    .doc(E2E_PROY_ID)
    .collection("presupuesto_partidas")
    .doc("part-e2e-1")
    .set({
      id: "part-e2e-1",
      codigo: "01.01",
      capitulo: "Obra Gruesa",
      nombre: "Hormigón H25 Losas",
      unidad: "m3",
      cantidad: 100,
      cantidadPresupuestada: 100,
      precioUnitario: 150_000,
      subtotal: 15_000_000,
      avanceReal: 40,
      cantidadEjecutada: 40,
      cantidadFacturada: 0,
      organizationId: orgId,
    });

  const pinSalt = randomBytes(16).toString("hex");
  const pinHash = scryptSync(E2E_TRAB_PIN, pinSalt, 64).toString("hex");

  await db.collection("trabajadores").doc("trab-e2e-1").set({
    id: "trab-e2e-1",
    organizationId: orgId,
    proyectoId: E2E_PROY_ID,
    rut: E2E_TRAB_RUT,
    nombres: "Pedro",
    apellidos: "Campos E2E",
    cargo: "Maestro Primera",
    estado: "activo",
    sueldoBase: 850_000,
    afp: "Habitat",
    salud: "Fonasa",
    pinFirmaHash: pinHash,
    pinFirmaSalt: pinSalt,
    pinIntentosFallidos: 0,
    creadoEn: ahora,
  });

  await db.collection("qr_tokens").doc(E2E_QR_TOKEN).set({
    token: E2E_QR_TOKEN,
    organizationId: orgId,
    proyectoId: E2E_PROY_ID,
    proyectoNombre: "Edificio Prueba E2E",
    activo: true,
    geocerca: null,
    creadoEn: ahora,
  });

  await db
    .collection("proyectos")
    .doc(E2E_PROY_ID)
    .collection("cde_documentos")
    .doc("doc-e2e-confirm-1")
    .set({
      id: "doc-e2e-confirm-1",
      folderId: "planos",
      nombre: "Plano-E2E-Confirmacion.pdf",
      tipo: "PDF",
      fecha: "2026-12-06",
      estado: "Pendiente",
      tamanio: "0.2 MB",
      storageUrl: "https://example.invalid/plano-e2e-confirmacion.pdf",
      organizationId: orgId,
    });

  console.log(JSON.stringify({ ok: true, uid: dueno.uid, orgId, proyectoId: E2E_PROY_ID, qrToken: E2E_QR_TOKEN, rut: E2E_TRAB_RUT }));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

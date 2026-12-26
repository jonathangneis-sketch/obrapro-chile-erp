/**
 * Utilidades para las pruebas del emulador (e2e/emulador): siembra de datos y
 * cuentas inventadas SOLO en los emuladores locales de Firebase, y el ingreso
 * al panel por la pantalla /login.
 *
 * Se niegan a funcionar si faltan las variables de los emuladores: así una
 * prueba mal configurada no puede escribir jamás en un proyecto real.
 */
import { randomBytes, scryptSync } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { digitoVerificador } from './datos';

export const USA_EMULADOR = process.env.E2E_EMULADOR === '1';

/** Cuenta del dueño que siembra `e2e/auditoria/scripts/sembrar-flujos-e2e.mjs`. */
export const DUENO = { email: 'e2e-dueno@obrapro.cl', clave: 'ObraProE2E!2026Test' } as const;
export const PROYECTO_ID = 'proy-e2e-1';

const NOMBRE_APP = 'e2e-emulador';

function appAdmin(): App {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error(
      'Estas pruebas solo escriben en los emuladores: faltan FIRESTORE_EMULATOR_HOST y FIREBASE_AUTH_EMULATOR_HOST.',
    );
  }
  const existente = getApps().find((a) => a.name === NOMBRE_APP);
  if (existente) return existente;
  return initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? 'estudios-mvp' }, NOMBRE_APP);
}

export function authEmulador(): Auth {
  return getAuth(appAdmin());
}

export function dbEmulador(): Firestore {
  appAdmin();
  return getFirestore(getApp(NOMBRE_APP));
}

/** Empresa del dueño sembrado: su uid y el id de su organización (`org_<uid>`). */
export async function contextoDueno(): Promise<{ uid: string; orgId: string }> {
  const dueno = await authEmulador().getUserByEmail(DUENO.email);
  const claims = (dueno.customClaims ?? {}) as { organizationId?: string };
  return { uid: dueno.uid, orgId: claims.organizationId ?? `org_${dueno.uid}` };
}

/** Sufijo corto y único para nombres y correos de una corrida. */
export function sufijoCorrida(): string {
  return `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;
}

/**
 * RUT inventado con dígito verificador válido (módulo 11) y único por llamada.
 * Rango 30.000.000–39.999.999: no coincide con el trabajador sembrado ni con
 * los que crean las otras pruebas.
 */
export function rutInventado(): string {
  const cuerpo = 30_000_000 + (Math.floor(Math.random() * 9_000_000) + (Date.now() % 1_000_000));
  const texto = String(cuerpo).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${texto}-${digitoVerificador(cuerpo)}`;
}

/** `12.345.678-5` → `123456785` (como se identifica la cuenta del portal). */
export function rutCompacto(rut: string): string {
  return rut.replace(/[^0-9kK]/g, '').toUpperCase();
}

/** Periodo `YYYY-MM` de hoy en hora de Chile (el que muestra la pantalla de liquidaciones). */
export function periodoActualChile(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  return partes.slice(0, 7);
}

/** Hash del PIN igual que el que usa la ficha del trabajador (scrypt + sal). */
export function hashPin(pin: string): { pinFirmaHash: string; pinFirmaSalt: string } {
  const sal = randomBytes(16).toString('hex');
  return { pinFirmaHash: scryptSync(pin, sal, 64).toString('hex'), pinFirmaSalt: sal };
}

export interface DatosLiquidacion {
  id: string;
  orgId: string;
  trabajadorId: string;
  nombre: string;
  rut: string;
  periodo: string;
  /** `emitida` deja la liquidación lista para el portal (con PDF registrado). */
  estado: 'borrador' | 'emitida';
}

/** Cifras coherentes entre sí: 850.000 de base + gratificación, con descuentos legales. */
export const CIFRAS_LIQUIDACION = {
  sueldoBase: 850_000,
  gratificacion: 212_500,
  totalImponible: 1_062_500,
  afp: 119_744,
  salud: 74_375,
  cesantia: 6_375,
  totalDescuentos: 200_494,
  liquido: 862_006,
  /** Como lo imprime el PDF: separador de miles con punto. */
  liquidoTexto: '862.006',
} as const;

export async function sembrarLiquidacion(d: DatosLiquidacion): Promise<void> {
  const c = CIFRAS_LIQUIDACION;
  const ahora = new Date().toISOString();
  await dbEmulador()
    .collection('liquidaciones_sueldo')
    .doc(d.id)
    .set({
      id: d.id,
      organizationId: d.orgId,
      trabajadorId: d.trabajadorId,
      trabajadorNombre: d.nombre,
      trabajadorRut: d.rut,
      tipoContrato: 'indefinido',
      periodo: d.periodo,
      diasTrabajados: 30,
      sueldoBase: c.sueldoBase,
      horasExtrasMonto: 0,
      gratificacionLegal: c.gratificacion,
      totalImponible: c.totalImponible,
      asignacionMovilizacion: 0,
      asignacionColacion: 0,
      totalNoImponible: 0,
      totalHaberes: c.totalImponible,
      descuentoAFP: { porcentaje: 11.27, monto: c.afp, institucion: 'Habitat' },
      descuentoSalud: { porcentaje: 7, monto: c.salud, institucion: 'Fonasa' },
      descuentoSeguroCesantia: c.cesantia,
      totalDescuentos: c.totalDescuentos,
      alcanceLiquido: c.liquido,
      estado: d.estado,
      generadaEn: ahora,
      ...(d.estado === 'emitida'
        ? {
            // La ruta es inventada: Storage no existe en las pruebas y el servidor
            // regenera el mismo documento cuando no encuentra el archivo.
            pdfStoragePath: `organizaciones/${d.orgId}/liquidaciones/${d.id}.pdf`,
            pdfHash: 'e2e-pdf-hash',
            contenidoHash: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
            emitidaEn: ahora,
          }
        : {}),
    });
}

export interface DatosTrabajador {
  id: string;
  orgId: string;
  nombres: string;
  apellidos: string;
  rut: string;
  pin?: string;
  portalUid?: string;
  portalEmail?: string;
}

export async function sembrarTrabajador(d: DatosTrabajador): Promise<void> {
  await dbEmulador()
    .collection('trabajadores')
    .doc(d.id)
    .set({
      id: d.id,
      organizationId: d.orgId,
      proyectoId: PROYECTO_ID,
      rut: d.rut,
      nombres: d.nombres,
      apellidos: d.apellidos,
      cargo: 'Maestro Segunda',
      estado: 'activo',
      sueldoBase: CIFRAS_LIQUIDACION.sueldoBase,
      afp: 'Habitat',
      salud: 'Fonasa',
      creadoEn: new Date().toISOString(),
      ...(d.pin ? { ...hashPin(d.pin), pinIntentosFallidos: 0 } : {}),
      ...(d.portalUid ? { portalUid: d.portalUid, portalEmail: d.portalEmail } : {}),
    });
}

/**
 * Cuenta del Portal del Trabajador como la deja el alta por RUT: correo sintético
 * `<rut>@portal.obrapro.cl` y los claims que pone el servidor. Sin cambio de clave
 * pendiente, para poder entrar directo.
 */
export async function crearCuentaPortal(d: {
  rut: string;
  clave: string;
  orgId: string;
  trabajadorId: string;
}): Promise<{ uid: string; email: string }> {
  const email = `${rutCompacto(d.rut)}@portal.obrapro.cl`.toLowerCase();
  const usuario = await authEmulador().createUser({ email, password: d.clave, emailVerified: true });
  await authEmulador().setCustomUserClaims(usuario.uid, {
    portal: true,
    portalOrgId: d.orgId,
    trabajadorId: d.trabajadorId,
    debeCambiarClave: false,
  });
  return { uid: usuario.uid, email };
}

/**
 * Miembro de la empresa del dueño con un rol de aplicación dado (como queda tras
 * aceptar una invitación): cuenta verificada con sus claims, su ficha de usuario y
 * su lugar en `members` de la organización.
 */
export async function crearMiembroEmulador(d: {
  email: string;
  clave: string;
  nombre: string;
  rolAplicacion: string;
  rolTenancy: 'owner' | 'editor' | 'lector';
}): Promise<{ uid: string; orgId: string }> {
  const { orgId } = await contextoDueno();
  const usuario = await authEmulador().createUser({
    email: d.email,
    password: d.clave,
    emailVerified: true,
    displayName: d.nombre,
  });
  await authEmulador().setCustomUserClaims(usuario.uid, {
    organizationId: orgId,
    role: d.rolTenancy,
    rolAplicacion: d.rolAplicacion,
    plan: 'pro',
  });
  const db = dbEmulador();
  await db
    .collection('organizaciones')
    .doc(orgId)
    .set({ members: { [usuario.uid]: d.rolTenancy } }, { merge: true });
  await db.collection('usuarios').doc(usuario.uid).set({
    uid: usuario.uid,
    email: d.email,
    nombre: d.nombre,
    nombreCompleto: d.nombre,
    organizationId: orgId,
    role: d.rolTenancy,
    rolAplicacion: d.rolAplicacion,
    creadoEn: new Date().toISOString(),
  });
  return { uid: usuario.uid, orgId };
}

/** Evita el aviso de cookies y el recorrido de bienvenida, que tapan la pantalla. */
export async function silenciarAvisosDeEntrada(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('obrapro:cookie-notice-visto', '1');
      localStorage.setItem('obrapro:recorrido_v1', 'visto');
      localStorage.setItem('obrapro:theme', 'obrapro-canvas');
    } catch {
      // Sin almacenamiento en entornos restringidos.
    }
  });
}

/** Ingresa al panel por la pantalla /login (contra el emulador de Auth). */
export async function iniciarSesionEnPanel(
  page: Page,
  cuenta: { email: string; clave: string } = DUENO,
): Promise<void> {
  await silenciarAvisosDeEntrada(page);
  await page.goto('/login', { waitUntil: 'load' });
  const correo = page.locator('form input[type="email"]');
  await expect(correo).toBeVisible({ timeout: 60_000 });
  await correo.fill(cuenta.email);
  await page.locator('form input[type="password"]').fill(cuenta.clave);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(/\/dashboard/, { timeout: 90_000 });
}

/** Inicio de sesión por REST en el emulador de Auth: devuelve un idToken para llamar a la API. */
export async function idTokenEmulador(email: string, clave: string): Promise<string> {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
  const res = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: clave, returnSecureToken: true }),
  });
  const cuerpo = (await res.json()) as { idToken?: string };
  if (!cuerpo.idToken) throw new Error('El emulador de Auth no devolvió un idToken.');
  return cuerpo.idToken;
}

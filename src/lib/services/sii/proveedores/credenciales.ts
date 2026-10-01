/**
 * OBRAPRO CHILE — Credenciales del proveedor DTE por organización. SERVER-ONLY.
 *
 * Ruta: `organizaciones/{orgId}/integraciones/{proveedor}` (las reglas de
 * Firestore solo dejan leerla/escribirla a owner/editor con rol ADMIN o
 * SUPER_ADMIN; el Admin SDK las salta, por eso TODA lectura/escritura pasa por
 * este módulo, tras `verificarSesionStaff`).
 *
 * ── Por qué además se cifra la API key ──────────────────────────────────────
 * La pantalla Configuración → Integraciones lee TODA la subcolección
 * `integraciones` con el SDK de cliente (`listIntegraciones`) y las reglas se lo
 * permiten a un ADMIN. Con la key en claro, ese listado la traería al navegador
 * ("jamás se envía al cliente"). Se guarda cifrada (AES-256-GCM, clave de
 * servidor `INTEGRACIONES_SECRET_KEY`, atada a la organización y al proveedor
 * con AAD): el cliente solo ve texto cifrado inútil. Si la variable de entorno
 * no existe, NO se guarda nada (falla cerrado) — nunca se cae a texto plano.
 *
 * La key jamás se loguea ni se devuelve: el estado público solo trae si hay key
 * y sus últimos 4 caracteres enmascarados.
 */

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ProveedorDTEError, DteNoDisponibleError } from "./errores";
import { PROVEEDORES_SOPORTADOS } from "./index";
import type { AmbienteDTE, ProveedorDTEId } from "./tipos";

const ALGORITMO = "aes-256-gcm";
const VERSION = "v1";

export interface IntegracionDTE {
  proveedor: ProveedorDTEId;
  ambiente: AmbienteDTE;
  apiKey: string;
  codigoSucursalSII?: string;
}

export interface EstadoPublicoIntegracion {
  configurado: boolean;
  proveedor?: ProveedorDTEId;
  ambiente?: AmbienteDTE;
  /** `••••abcd`: nunca la key completa. */
  apiKeyEnmascarada?: string;
  codigoSucursalSII?: string;
}

/** Subconjunto mínimo de Firestore Admin que se necesita (facilita los tests). */
export interface DbIntegraciones {
  collection(path: string): {
    doc(id: string): {
      get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
      set(data: Record<string, unknown>, opts?: { merge?: boolean }): Promise<unknown>;
    };
  };
}

// ── Cifrado ─────────────────────────────────────────────────────────────────

/** Acepta 32 bytes en hex (64 caracteres) o base64. */
export function obtenerClaveCifrado(valor: string | undefined = process.env.INTEGRACIONES_SECRET_KEY): Buffer {
  const v = (valor ?? "").trim();
  if (!v) {
    throw new ProveedorDTEError(
      "CONFIGURACION",
      "El servidor no tiene configurada la clave de cifrado de integraciones (INTEGRACIONES_SECRET_KEY). Pídele al administrador técnico que la defina antes de guardar la API key.",
    );
  }
  const buf = /^[0-9a-fA-F]{64}$/.test(v) ? Buffer.from(v, "hex") : Buffer.from(v, "base64");
  if (buf.length !== 32) {
    throw new ProveedorDTEError(
      "CONFIGURACION",
      "INTEGRACIONES_SECRET_KEY debe ser de 32 bytes (64 caracteres hexadecimales o base64).",
    );
  }
  return buf;
}

export function cifrarSecreto(texto: string, clave: Buffer, aad: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv(ALGORITMO, clave, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  const tag = c.getAuthTag();
  return [VERSION, iv.toString("base64"), tag.toString("base64"), ct.toString("base64")].join(".");
}

export function descifrarSecreto(token: string, clave: Buffer, aad: string): string {
  const [ver, iv, tag, ct] = token.split(".");
  if (ver !== VERSION || !iv || !tag || !ct) throw new Error("formato");
  const d = createDecipheriv(ALGORITMO, clave, Buffer.from(iv, "base64"));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64")), d.final()]).toString("utf8");
}

export function enmascararApiKey(apiKey: string): string {
  return `••••${apiKey.slice(-4)}`;
}

const aadDe = (orgId: string, proveedor: string) => `${orgId}|${proveedor}`;

// ── Acceso a Firestore (Admin SDK) ──────────────────────────────────────────

async function dbPorDefecto(): Promise<DbIntegraciones> {
  // Import dinámico: los tests puros no deben cargar firebase-admin ni `@/env`.
  const { adminDb } = await import("@/lib/firebaseAdmin");
  return adminDb() as unknown as DbIntegraciones;
}

const rutaIntegraciones = (orgId: string) => `organizaciones/${orgId}/integraciones`;

/**
 * Lee la integración configurada y descifra la key. `null` si no hay ninguna.
 * Lanza `ProveedorDTEError("CONFIGURACION")` si existe pero no se puede descifrar.
 */
export async function leerIntegracionDTE(
  organizationId: string,
  db?: DbIntegraciones,
  claveCifrado?: Buffer,
): Promise<IntegracionDTE | null> {
  const base = db ?? (await dbPorDefecto());
  for (const proveedor of PROVEEDORES_SOPORTADOS) {
    const snap = await base.collection(rutaIntegraciones(organizationId)).doc(proveedor).get();
    if (!snap.exists) continue;
    const d = snap.data() ?? {};
    const cifrada = typeof d.apiKeyCifrada === "string" ? d.apiKeyCifrada : "";
    if (!cifrada) continue; // doc sin key (p. ej. guardado a medias): equivale a no configurado
    let apiKey: string;
    try {
      apiKey = descifrarSecreto(cifrada, claveCifrado ?? obtenerClaveCifrado(), aadDe(organizationId, proveedor));
    } catch (e) {
      if (e instanceof ProveedorDTEError) throw e;
      throw new ProveedorDTEError(
        "CONFIGURACION",
        "No se pudo leer la API key guardada del proveedor de facturación. Vuelve a ingresarla en Configuración → Integraciones.",
      );
    }
    return {
      proveedor,
      ambiente: d.ambiente === "produccion" ? "produccion" : "sandbox",
      apiKey,
      ...(typeof d.codigoSucursalSII === "string" && d.codigoSucursalSII
        ? { codigoSucursalSII: d.codigoSucursalSII }
        : {}),
    };
  }
  return null;
}

/** Estado seguro para mostrar en pantalla: sin key. No necesita la clave de cifrado. */
export async function leerEstadoPublicoIntegracion(
  organizationId: string,
  db?: DbIntegraciones,
): Promise<EstadoPublicoIntegracion> {
  const base = db ?? (await dbPorDefecto());
  for (const proveedor of PROVEEDORES_SOPORTADOS) {
    const snap = await base.collection(rutaIntegraciones(organizationId)).doc(proveedor).get();
    const d = snap.exists ? snap.data() : undefined;
    if (d && typeof d.apiKeyCifrada === "string" && d.apiKeyCifrada) {
      return {
        configurado: true,
        proveedor,
        ambiente: d.ambiente === "produccion" ? "produccion" : "sandbox",
        apiKeyEnmascarada: typeof d.apiKeyHint === "string" ? d.apiKeyHint : "••••",
        ...(typeof d.codigoSucursalSII === "string" && d.codigoSucursalSII
          ? { codigoSucursalSII: d.codigoSucursalSII }
          : {}),
      };
    }
  }
  return { configurado: false };
}

export interface EntradaIntegracionDTE {
  proveedor: ProveedorDTEId;
  ambiente: AmbienteDTE;
  /** Si viene vacía y ya había una guardada, se conserva la anterior (solo se cambia ambiente/sucursal). */
  apiKey?: string;
  codigoSucursalSII?: string;
}

export async function guardarIntegracionDTE(
  organizationId: string,
  uid: string,
  entrada: EntradaIntegracionDTE,
  db?: DbIntegraciones,
  claveCifrado?: Buffer,
): Promise<EstadoPublicoIntegracion> {
  if (!PROVEEDORES_SOPORTADOS.includes(entrada.proveedor)) {
    throw new ProveedorDTEError("CONFIGURACION", "Proveedor de facturación no soportado.");
  }
  const base = db ?? (await dbPorDefecto());
  const ref = base.collection(rutaIntegraciones(organizationId)).doc(entrada.proveedor);

  const apiKey = entrada.apiKey?.trim() ?? "";
  const parche: Record<string, unknown> = {
    tipo: "proveedor_dte",
    proveedor: entrada.proveedor,
    ambiente: entrada.ambiente,
    codigoSucursalSII: entrada.codigoSucursalSII?.trim() ?? "",
    updatedAt: new Date().toISOString(),
    actualizadoPor: uid,
  };

  if (apiKey) {
    const clave = claveCifrado ?? obtenerClaveCifrado();
    parche.apiKeyCifrada = cifrarSecreto(apiKey, clave, aadDe(organizationId, entrada.proveedor));
    parche.apiKeyHint = enmascararApiKey(apiKey);
  } else {
    const previo = await ref.get();
    if (!previo.exists || !previo.data()?.apiKeyCifrada) {
      throw new ProveedorDTEError("CONFIGURACION", "Ingresa la API key del proveedor de facturación.");
    }
  }

  await ref.set(parche, { merge: true });
  return leerEstadoPublicoIntegracion(organizationId, base);
}

/** Atajo para el orquestador: error de dominio si no hay proveedor configurado. */
export async function exigirIntegracionDTE(organizationId: string, db?: DbIntegraciones): Promise<IntegracionDTE> {
  const i = await leerIntegracionDTE(organizationId, db);
  if (!i) throw new DteNoDisponibleError();
  return i;
}

/**
 * Claves de integraciones de la empresa (OpenWeather, Google Maps, Mercado
 * Público, WhatsApp). SERVER-ONLY.
 *
 * Viven en `organizaciones/{orgId}/integraciones/{id}`. Se guardan cifradas con
 * el mismo mecanismo que la API key de OpenFactura (AES-256-GCM, clave
 * `INTEGRACIONES_SECRET_KEY`) en `{campo}Cifrado`; al navegador solo va la
 * pista `••••abcd`. Lo que ya estaba guardado en texto plano se sigue leyendo y
 * se cifra la primera vez que se usa (sin recorrer la base).
 */
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  cifrarSecreto,
  descifrarSecreto,
  enmascararApiKey,
  obtenerClaveCifrado,
} from "@/lib/services/sii/proveedores/credenciales";

/** Campos que la pantalla puede guardar, por integración. */
export const CAMPOS_INTEGRACION: Record<string, readonly string[]> = {
  "sii-dte": ["rutEmpresa", "razonSocial", "giro", "ambiente", "folioDesde", "folioHasta"],
  previred: ["rutEmpresa", "mutual", "emailPrevired"],
  dt: ["rutEmpresa", "usuarioDT", "codigoActividad"],
  sence: ["rutEmpresa", "codigoOTEC", "montoFranquicia"],
  openweather: ["apiKey", "unidades"],
  "google-maps": ["apiKey", "restriccionDominio"],
  whatsapp: ["phoneNumberId", "accessToken", "webhookSecret", "telefonoJefeObra"],
  "mercado-publico": ["ticket", "rubros", "regiones", "sincronizacionAutomatica"],
};

export const CAMPOS_SECRETOS: Record<string, readonly string[]> = {
  openweather: ["apiKey"],
  "google-maps": ["apiKey"],
  whatsapp: ["accessToken", "webhookSecret"],
  "mercado-publico": ["ticket"],
};

const aad = (orgId: string, integId: string, campo: string) => `${orgId}|${integId}|${campo}`;
const pista = (v: string) => (v.length > 8 ? enmascararApiKey(v) : "••••");

const refIntegracion = (orgId: string, integId: string) =>
  adminDb().collection("organizaciones").doc(orgId).collection("integraciones").doc(integId);

/** Parche que deja `campo` cifrado y borra la copia en texto plano. */
function parcheCifrado(orgId: string, integId: string, campo: string, valor: string, clave: Buffer) {
  return {
    [`${campo}Cifrado`]: cifrarSecreto(valor, clave, aad(orgId, integId, campo)),
    [`${campo}Hint`]: pista(valor),
    [campo]: FieldValue.delete(),
  };
}

/**
 * Devuelve la clave en claro para usarla en el servidor, o `undefined`.
 * Un texto plano antiguo tiene prioridad (es lo último que se escribió) y se
 * cifra en esa misma lectura si el servidor tiene la clave de cifrado.
 */
export async function leerSecretoIntegracion(
  orgId: string,
  integId: string,
  campo: string,
): Promise<string | undefined> {
  const ref = refIntegracion(orgId, integId);
  const snap = await ref.get();
  const d = (snap.data() ?? {}) as Record<string, unknown>;

  const plano = typeof d[campo] === "string" ? (d[campo] as string).trim() : "";
  if (plano) {
    try {
      const parche = parcheCifrado(orgId, integId, campo, plano, obtenerClaveCifrado());
      // Si alguien guardó otra clave entre medio, la precondición lo evita.
      await (snap.updateTime
        ? ref.update(parche, { lastUpdateTime: snap.updateTime })
        : ref.update(parche));
    } catch {
      // Sin clave de cifrado o sin poder escribir: se usa la guardada igual.
    }
    return plano;
  }

  const cifrado = d[`${campo}Cifrado`];
  if (typeof cifrado !== "string" || !cifrado) return undefined;
  try {
    return descifrarSecreto(cifrado, obtenerClaveCifrado(), aad(orgId, integId, campo));
  } catch {
    console.error(`[integraciones] No se pudo descifrar ${integId}.${campo}: revisa INTEGRACIONES_SECRET_KEY.`);
    return undefined;
  }
}

/** Qué integraciones hay guardadas y la pista de cada clave. Nunca el valor. */
export async function listarIntegracionesPublicas(
  orgId: string,
): Promise<{ id: string; claves: Record<string, string> }[]> {
  const snap = await adminDb().collection("organizaciones").doc(orgId).collection("integraciones").get();
  return snap.docs.map((doc) => {
    const d = (doc.data() ?? {}) as Record<string, unknown>;
    const claves: Record<string, string> = {};
    for (const campo of CAMPOS_SECRETOS[doc.id] ?? []) {
      if (typeof d[campo] === "string" && d[campo]) claves[campo] = pista(d[campo] as string);
      else if (typeof d[`${campo}Hint`] === "string") claves[campo] = d[`${campo}Hint`] as string;
    }
    return { id: doc.id, claves };
  });
}

/**
 * Guarda (con merge) lo que envía la pantalla. Una clave vacía conserva la
 * anterior. Sin `INTEGRACIONES_SECRET_KEY` una clave no se guarda (lanza).
 */
export async function guardarIntegracion(
  orgId: string,
  integId: string,
  valores: Record<string, string>,
): Promise<void> {
  const secretos = CAMPOS_SECRETOS[integId] ?? [];
  const parche: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const campo of CAMPOS_INTEGRACION[integId] ?? []) {
    const valor = valores[campo];
    if (valor === undefined) continue;
    if (!secretos.includes(campo)) parche[campo] = valor;
    else if (valor.trim()) {
      Object.assign(parche, parcheCifrado(orgId, integId, campo, valor.trim(), obtenerClaveCifrado()));
    }
  }
  await refIntegracion(orgId, integId).set(parche, { merge: true });
}

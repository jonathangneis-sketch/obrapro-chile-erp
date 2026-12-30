/**
 * Enlaces firmados del correo «¿Fuiste tú?» (dic-2026). SERVER-ONLY.
 *
 * El botón «No fui yo» lleva un enlace que permite proteger la cuenta SIN
 * iniciar sesión (justamente porque quien recibe el aviso puede haber perdido
 * el acceso). Por eso el enlace tiene que ser imposible de fabricar:
 *
 *  - Firma HMAC-SHA256 con un secreto del servidor; la comparación es de
 *    tiempo constante.
 *  - Vence a las 72 horas (`VIGENCIA_SEGUNDOS`).
 *  - Nombra un aviso concreto (`avisos_inicio_sesion/{id}`), y la ruta comprueba
 *    que ese aviso existe, es del mismo usuario y no se usó ya para proteger.
 *  - Abrir el enlace NO hace nada: la página muestra lo que va a pasar y la
 *    acción ocurre al apretar un botón (POST). Los antivirus del correo abren
 *    los enlaces para revisarlos, y no pueden cerrar sesiones por su cuenta.
 *
 * Secreto: `ENLACES_SEGURIDAD_SECRETO` (32 caracteres o más) si existe. Si no,
 * se deriva de la clave privada del service account de Firebase que ya está en
 * Vercel, con una etiqueta propia (nunca se usa la clave tal cual). Sin ninguna
 * de las dos, no hay enlace firmado y el correo manda a la página de seguridad.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const VIGENCIA_SEGUNDOS = 72 * 60 * 60;
const VERSION = 1;
const ETIQUETA_DERIVACION = "obrapro:enlaces-seguridad:v1";

export interface DatosEnlaceSeguridad {
  /** uid de Firebase del dueño de la cuenta. */
  uid: string;
  /** id del documento `avisos_inicio_sesion` que originó el correo. */
  avisoId: string;
}

interface CargaEnlace {
  v: number;
  u: string;
  a: string;
  e: number;
}

function claveAdminDesdeEntorno(): string | null {
  const suelta = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (suelta) return suelta;
  const json = process.env.FIREBASE_ADMIN_SDK_KEY?.trim();
  if (!json) return null;
  try {
    const sa = JSON.parse(json) as { private_key?: unknown };
    return typeof sa.private_key === "string" && sa.private_key.length > 0 ? sa.private_key : null;
  } catch {
    return null;
  }
}

/** Clave de firma (32 bytes) o `null` si el servidor no tiene de dónde sacarla. */
export function secretoEnlacesSeguridad(): Buffer | null {
  const explicito = process.env.ENLACES_SEGURIDAD_SECRETO?.trim();
  if (explicito && explicito.length >= 32) {
    return createHash("sha256").update(explicito).digest();
  }
  const material = claveAdminDesdeEntorno();
  if (!material) return null;
  return createHmac("sha256", ETIQUETA_DERIVACION).update(material).digest();
}

const b64url = (b: Buffer) => b.toString("base64url");

function firmar(cuerpo: string, secreto: Buffer): string {
  return b64url(createHmac("sha256", secreto).update(cuerpo).digest());
}

/** Crea el token del enlace, o `null` si no hay secreto disponible. */
export function crearTokenSeguridad(
  datos: DatosEnlaceSeguridad,
  ahora: Date = new Date(),
  secreto: Buffer | null = secretoEnlacesSeguridad(),
): string | null {
  if (!secreto || !datos.uid || !datos.avisoId) return null;
  const carga: CargaEnlace = {
    v: VERSION,
    u: datos.uid,
    a: datos.avisoId,
    e: Math.floor(ahora.getTime() / 1000) + VIGENCIA_SEGUNDOS,
  };
  const cuerpo = b64url(Buffer.from(JSON.stringify(carga), "utf8"));
  return `${cuerpo}.${firmar(cuerpo, secreto)}`;
}

export type ResultadoToken =
  | { ok: true; datos: DatosEnlaceSeguridad; venceEn: Date }
  | { ok: false; motivo: "formato" | "firma" | "vencido" | "sin_secreto" };

/** Verifica firma y vigencia. No consulta la base de datos. */
export function verificarTokenSeguridad(
  token: unknown,
  ahora: Date = new Date(),
  secreto: Buffer | null = secretoEnlacesSeguridad(),
): ResultadoToken {
  if (!secreto) return { ok: false, motivo: "sin_secreto" };
  if (typeof token !== "string" || token.length > 600) return { ok: false, motivo: "formato" };
  const partes = token.split(".");
  if (partes.length !== 2 || !partes[0] || !partes[1]) return { ok: false, motivo: "formato" };
  const [cuerpo, firma] = partes;

  const esperada = Buffer.from(firmar(cuerpo, secreto));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) {
    return { ok: false, motivo: "firma" };
  }

  let carga: CargaEnlace;
  try {
    carga = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as CargaEnlace;
  } catch {
    return { ok: false, motivo: "formato" };
  }
  if (
    carga?.v !== VERSION ||
    typeof carga.u !== "string" ||
    typeof carga.a !== "string" ||
    typeof carga.e !== "number" ||
    !carga.u ||
    !carga.a
  ) {
    return { ok: false, motivo: "formato" };
  }
  if (carga.e * 1000 <= ahora.getTime()) return { ok: false, motivo: "vencido" };
  return { ok: true, datos: { uid: carga.u, avisoId: carga.a }, venceEn: new Date(carga.e * 1000) };
}

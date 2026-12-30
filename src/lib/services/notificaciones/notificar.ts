/**
 * ObraPro Chile — Crear una notificación dentro de la aplicación.
 *
 * Único punto de escritura de `notificaciones`. Igual que `avisarFalla`, es un
 * camino secundario: NUNCA lanza ni frena a quien la llama. Sin credenciales de
 * Admin SDK (local, pruebas) no hace nada y lo dice.
 *
 * Identificador del documento: `{día invertido}_{hash de la clave}`. El día
 * invertido hace que ordenar por id dé primero lo más nuevo SIN índice
 * compuesto (consulta con un solo filtro de igualdad), y el hash hace que la
 * misma clave el mismo día colisione: `create()` falla con ALREADY_EXISTS y
 * queda una sola notificación.
 */
import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { hayCredencialesAdmin } from "@/lib/infrastructure/credencialesAdmin";
import type { NuevaNotificacion } from "./tipos";

export const COLECCION_NOTIFICACIONES = "notificaciones";
const MAX_TITULO = 120;
const MAX_CUERPO = 400;
/**
 * Días que vive una notificación. Pasado ese plazo Firestore la borra sola si
 * la política TTL sobre `expiraEn` está encendida (paso del dueño, ver
 * docs/OPERACION.md). Sin TTL la colección crece sin fin y cada lectura de la
 * campana cuesta más.
 */
export const DIAS_VIDA_NOTIFICACION = 90;

/**
 * Claves de audiencia en un solo arreglo, para que la campana pida SOLO lo
 * suyo con `array-contains-any` (antes revisaba hasta 500 documentos por
 * usuario y por minuto filtrando en memoria).
 */
export function clavesAudiencia(roles: readonly string[], uids: readonly string[]): string[] {
  return [...roles.map((r) => `rol:${r}`), ...uids.map((u) => `uid:${u}`)];
}

/** 99999999 − AAAAMMDD: los días más nuevos ordenan primero por id. */
export function prefijoDia(ahora: Date): string {
  const aaaammdd = Number(ahora.toISOString().slice(0, 10).replace(/-/g, ""));
  return String(99_999_999 - aaaammdd).padStart(8, "0");
}

export function idNotificacion(claveUnica: string, ahora: Date): string {
  const hash = createHash("sha256").update(claveUnica).digest("hex").slice(0, 20);
  return `${prefijoDia(ahora)}_${hash}`;
}

const recortar = (texto: string, max: number): string =>
  texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;

/** Solo rutas internas: nada de `//otro.sitio` ni `https://…`. */
export function enlaceInterno(enlace: string | undefined): string | undefined {
  if (!enlace) return undefined;
  return enlace.startsWith("/") && !enlace.startsWith("//") ? enlace : undefined;
}

export interface ResultadoNotificar {
  /** `true` si se creó; `false` si ya existía o no se pudo. */
  creada: boolean;
}

export async function notificar(
  n: NuevaNotificacion,
  ahora: Date = new Date(),
): Promise<ResultadoNotificar> {
  if (!n.organizationId) return { creada: false };
  const audiencia = n.audiencia;
  const roles = "roles" in audiencia ? [...audiencia.roles] : [];
  const uids = "uids" in audiencia ? [...audiencia.uids] : [];
  if (roles.length === 0 && uids.length === 0) return { creada: false };

  if (!hayCredencialesAdmin()) {
    console.warn(`[notificaciones] sin credenciales de Admin SDK: «${n.evento}» no se guardó.`);
    return { creada: false };
  }

  try {
    await adminDb()
      .collection(COLECCION_NOTIFICACIONES)
      .doc(idNotificacion(n.claveUnica, ahora))
      .create({
        organizationId: n.organizationId,
        evento: n.evento,
        titulo: recortar(n.titulo, MAX_TITULO),
        cuerpo: recortar(n.cuerpo, MAX_CUERPO),
        tipo: n.tipo ?? "info",
        enlace: enlaceInterno(n.enlace) ?? null,
        audienciaRoles: roles,
        audienciaUids: uids,
        audiencia: clavesAudiencia(roles, uids),
        leidaPor: [],
        creadaEn: ahora.toISOString(),
        expiraEn: Timestamp.fromMillis(ahora.getTime() + DIAS_VIDA_NOTIFICACION * 86_400_000),
      });
    return { creada: true };
  } catch (e) {
    // gRPC 6 = ALREADY_EXISTS: la misma notificación del día; no es un error.
    const codigo = (e as { code?: number | string }).code;
    if (codigo !== 6 && codigo !== "already-exists") {
      console.error(`[notificaciones] no se pudo guardar «${n.evento}»`, e);
    }
    return { creada: false };
  }
}

/**
 * ObraPro Chile — Bandeja de notificaciones de un usuario (lado servidor).
 *
 * Lee `notificaciones` de la organización del usuario y deja solo las que le
 * corresponden: dirigidas a su rol de aplicación o a su uid. Nunca devuelve
 * notificaciones de otra organización: el filtro de organización sale de la
 * sesión verificada, no de la petición.
 */
import { FieldPath, FieldValue, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { COLECCION_NOTIFICACIONES } from "./notificar";
import type { NotificacionDto, TipoNotificacion } from "./tipos";

export interface Destinatario {
  uid: string;
  organizationId: string;
  rolAplicacion: string;
}

const TIPOS: readonly TipoNotificacion[] = ["info", "warning", "success", "error"];
/** Cuántas se traen por página (las más nuevas por id) antes de filtrar. */
const POR_PAGINA = 100;
/**
 * Tope de documentos revisados por consulta. Se filtra por rol en memoria (una
 * consulta con rol + organización pediría un índice compuesto nuevo), así que se
 * sigue paginando hasta juntar las que le corresponden al usuario o llegar a
 * este tope. Sin él, los avisos de otros roles tapaban los propios.
 */
const MAX_REVISADAS = 500;
const MAX_ENTREGADAS = 30;
const MAX_IDS_POR_LLAMADA = 50;

interface DocNotificacion {
  evento?: string;
  titulo?: string;
  cuerpo?: string;
  tipo?: string;
  enlace?: string | null;
  audienciaRoles?: string[];
  audienciaUids?: string[];
  leidaPor?: string[];
  creadaEn?: string;
}

export function leCorresponde(d: DocNotificacion, quien: Destinatario): boolean {
  return (
    (d.audienciaUids ?? []).includes(quien.uid) ||
    (d.audienciaRoles ?? []).includes(quien.rolAplicacion)
  );
}

function aDto(id: string, d: DocNotificacion, uid: string): NotificacionDto {
  const tipo = TIPOS.find((t) => t === d.tipo) ?? "info";
  return {
    id,
    evento: d.evento ?? "",
    titulo: d.titulo ?? "",
    cuerpo: d.cuerpo ?? "",
    tipo,
    ...(d.enlace ? { enlace: d.enlace } : {}),
    leida: (d.leidaPor ?? []).includes(uid),
    creadaEn: d.creadaEn ?? "",
  };
}

export async function listarNotificaciones(quien: Destinatario): Promise<NotificacionDto[]> {
  const base = adminDb()
    .collection(COLECCION_NOTIFICACIONES)
    .where("organizationId", "==", quien.organizationId);
  const propias: { id: string; d: DocNotificacion }[] = [];
  let revisadas = 0;
  let ultimo: QueryDocumentSnapshot | undefined;
  while (revisadas < MAX_REVISADAS && propias.length < MAX_ENTREGADAS) {
    const ordenada = base.orderBy(FieldPath.documentId());
    const snap = await (ultimo ? ordenada.startAfter(ultimo) : ordenada).limit(POR_PAGINA).get();
    for (const doc of snap.docs) {
      const d = doc.data() as DocNotificacion;
      if (leCorresponde(d, quien)) propias.push({ id: doc.id, d });
    }
    revisadas += snap.docs.length;
    // Página incompleta: ya no queda nada más que leer.
    if (snap.docs.length < POR_PAGINA) break;
    ultimo = snap.docs[snap.docs.length - 1];
  }
  return propias
    .map(({ id, d }) => aDto(id, d, quien.uid))
    .sort((a, b) => b.creadaEn.localeCompare(a.creadaEn))
    .slice(0, MAX_ENTREGADAS);
}

/**
 * Marca como leídas las notificaciones indicadas (o todas las no leídas de la
 * bandeja). Ignora ids que no existen, de otra organización o dirigidos a otro
 * rol: no revela cuáles son ni falla por ellos.
 */
export async function marcarLeidas(
  quien: Destinatario,
  que: { ids: readonly string[] } | { todas: true },
): Promise<number> {
  const db = adminDb();
  let ids: string[];
  if ("todas" in que) {
    ids = (await listarNotificaciones(quien)).filter((n) => !n.leida).map((n) => n.id);
  } else {
    ids = [...new Set(que.ids)].slice(0, MAX_IDS_POR_LLAMADA);
  }
  if (ids.length === 0) return 0;

  const refs = ids.map((id) => db.collection(COLECCION_NOTIFICACIONES).doc(id));
  const docs = await db.getAll(...refs);
  const batch = db.batch();
  let marcadas = 0;
  for (const doc of docs) {
    if (!doc.exists) continue;
    const d = doc.data() as DocNotificacion & { organizationId?: string };
    if (d.organizationId !== quien.organizationId || !leCorresponde(d, quien)) continue;
    if ((d.leidaPor ?? []).includes(quien.uid)) continue;
    batch.update(doc.ref, { leidaPor: FieldValue.arrayUnion(quien.uid) });
    marcadas++;
  }
  if (marcadas > 0) await batch.commit();
  return marcadas;
}

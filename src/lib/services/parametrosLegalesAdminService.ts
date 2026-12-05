/**
 * Parámetros legales vivos — lado servidor (Admin SDK).
 *
 * Guarda cada versión leída de los indicadores de Previred como un documento
 * con vigencia (`parametros_legales/previred-YYYY-MM`) y deja una alerta
 * (`alertas_sistema`) cuando una lectura falla o no pasa la validación. Es la
 * ÚNICA escritura permitida en ambas colecciones (ver firestore.rules).
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { ParametrosPreviredPeriodo } from "@/lib/domain/hr/parametrosPrevired";

export const COL_PARAMETROS_LEGALES = "parametros_legales";
export const COL_ALERTAS_SISTEMA = "alertas_sistema";

export const idParametrosPrevired = (periodo: string) => `previred-${periodo}`;

export interface DocParametrosPrevired extends ParametrosPreviredPeriodo {
  tipo: "previred";
  /** Última vez que se confirmó que la fuente sigue diciendo lo mismo. */
  verificadoEl: string;
}

export async function leerVersionesPrevired(limite = 6): Promise<DocParametrosPrevired[]> {
  // Solo orderBy (índice de campo único, automático en Firestore). Un
  // `where("tipo") + orderBy("periodo")` exige un índice compuesto que nadie
  // despliega: en producción el cron falló con FAILED_PRECONDITION (7-nov-2026)
  // y, al fallar cerrado, no guardó nada. El tipo se filtra en memoria; se pide
  // un margen por si algún día conviven otros tipos en la colección.
  const snap = await adminDb()
    .collection(COL_PARAMETROS_LEGALES)
    .orderBy("periodo", "desc")
    .limit(limite * 4)
    .get();
  return snap.docs
    .map((d) => d.data() as DocParametrosPrevired)
    .filter((d) => d.tipo === "previred")
    .slice(0, limite);
}

export async function guardarVersionPrevired(
  p: ParametrosPreviredPeriodo,
): Promise<void> {
  const doc: DocParametrosPrevired = { ...p, tipo: "previred", verificadoEl: p.leidoEl };
  await adminDb().collection(COL_PARAMETROS_LEGALES).doc(idParametrosPrevired(p.periodo)).set(doc);
}

/** La fuente confirma lo mismo: solo se mueve la fecha de verificación. */
export async function confirmarVersionPrevired(periodo: string, leidoEl: string): Promise<void> {
  await adminDb()
    .collection(COL_PARAMETROS_LEGALES)
    .doc(idParametrosPrevired(periodo))
    .set({ verificadoEl: leidoEl }, { merge: true });
}

export interface AlertaSistema {
  /** Qué automatismo la generó, p. ej. "previred". */
  origen: string;
  gravedad: "aviso" | "critica";
  titulo: string;
  detalle: string[];
  creadaEn: string;
  resuelta: boolean;
}

/**
 * Una alerta por origen y por día: si el cron falla cada hora no se llena la
 * bandeja. Se devuelve `true` si se creó, `false` si ya existía.
 *
 * `claveExtra` (opcional) es un discriminador —organización, código de
 * denuncia— para que dos casos distintos del mismo origen el mismo día NO se
 * tapen entre sí. Sin ella la clave es la de siempre (`origen-día`).
 */
export async function crearAlertaSistema(
  a: Omit<AlertaSistema, "creadaEn" | "resuelta">,
  hoyISO: string,
  claveExtra?: string,
): Promise<boolean> {
  const extra = claveExtra ? sanearClaveExtra(claveExtra) : "";
  const id = `${a.origen}${extra ? `-${extra}` : ""}-${hoyISO.slice(0, 10)}`;
  const ref = adminDb().collection(COL_ALERTAS_SISTEMA).doc(id);
  if ((await ref.get()).exists) return false;
  await ref.set({ ...a, creadaEn: hoyISO, resuelta: false } satisfies AlertaSistema);
  return true;
}

/** Los ids de Firestore no admiten "/" y conviene acotar el largo. */
function sanearClaveExtra(v: string): string {
  return v.replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 80);
}

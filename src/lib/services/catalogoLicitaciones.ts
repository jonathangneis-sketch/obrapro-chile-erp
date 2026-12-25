/**
 * EST-10 — Lectura del catálogo compartido `licitaciones` con caché breve.
 *
 * `licitaciones` es un catálogo COMPARTIDO que solo cambia con la
 * sincronización de Mercado Público. Cada visita a la pantalla leía la
 * colección ENTERA (una lectura por documento, por usuario, por visita) y la
 * colección solo crece con el cron diario. Ahora el resultado ya filtrado se
 * guarda TTL_CACHE_LICITACIONES_MS en la memoria de la instancia y las
 * visitas simultáneas comparten una sola lectura.
 *
 * El resultado funcional es el mismo. Lo único que cambia: un dato escrito
 * por OTRA instancia (p. ej. el cron) puede tardar hasta 60 s en verse. La
 * sincronización iniciada desde esta instancia limpia la caché al terminar.
 * Un fallo de lectura no se guarda en caché.
 */
import { adminDb } from "@/lib/firebaseAdmin";
import type { Oportunidad } from "@/lib/stores/useLicitacionesStore";

export const TTL_CACHE_LICITACIONES_MS = 60_000;

let cache: { hasta: number; docs: Oportunidad[] } | null = null;
let lecturaEnCurso: Promise<Oportunidad[]> | null = null;

/** Descarta la caché (tras sincronizar, o en pruebas). */
export function invalidarCacheLicitaciones(): void {
  cache = null;
}

/** Devuelve una copia del catálogo sin las licitaciones ficticias. */
export async function leerCatalogoLicitaciones(): Promise<Oportunidad[]> {
  if (cache && Date.now() < cache.hasta) return [...cache.docs];
  if (!lecturaEnCurso) {
    lecturaEnCurso = (async () => {
      const snapshot = await adminDb().collection("licitaciones").get();
      // Excluye las licitaciones ficticias que la antigua sincronización sin
      // ticket escribía con `_isDemoData: true`: nunca se muestran como reales.
      const docs = snapshot.docs
        .filter((doc) => doc.data()._isDemoData !== true)
        .map((doc) => doc.data() as Oportunidad);
      cache = { hasta: Date.now() + TTL_CACHE_LICITACIONES_MS, docs };
      return docs;
    })().finally(() => {
      lecturaEnCurso = null;
    });
  }
  return [...(await lecturaEnCurso)];
}

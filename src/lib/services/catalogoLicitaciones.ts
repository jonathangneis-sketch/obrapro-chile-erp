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
/**
 * Tope de licitaciones que se leen por carga: las de cierre más reciente.
 * El catálogo crece todos los días con la sincronización y nada lo poda; leerlo
 * entero en cada instancia del servidor cada minuto costaba decenas de millones
 * de lecturas al día con miles de empresas. Las que no tienen fecha de cierre
 * quedan fuera (no se pueden postular).
 */
export const MAX_LICITACIONES_CATALOGO = 1000;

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
      const snapshot = await adminDb()
        .collection("licitaciones")
        .orderBy("fechaCierre", "desc")
        .limit(MAX_LICITACIONES_CATALOGO)
        .get();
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

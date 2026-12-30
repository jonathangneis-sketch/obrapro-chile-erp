/**
 * Avance físico de las obras de una organización, calculado en el servidor y
 * guardado unos minutos para que todos sus usuarios lo compartan.
 *
 * Antes, cada vista del inicio (y cada recarga automática cada 5 minutos) leía
 * en el navegador TODAS las partidas de hasta 25 obras en ejecución: con
 * presupuestos reales de 300 a 2.000 partidas eran miles de lecturas de
 * Firestore por usuario y por vista. Ahora el resultado de cada obra se guarda
 * en `resumen_avance/{organizationId}` y se reutiliza durante TTL_AVANCE_MS:
 * una empresa con 5 personas mirando el inicio paga un solo cálculo cada
 * 10 minutos, y cada consulta cuesta una lectura del resumen.
 *
 * Seguridad: la organización sale del token (la pasa la ruta). Una obra solo
 * entra al cálculo si su documento dice `organizationId` igual al del token;
 * las que ya están en el resumen de la organización fueron comprobadas así.
 * `resumen_avance` queda cerrada al navegador (regla final de firestore.rules).
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { avancePonderado, type PartidaAvance } from "@/lib/domain/proyectos/avancePonderado";

export const COLECCION_RESUMEN_AVANCE = "resumen_avance";
/** Cuánto vale un avance ya calculado antes de volver a leer las partidas. */
export const TTL_AVANCE_MS = 10 * 60_000;
/** Igual que el tope de obras con detalle del inicio. */
export const MAX_OBRAS_AVANCE = 25;

const ID_VALIDO = /^[A-Za-z0-9_-]{1,128}$/;

interface EntradaResumen {
  avance: number | null;
  calculadoEn: number;
}

/** Deja solo ids con forma válida, sin repetidos y con tope. */
export function normalizarIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const validos = ids.filter((id): id is string => typeof id === "string" && ID_VALIDO.test(id));
  return [...new Set(validos)].slice(0, MAX_OBRAS_AVANCE);
}

/**
 * Devuelve `{ [proyectoId]: avance }` solo para las obras de la organización
 * que tienen presupuesto (las demás no aparecen, igual que antes).
 */
export async function avancesDeOrganizacion(
  organizationId: string,
  idsPedidos: unknown,
  ahora: number = Date.now(),
): Promise<Record<string, number>> {
  const ids = normalizarIds(idsPedidos);
  const salida: Record<string, number> = {};
  if (!organizationId || ids.length === 0) return salida;

  const db = adminDb();
  const refResumen = db.collection(COLECCION_RESUMEN_AVANCE).doc(organizationId);
  const resumenSnap = await refResumen.get();
  const guardadas =
    ((resumenSnap.exists ? resumenSnap.data()?.obras : undefined) as
      | Record<string, EntradaResumen>
      | undefined) ?? {};

  const porCalcular: string[] = [];
  for (const id of ids) {
    const e = guardadas[id];
    const vigente =
      e && typeof e.calculadoEn === "number" && ahora - e.calculadoEn < TTL_AVANCE_MS && ahora >= e.calculadoEn;
    if (vigente) {
      if (typeof e.avance === "number") salida[id] = e.avance;
    } else {
      porCalcular.push(id);
    }
  }
  if (porCalcular.length === 0) return salida;

  const proyectos = await db.getAll(...porCalcular.map((id) => db.collection("proyectos").doc(id)));
  const propios = proyectos
    .filter((p) => p.exists && (p.data() as { organizationId?: unknown } | undefined)?.organizationId === organizationId)
    .map((p) => p.id);

  const nuevas: Record<string, EntradaResumen> = {};
  await Promise.all(
    propios.map(async (id) => {
      const partidas = await db
        .collection(`proyectos/${id}/presupuesto_partidas`)
        .select("subtotal", "avancePct")
        .get();
      const avance = avancePonderado(partidas.docs.map((d) => d.data() as PartidaAvance));
      nuevas[id] = { avance, calculadoEn: ahora };
      if (avance !== null) salida[id] = avance;
    }),
  );

  if (Object.keys(nuevas).length > 0) {
    try {
      await refResumen.set({ organizationId, obras: nuevas }, { merge: true });
    } catch (e) {
      // Guardar el resumen es un ahorro, no un requisito: el avance ya está calculado.
      console.warn("[avanceObras] no se pudo guardar el resumen de avance", e);
    }
  }
  return salida;
}

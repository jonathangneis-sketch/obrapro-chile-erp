/**
 * ObraPro Chile — Tipos de Dominio: Activos y Flota
 *
 * ── Por qué existe este archivo (07-ago-2026) ────────────────────────────────
 * Hasta ahora el módulo de Activos no tenía tipos de dominio: cada página
 * declaraba los suyos en línea y `ActivosRepository` aceptaba genéricos
 * abiertos (`<T extends object>`, `Record<string, unknown>`). Consecuencias
 * concretas de esa falta de contrato:
 *
 *   - `activos/maquinaria/page.tsx` definía `Maquinaria` completa mientras
 *     `activos/traslados/page.tsx` definía su propia `MaquinariaLite` con un
 *     subconjunto de campos. Dos definiciones de la MISMA entidad, sin que
 *     una supiera de la otra: cambiar una no rompía la otra, solo la
 *     desincronizaba en silencio.
 *   - `saveTraslado<T extends object>(orgId, data: T)` acepta literalmente
 *     cualquier objeto. Un traslado sin `maquinariaId` compilaba sin queja.
 *
 * Esto además contradecía la regla del propio proyecto (CLAUDE.md):
 * "Tipos globales en `src/types/`".
 *
 * Los tipos de abajo son la consolidación FIEL de lo que las tres páginas ya
 * declaraban — no se inventaron campos ni se cambiaron uniones de valores.
 */

// ── Inventario (consumibles y artículos de pañol) ────────────────────────────

/**
 * Artículo de inventario a nivel de empresa (colección `activos_inventario`).
 *
 * ⚠ No confundir con `ItemBodega` (`@/types/bodega`), que es el stock de UNA
 * obra dentro de `proyectos/{id}/bodega`. Son dos inventarios distintos y
 * conviven a propósito: éste es de empresa, aquél es por proyecto. La
 * consolidación de ambos está pendiente de decisión.
 */
export interface ArticuloInventario {
  id: string;
  organizationId: string;
  codigo: string;
  descripcion: string;
  bodega: string;
  stockActual: number;
  stockMinimo: number;
  unidad: string;
}

/** Alta de artículo: el id lo asigna Firestore y la org viene del claim. */
export type ArticuloInventarioInput = Omit<
  ArticuloInventario,
  "id" | "organizationId"
>;

// ── Maquinaria y flota ───────────────────────────────────────────────────────

export type TipoMaquinaria =
  | "Vehículo Liviano"
  | "Maquinaria Pesada"
  | "Herramienta Mayor";

export type PropiedadMaquinaria = "propia" | "arrendada";

export type EstadoMaquinaria = "Operativo" | "En Taller" | "Dado de Baja";

/**
 * Máquina o vehículo de la flota (colección `activos_maquinaria`).
 *
 * A diferencia de un consumible, un activo NO se consume: se traslada entre
 * obras, se deprecia y requiere mantención. Por eso vive a nivel de empresa
 * y su vínculo con un proyecto es una ASIGNACIÓN temporal (ver `Traslado`),
 * no un campo `proyectoId` fijo.
 */
export interface Maquinaria {
  id: string;
  organizationId: string;
  patente: string;
  marcaModelo: string;
  tipo: TipoMaquinaria;
  /** Fecha ISO (YYYY-MM-DD) de la última mantención registrada. */
  ultimaMantencion: string;
  /** Fecha ISO (YYYY-MM-DD) de la próxima mantención programada. */
  proximaMantencion: string;
  estado: EstadoMaquinaria;
  /** Tarifa de arriendo/costo interno por hora (CLP neto). Opcional. */
  precioHora?: number;
  /** Ausente en las fichas anteriores a este campo: «Sin registro». */
  propiedad?: PropiedadMaquinaria;
  /** Solo arrendada: empresa que la arrienda. */
  arrendador?: string;
  /** Solo arrendada: fecha ISO (YYYY-MM-DD) de devolución. */
  fechaDevolucion?: string;
}

export type MaquinariaInput = Omit<Maquinaria, "id" | "organizationId">;

/**
 * Proyección mínima de una máquina, para selectores donde no hace falta la
 * ficha completa. Se deriva de `Maquinaria` en vez de redeclararse, para que
 * un cambio de nombre de campo rompa aquí en vez de desincronizarse.
 */
export type MaquinariaLite = Pick<
  Maquinaria,
  "id" | "patente" | "marcaModelo"
>;

// ── Traslados entre obras ────────────────────────────────────────────────────

export type EstadoTraslado = "En Tránsito" | "En Faena" | "Devuelto";

/**
 * Movimiento de una máquina hacia una obra (colección `activos_traslados`).
 *
 * ⚠ ALCANCE ACTUAL: hoy esto REGISTRA el traslado, pero no mueve el activo —
 * no existe una transacción que cambie la ubicación de la máquina, cierre la
 * asignación anterior y deje trazabilidad, como sí hace `bodegaRepository`
 * con el stock. `maquinariaLabel` y `proyectoNombre` están desnormalizados
 * para listar sin joins, siguiendo el mismo criterio que `MovimientoBodega`.
 */
export interface Traslado {
  id: string;
  organizationId: string;
  maquinariaId: string;
  /** Desnormalizado para listados (patente + marca/modelo). */
  maquinariaLabel: string;
  proyectoId: string;
  /** Desnormalizado para listados. */
  proyectoNombre: string;
  /** Fecha ISO (YYYY-MM-DD) del traslado. */
  fechaTraslado: string;
  responsable: string;
  estado: EstadoTraslado;
  observaciones: string;
}

/**
 * Opciones adicionales: `horas`, `precioHora` y `partidaId` son opcionales y
 * se usan cuando el traslado representa uso operativo que debe imputarse a
 * una `partida` en el presupuesto del proyecto.
 */
export interface TrasladoUsoExtras {
  horas?: number; // horas de operación registradas en el traslado
  precioHora?: number; // precio por hora, si se entregó desde UI
  partidaId?: string; // partida a imputar en `proyectos/{id}/presupuesto_partidas`
}

export type TrasladoInput = Omit<Traslado, "id" | "organizationId"> & TrasladoUsoExtras;
export interface UsoEquipo {
  id: string;
  partidaId: string;
  maquinariaId: string;
  horas: number;
  precioHora: number;
  monto: number;
  imputado: boolean;
  errorMessage?: string | null;
  quien?: string | null;
  creadoEn: string;
}

/**
 * Datos de propiedad que se guardan. Arrendador y devolución solo existen si es
 * arrendada: así no quedan pegados a un equipo propio.
 */
export function datosPropiedad(
  m: Pick<MaquinariaInput, "propiedad" | "arrendador" | "fechaDevolucion">,
): Pick<MaquinariaInput, "propiedad" | "arrendador" | "fechaDevolucion"> {
  const arrendada = m.propiedad === "arrendada";
  return {
    propiedad: m.propiedad,
    arrendador: arrendada ? m.arrendador?.trim() || undefined : undefined,
    fechaDevolucion: arrendada ? m.fechaDevolucion || undefined : undefined,
  };
}

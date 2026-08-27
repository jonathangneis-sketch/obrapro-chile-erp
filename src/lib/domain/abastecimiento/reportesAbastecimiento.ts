/**
 * Reportes de gasto de Abastecimiento — agregaciones puras sobre Órdenes de Compra.
 *
 * ── Por qué existe (19-ago-2026) ────────────────────────────────────────────
 * El hub de Abastecimiento responde "¿cuántas OC hay y en qué estado?", pero
 * no responde la pregunta que gerencia realmente hace: "¿en qué se está
 * gastando?". Ese vacío se llenaba históricamente exportando a Excel a mano —
 * un proceso sin trazabilidad, que cada persona hacía con su propio criterio
 * de qué OC contar como "gasto real".
 *
 * Este módulo formaliza esa agregación en un solo lugar: gasto por categoría
 * de material, por proveedor y por mes, todo calculado a partir de las
 * Órdenes de Compra que ya existen en Firestore. No hay ningún dato aquí que
 * no salga de `OrdenCompra` / `ItemOC` tal como están definidos hoy en
 * `@/types/abastecimiento`.
 *
 * ── De dónde sale "categoría de material" ───────────────────────────────────
 * `ItemOC` NO tiene un campo `categoria` propio — se verificó el tipo real
 * antes de escribir esto. Lo único que un ítem de OC trae, cuando viene del
 * catálogo maestro, es `recursoCodigo` (ej. "MAT-0001"), y ese código lo
 * genera `ResourceRepository.getNextCode` con un prefijo fijo por
 * `ResourceCategory`: MAT=Materiales, MO=Mano de Obra, EQ=Equipos,
 * SUB=Subcontratos (ver ese archivo). El prefijo antes del primer guión es
 * por lo tanto un dato real y estable, no una inferencia: se usa para
 * derivar la categoría sin tener que ir a buscar el recurso al catálogo.
 *
 * Los ítems sin `recursoCodigo` (compras puntuales fuera de catálogo, u OC
 * anteriores al 07-ago-2026 que no lo tenían) van a la categoría explícita
 * "Sin categorizar" — nunca se les asigna una categoría inventada.
 *
 * ── Por qué el desglose por categoría es NETO y el resto es CON IVA ─────────
 * `ItemOC.total` es el monto neto de la línea (cantidad × precio × (1 -
 * descuento)); el IVA (`OrdenCompra.iva`, 19% sobre el subtotal) se calcula
 * una sola vez a nivel de la OC completa, no por ítem. No existe forma
 * honesta de "repartir" el IVA de una OC entre sus categorías sin inventar
 * un supuesto que el dato no sustenta. Por eso:
 *   - Gasto por categoría se reporta en neto (suma de `item.total`).
 *   - Gasto por proveedor y evolución mensual se reportan en el monto total
 *     de la OC (`OrdenCompra.total`, con IVA incluido) — es la cifra que
 *     efectivamente se compromete/paga por esa orden.
 * Ambas cifras son reales; simplemente miden cosas distintas (línea vs.
 * documento), igual que en cualquier sistema contable.
 *
 * ── Lo que este módulo NO hace ──────────────────────────────────────────────
 * No consulta Firestore ni conoce el proyecto o la organización activa: recibe
 * la lista de `OrdenCompra` ya cargada (por `useOrdenesCompra`) y un filtro
 * opcional de fecha/estado, y devuelve agregados. Si la lista de entrada está
 * vacía, todas las funciones devuelven arreglos/objetos vacíos — nunca ceros
 * disfrazados de dato real.
 */

import type { EstadoOC, ItemOC, OrdenCompra } from "@/types/abastecimiento";

// ── Categoría de material desde el código de recurso ────────────────────────

const PREFIJO_CATEGORIA: Record<string, string> = {
  MAT: "Materiales",
  MO: "Mano de Obra",
  EQ: "Equipos",
  SUB: "Subcontratos",
};

export const SIN_CATEGORIZAR = "Sin categorizar";

/**
 * Deriva la categoría de un ítem de OC desde el prefijo de `recursoCodigo`.
 * Exportada para que la UI pueda etiquetar un ítem individual igual que lo
 * hacen los agregados de este módulo.
 */
export function categoriaDeItem(item: Pick<ItemOC, "recursoCodigo">): string {
  const codigo = item.recursoCodigo?.trim();
  if (!codigo) return SIN_CATEGORIZAR;
  const prefijo = codigo.split("-")[0]?.toUpperCase();
  return PREFIJO_CATEGORIA[prefijo] ?? SIN_CATEGORIZAR;
}

// ── Filtro de fecha / estado ─────────────────────────────────────────────────

export interface FiltroReporteOC {
  /** Inclusive. `null`/`undefined` = sin límite inferior. */
  desde?: Date | null;
  /** Inclusive (hasta el final del día indicado). `null`/`undefined` = sin límite superior. */
  hasta?: Date | null;
  /**
   * Estados a incluir. `undefined` o arreglo vacío = todos los estados
   * (comportamiento explícito, no un "default silencioso" que oculte OC).
   */
  estados?: EstadoOC[];
}

function finDelDia(d: Date): Date {
  const copia = new Date(d);
  copia.setHours(23, 59, 59, 999);
  return copia;
}

/**
 * Filtra órdenes por rango de fecha (`creadoEn`) y por estado.
 *
 * La fecha usada es `OrdenCompra.creadoEn` — es el único campo de fecha de
 * cabecera que toda OC tiene siempre poblado (`fechaEntregaEsperada` es
 * `null` con frecuencia y no representa cuándo se generó el gasto).
 */
export function filtrarOrdenesParaReporte(
  ordenes: OrdenCompra[],
  filtro: FiltroReporteOC = {},
): OrdenCompra[] {
  const { desde, hasta, estados } = filtro;
  const haySetEstados = !!estados && estados.length > 0;
  const haciaAbajo = desde ? desde.getTime() : null;
  const haciaArriba = hasta ? finDelDia(hasta).getTime() : null;

  return ordenes.filter((oc) => {
    if (haySetEstados && !estados!.includes(oc.estado)) return false;
    const t = oc.creadoEn?.getTime?.() ?? NaN;
    if (!Number.isFinite(t)) return false;
    if (haciaAbajo !== null && t < haciaAbajo) return false;
    if (haciaArriba !== null && t > haciaArriba) return false;
    return true;
  });
}

// ── Gasto por categoría de material ─────────────────────────────────────────

export interface GastoCategoria {
  categoria: string;
  /** Suma neta de `item.total` (sin IVA — ver nota de cabecera del archivo). */
  monto: number;
  cantidadItems: number;
  /** Cuántas OC distintas aportan al menos un ítem de esta categoría. */
  cantidadOC: number;
}

export function gastoPorCategoria(ordenes: OrdenCompra[]): GastoCategoria[] {
  const acc = new Map<
    string,
    { monto: number; cantidadItems: number; ocs: Set<string> }
  >();

  for (const oc of ordenes) {
    for (const item of oc.items ?? []) {
      const categoria = categoriaDeItem(item);
      const entry = acc.get(categoria) ?? {
        monto: 0,
        cantidadItems: 0,
        ocs: new Set<string>(),
      };
      entry.monto += Number.isFinite(item.total) ? item.total : 0;
      entry.cantidadItems += 1;
      entry.ocs.add(oc.id);
      acc.set(categoria, entry);
    }
  }

  return Array.from(acc.entries())
    .map(([categoria, v]) => ({
      categoria,
      monto: Math.round(v.monto),
      cantidadItems: v.cantidadItems,
      cantidadOC: v.ocs.size,
    }))
    .sort((a, b) => b.monto - a.monto);
}

// ── Gasto por proveedor ──────────────────────────────────────────────────────

export interface GastoProveedor {
  proveedorId: string;
  /** Desnormalizado desde `OrdenCompra.proveedorNombre` de la OC más reciente. */
  proveedorNombre: string;
  /** Suma de `OrdenCompra.total` (con IVA). */
  monto: number;
  cantidadOC: number;
  ticketPromedio: number;
}

export function gastoPorProveedor(ordenes: OrdenCompra[]): GastoProveedor[] {
  const acc = new Map<
    string,
    { proveedorNombre: string; monto: number; cantidadOC: number; masReciente: number }
  >();

  for (const oc of ordenes) {
    const entry = acc.get(oc.proveedorId) ?? {
      proveedorNombre: oc.proveedorNombre,
      monto: 0,
      cantidadOC: 0,
      masReciente: -Infinity,
    };
    entry.monto += Number.isFinite(oc.total) ? oc.total : 0;
    entry.cantidadOC += 1;
    const t = oc.creadoEn?.getTime?.() ?? -Infinity;
    if (t >= entry.masReciente) {
      entry.masReciente = t;
      entry.proveedorNombre = oc.proveedorNombre;
    }
    acc.set(oc.proveedorId, entry);
  }

  return Array.from(acc.entries())
    .map(([proveedorId, v]) => ({
      proveedorId,
      proveedorNombre: v.proveedorNombre,
      monto: Math.round(v.monto),
      cantidadOC: v.cantidadOC,
      ticketPromedio: v.cantidadOC > 0 ? Math.round(v.monto / v.cantidadOC) : 0,
    }))
    .sort((a, b) => b.monto - a.monto);
}

// ── Evolución mensual de gasto ───────────────────────────────────────────────

export interface GastoMensual {
  /** Clave ordenable "YYYY-MM". */
  mes: string;
  /** Etiqueta legible, ej. "ago 2026". */
  label: string;
  /** Suma de `OrdenCompra.total` (con IVA) de las OC creadas ese mes. */
  monto: number;
  cantidadOC: number;
}

const MESES_ES = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

function claveMes(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function labelMes(d: Date): string {
  return `${MESES_ES[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Evolución mensual de gasto, ordenada cronológicamente.
 *
 * Solo incluye los meses que efectivamente tienen al menos una OC — no
 * rellena meses vacíos con ceros. Un gráfico de línea con ceros inventados
 * entre dos meses reales sugiere continuidad de datos que no existe.
 */
export function gastoMensual(ordenes: OrdenCompra[]): GastoMensual[] {
  const acc = new Map<string, { fecha: Date; monto: number; cantidadOC: number }>();

  for (const oc of ordenes) {
    const fecha = oc.creadoEn;
    if (!fecha || typeof fecha.getTime !== "function" || !Number.isFinite(fecha.getTime())) {
      continue;
    }
    const clave = claveMes(fecha);
    const entry = acc.get(clave) ?? {
      fecha: new Date(fecha.getFullYear(), fecha.getMonth(), 1),
      monto: 0,
      cantidadOC: 0,
    };
    entry.monto += Number.isFinite(oc.total) ? oc.total : 0;
    entry.cantidadOC += 1;
    acc.set(clave, entry);
  }

  return Array.from(acc.entries())
    .map(([mes, v]) => ({
      mes,
      label: labelMes(v.fecha),
      monto: Math.round(v.monto),
      cantidadOC: v.cantidadOC,
    }))
    .sort((a, b) => a.mes.localeCompare(b.mes));
}

// ── Multi-moneda ─────────────────────────────────────────────────────────────

export interface ParticionMoneda {
  /** OC en CLP — la única moneda que este módulo suma directamente. */
  clp: OrdenCompra[];
  /** OC en USD o UF — excluidas de las sumas porque sumarlas junto al CLP
   *  sin una tasa de conversión real produciría un monto que parece plata
   *  pero no lo es. */
  otras: OrdenCompra[];
}

/**
 * Separa las OC en CLP de las OC en otras monedas.
 *
 * `OrdenCompra.total` no lleva conversión: una OC en UF y una en CLP tienen
 * campos `total` numéricamente incompatibles. Sumarlas igual —como hacía
 * cualquier `reduce` ingenuo— produce un "gasto total" que no es ninguna
 * moneda real. Este módulo reporta en CLP (la moneda de la enorme mayoría de
 * las OC) y dejar las demás fuera, visibles aparte, en vez de mezclarlas.
 */
export function particionarPorMoneda(ordenes: OrdenCompra[]): ParticionMoneda {
  const clp: OrdenCompra[] = [];
  const otras: OrdenCompra[] = [];
  for (const oc of ordenes) {
    if (oc.moneda === "CLP") clp.push(oc);
    else otras.push(oc);
  }
  return { clp, otras };
}

// ── Resumen combinado ────────────────────────────────────────────────────────

export interface ResumenReporteAbastecimiento {
  totalOrdenes: number;
  /** Suma de `OrdenCompra.total` (con IVA) de las OC del conjunto reportado. */
  montoTotal: number;
  ticketPromedio: number;
  porCategoria: GastoCategoria[];
  porProveedor: GastoProveedor[];
  porMes: GastoMensual[];
}

/**
 * Construye el reporte completo sobre un conjunto de OC ya filtrado
 * (típicamente el resultado de `filtrarOrdenesParaReporte`).
 */
export function construirReporteAbastecimiento(
  ordenes: OrdenCompra[],
): ResumenReporteAbastecimiento {
  const montoTotal = Math.round(
    ordenes.reduce((acc, oc) => acc + (Number.isFinite(oc.total) ? oc.total : 0), 0),
  );
  return {
    totalOrdenes: ordenes.length,
    montoTotal,
    ticketPromedio: ordenes.length > 0 ? Math.round(montoTotal / ordenes.length) : 0,
    porCategoria: gastoPorCategoria(ordenes),
    porProveedor: gastoPorProveedor(ordenes),
    porMes: gastoMensual(ordenes),
  };
}

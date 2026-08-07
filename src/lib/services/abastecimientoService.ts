/**
 * ObraPro Chile — Servicio: Abastecimiento (stateless, puro)
 */

import type {
  ItemOC,
  TotalesOC,
  EstadoOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";

// ── Cálculos OC ───────────────────────────────────────────────────────────────

export function calcularItemOC(
  cantidad: number,
  precioUnitario: number,
  descuento: number,
): number {
  return Math.round(cantidad * precioUnitario * (1 - descuento / 100));
}

export function calcularTotalesOC(items: ItemOC[]): TotalesOC {
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const iva = Math.round(subtotal * 0.19);
  return { subtotal, iva, total: subtotal + iva };
}

// ── Numeración OC ─────────────────────────────────────────────────────────────

export function generarNumeroOC(ultimo: number, year?: number): string {
  const y = year ?? new Date().getFullYear();
  return `OC-${y}-${String(ultimo).padStart(4, "0")}`;
}

// ── Validación RUT chileno (módulo 11) ────────────────────────────────────────

export function validarRUT(rut: string): boolean {
  if (!rut) return false;
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return false;
  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^\d+$/.test(cuerpo)) return false;

  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += parseInt(cuerpo[i], 10) * multiplo;
    multiplo = multiplo < 7 ? multiplo + 1 : 2;
  }
  const resto = suma % 11;
  const dvEsperado = resto === 1 ? "K" : resto === 0 ? "0" : String(11 - resto);
  return dv === dvEsperado;
}

/** Formatea RUT a 12.345.678-9 */
export function formatearRUT(rut: string): string {
  const clean = rut.replace(/[.\-\s]/g, "").toUpperCase();
  if (clean.length < 2) return rut;
  const cuerpo = clean.slice(0, -1);
  const dv = clean.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + dv;
}

// ── Permisos ──────────────────────────────────────────────────────────────────

export function puedeAprobar(rol: string): boolean {
  return rol === "owner" || rol === "editor";
}

export function puedeAnular(rol: string): boolean {
  return rol === "owner";
}

export function transicionesValidas(estado: EstadoOC, rol: string): EstadoOC[] {
  const transiciones = TRANSICIONES_OC[estado] ?? [];
  // Solo owner puede anular
  return transiciones.filter((t) => t !== "ANULADA" || puedeAnular(rol));
}

// ── Evaluación proveedor ──────────────────────────────────────────────────────

export function calcularEvaluacionProveedor(evaluaciones: number[]): number {
  if (evaluaciones.length === 0) return 0;
  const sum = evaluaciones.reduce((a, b) => a + b, 0);
  return Math.round((sum / evaluaciones.length) * 10) / 10;
}

// ── Formateo de montos ────────────────────────────────────────────────────────

export function formatearMonto(
  monto: number,
  moneda: MonedaOC = "CLP",
): string {
  if (moneda === "CLP") {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    }).format(monto);
  }
  if (moneda === "UF") {
    return `UF ${new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(monto)}`;
  }
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "USD",
  }).format(monto);
}

// ── Triggers de Cascada (Zero Double-Entry) ───────────────────────────────────

/**
 * Aprobar una Orden de Compra COMPROMETE el dinero en el presupuesto.
 *
 * ── Por qué existe (implementación real, 07-ago-2026) ───────────────────────
 * Esta función era un stub: su docstring prometía "genera la recepción en
 * Bodega e inyecta el costo comprometido en el Presupuesto Maestro", pero el
 * cuerpo solo hacía dos `console.log` y un comentario diciendo "en un entorno
 * de producción real, aquí se llama a...". El circuito Compras → Presupuesto
 * estaba abierto.
 *
 * El efecto práctico de tenerlo abierto: el presupuesto solo se enteraba del
 * gasto cuando el material llegaba FÍSICAMENTE (vía
 * `bodegaRepository.procesarRecepcionOC`, que sí es real). Si se aprobaban
 * varias OC grandes seguidas, el presupuesto seguía viéndose sano hasta que
 * llegaban todas juntas — justo el escenario que produce un sobregiro.
 *
 * ── Qué hace ────────────────────────────────────────────────────────────────
 * Acumula `costoComprometido` en cada partida (`presupuesto_partidas`) según
 * los ítems de la OC que declaran `partidaId`. Todo en un `writeBatch`: o se
 * aplica la OC completa o no se aplica nada, nunca a medias.
 *
 * `costoComprometido` es intencionalmente un campo SEPARADO de
 * `costoIncurridoTotal` (que escribe bodegaRepository al consumir material).
 * Son dos momentos distintos del dinero y no deben sumarse en el mismo campo:
 *   - comprometido = aprobado, aún no recibido  → deja de estar disponible
 *   - incurrido    = consumido en la obra       → costo real ejecutado
 * Mezclarlos haría contar el mismo peso dos veces.
 *
 * ⚠ Los ítems SIN `partidaId` no se imputan a ninguna partida (el campo es
 * opcional en `ItemOC`). Se informan en el retorno para que la UI pueda
 * advertirlo en vez de perder el dato en silencio.
 *
 * @returns Resumen de lo aplicado, para que el llamador informe al usuario.
 */
export async function procesarAprobacionCascade(
  ocId: string,
  proyectoId: string,
  totales: TotalesOC,
  items: ItemOC[],
): Promise<{
  partidasAfectadas: number;
  montoComprometido: number;
  itemsSinPartida: number;
}> {
  const { db } = await import("@/lib/firebase");
  const { doc, writeBatch, increment, serverTimestamp } = await import(
    "firebase/firestore"
  );

  // Agrupar por partida: una OC puede traer varias líneas de la misma partida.
  const porPartida = new Map<string, number>();
  let itemsSinPartida = 0;

  for (const item of items) {
    if (!item.partidaId) {
      itemsSinPartida++;
      continue;
    }
    porPartida.set(
      item.partidaId,
      (porPartida.get(item.partidaId) ?? 0) + item.total,
    );
  }

  if (porPartida.size === 0) {
    return {
      partidasAfectadas: 0,
      montoComprometido: 0,
      itemsSinPartida,
    };
  }

  const batch = writeBatch(db);
  let montoComprometido = 0;

  for (const [partidaId, monto] of porPartida) {
    batch.update(
      doc(db, "proyectos", proyectoId, "presupuesto_partidas", partidaId),
      {
        costoComprometido: increment(monto),
        actualizadoEn: serverTimestamp(),
      },
    );
    montoComprometido += monto;
  }

  // Marca en la OC que su compromiso ya fue aplicado. Sirve de guardia de
  // idempotencia para el llamador: reaprobar no debe comprometer dos veces.
  batch.update(doc(db, "ordenes_compra", ocId), {
    compromisoAplicado: true,
    compromisoAplicadoEn: serverTimestamp(),
    montoComprometido,
  });

  await batch.commit();

  return {
    partidasAfectadas: porPartida.size,
    montoComprometido,
    itemsSinPartida,
  };
}

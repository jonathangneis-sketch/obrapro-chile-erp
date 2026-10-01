/**
 * ObraPro Chile — Servicio: Abastecimiento (stateless, puro)
 */

import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import type {
  ItemOC,
  TotalesOC,
  EstadoOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";

// ── Cálculos OC ───────────────────────────────────────────────────────────────

/**
 * Decimales con que se redondea un monto según la moneda de la OC.
 * CLP no tiene centavos; UF y USD sí (2 decimales). Antes todo se redondeaba a
 * entero, así que una OC en UF con ítem de UF 0,45 quedaba en 0 o 1.
 */
export function decimalesMoneda(moneda: MonedaOC = "CLP"): number {
  return moneda === "CLP" ? 0 : 2;
}

/** Redondea `n` a los decimales de la moneda (evita errores binarios como 1.005). */
export function redondearMoneda(n: number, moneda: MonedaOC = "CLP"): number {
  const factor = 10 ** decimalesMoneda(moneda);
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function calcularItemOC(
  cantidad: number,
  precioUnitario: number,
  descuento: number,
  moneda: MonedaOC = "CLP",
): number {
  const desc = Number.isFinite(descuento) ? Math.min(100, Math.max(0, descuento)) : 0;
  return redondearMoneda(cantidad * precioUnitario * (1 - desc / 100), moneda);
}

export function calcularTotalesOC(
  items: ItemOC[],
  moneda: MonedaOC = "CLP",
): TotalesOC {
  const subtotal = redondearMoneda(
    items.reduce((sum, i) => sum + i.total, 0),
    moneda,
  );
  const iva = redondearMoneda(subtotal * IVA_TASA, moneda);
  return { subtotal, iva, total: redondearMoneda(subtotal + iva, moneda) };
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
 * ── Dual-Write (FASE A de la migración Cost Ledger) ─────────────────────────
 * Esta función ahora ejecuta dos escrituras coordinadas:
 *
 * 1. COST LEDGER — crea CostLedgerEntry{tipo:COMPROMETIDO} por cada partida
 *    afectada. Operación idempotente: si ya existe la clave, no duplica.
 *    Fuente de verdad financiera trazable.
 *
 * 2. ROLLUP LEGACY — actualiza costoComprometido en presupuesto_partidas.
 *    Mantiene compatibilidad con las vistas actuales que leen ese campo.
 *    Se eliminará en Fase D de la migración cuando las vistas lean el Ledger.
 *
 * El batch de rollup solo se ejecuta si el Ledger se creó exitosamente (no
 * si fue deduplicado). Esto garantiza que no haya actualizaciones legacy
 * huérfanas sin su correspondiente entrada en el Ledger.
 *
 * ── Items sin partidaId ──────────────────────────────────────────────────────
 * Los ítems SIN partidaId NO se comprometen en el Ledger ni en el rollup.
 * Se informan en el retorno para que el llamador pueda advertir al usuario.
 * No se usa ningún string mágico (NO "mo_general", NO "gastos_generales").
 *
 * @returns Resumen de lo aplicado.
 */
export async function procesarAprobacionCascade(
  ocId: string,
  ocNumero: string,
  proyectoId: string,
  orgId: string,
  totales: TotalesOC,
  items: ItemOC[],
  creadoPor: string,
): Promise<{
  partidasAfectadas: number;
  montoComprometido: number;
  itemsSinPartida: number;
  ledgerResults: Array<{ status: string; partidaId: string; monto: number }>;
}> {
  const { CostLedgerApplicationService } = await import(
    "@/lib/finance/application/CostLedgerApplicationService"
  );
  const { FirestoreCostLedgerRepository } = await import(
    "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository"
  );
  const { db } = await import("@/lib/firebase");
  const { doc, writeBatch, increment, serverTimestamp } = await import(
    "firebase/firestore"
  );

  const repo = new FirestoreCostLedgerRepository();
  const appService = new CostLedgerApplicationService(repo);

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
      ledgerResults: [],
    };
  }

  const fechaHoy = new Date().toISOString().split("T")[0];
  const imputaciones = Array.from(porPartida.entries()).map(([partidaId, monto]) => ({
    partidaId,
    monto,
  }));

  // ── PASO 1: Escribir al Cost Ledger (fuente de verdad) ────────────────────
  const ledgerResults = await appService.recordCommittedCost({
    orgId,
    obraId: proyectoId,
    ocId,
    ocNumero,
    monto: totales.subtotal, // monto neto sin IVA
    imputaciones,
    fecha: fechaHoy,
    creadoPor,
  });

  // ── PASO 2: Dual-write legacy rollup (compatibilidad backward) ─────────────
  // Solo actualizar partidas cuya entrada del Ledger fue CREATED (no deduplicada).
  // Esto evita que el rollup se doble si la OC se aprueba dos veces.
  const batch = writeBatch(db);
  let montoComprometido = 0;
  const partidasActualizadas = new Set<string>();

  for (let i = 0; i < ledgerResults.length; i++) {
    const resultado = ledgerResults[i];
    const imputacion = imputaciones[i];

    if (resultado.status === "CREATED") {
      batch.update(
        doc(db, "proyectos", proyectoId, "presupuesto_partidas", imputacion.partidaId),
        {
          costoComprometido: increment(imputacion.monto),
          actualizadoEn: serverTimestamp(),
        },
      );
      montoComprometido += imputacion.monto;
      partidasActualizadas.add(imputacion.partidaId);
    }
  }

  // Marca en la OC que su compromiso fue aplicado (guarda de idempotencia legacy).
  if (montoComprometido > 0) {
    batch.update(doc(db, "ordenes_compra", ocId), {
      compromisoAplicado: true,
      compromisoAplicadoEn: serverTimestamp(),
      montoComprometido,
    });
    await batch.commit();
  }

  return {
    partidasAfectadas: partidasActualizadas.size,
    montoComprometido,
    itemsSinPartida,
    ledgerResults: imputaciones.map((imp, i) => ({
      status: ledgerResults[i]?.status ?? "UNKNOWN",
      partidaId: imp.partidaId,
      monto: imp.monto,
    })),
  };
}

/**
 * Reversa el compromiso financiero de una OC anulada.
 * Crea entradas negativas en el Ledger y restaura el rollup legacy.
 */
export async function reversarCompromiso(
  ocId: string,
  proyectoId: string,
  orgId: string,
  reversadoPor: string,
): Promise<{ revertidas: number; montoReversado: number }> {
  const { FirestoreCostLedgerRepository } = await import(
    "@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository"
  );
  const { CostLedgerApplicationService } = await import(
    "@/lib/finance/application/CostLedgerApplicationService"
  );
  const { CostEntryType, CostEntryOriginType } = await import(
    "@/lib/finance/domain/enums/CostLedgerTypes"
  );
  const { db } = await import("@/lib/firebase");
  const { doc, writeBatch, increment, serverTimestamp, getDocs, query, collection, where } =
    await import("firebase/firestore");

  const repo = new FirestoreCostLedgerRepository();
  const appService = new CostLedgerApplicationService(repo);

  // Buscar entradas COMPROMETIDO de esta OC en el Ledger
  const q = query(
    collection(db, "organizaciones", orgId, "cost_ledger"),
    where("origenId", "==", ocId),
    where("origenTipo", "==", CostEntryOriginType.OC),
    where("tipo", "==", CostEntryType.COMPROMETIDO),
  );
  const snap = await getDocs(q);

  if (snap.empty) {
    return { revertidas: 0, montoReversado: 0 };
  }

  const batch = writeBatch(db);
  let montoReversado = 0;

  for (const docSnap of snap.docs) {
    const entryData = docSnap.data() as { id: string; partidaId?: string; monto: number };

    // Crear reversa en el Ledger
    await appService.reverseEntry({
      orgId,
      entryId: entryData.id,
      reversadoPor,
    });

    // Rollup legacy: deshacer el increment
    if (entryData.partidaId) {
      batch.update(
        doc(db, "proyectos", proyectoId, "presupuesto_partidas", entryData.partidaId),
        {
          costoComprometido: increment(-entryData.monto),
          actualizadoEn: serverTimestamp(),
        },
      );
      montoReversado += entryData.monto;
    }
  }

  await batch.commit();

  return {
    revertidas: snap.size,
    montoReversado,
  };
}




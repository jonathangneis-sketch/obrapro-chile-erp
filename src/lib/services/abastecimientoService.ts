/**
 * ObraPro Chile — Servicio: Abastecimiento (stateless, puro)
 */

import { formatMoneda } from "@/lib/formato";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import type {
  ItemOC,
  TotalesOC,
  EstadoOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { TRANSICIONES_OC } from "@/types/abastecimiento";
import { esRutValido, formatearRut as formatearRutCanonico } from "@/lib/rut";
import { fechaISOChile } from "@/lib/utils/fechaChile";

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
  const desc = Number.isFinite(descuento)
    ? Math.min(100, Math.max(0, descuento))
    : 0;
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
//
// Delegado a `@/lib/rut` (fuente única, 2026-10-21). Antes era una copia más del
// módulo 11 con su propia regla; ahora hay una sola en todo el ERP.

export function validarRUT(rut: string): boolean {
  return esRutValido(rut);
}

/** Formatea RUT a 12.345.678-9 */
export function formatearRUT(rut: string): string {
  return formatearRutCanonico(rut);
}

// ── Permisos ──────────────────────────────────────────────────────────────────

export function puedeAprobar(rol: string): boolean {
  return rol === "owner" || rol === "editor";
}

/** OC que esperan aprobación (listado, centro de abastecimiento e inicio). */
export function contarOcPorAprobar(ordenes: { estado: EstadoOC }[]): number {
  return ordenes.filter((o) => o.estado === "PENDIENTE_APROBACION").length;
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
  return formatMoneda(monto, moneda);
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
  /** Partidas referenciadas por la OC que ya no existen en el presupuesto (no se comprometieron). */
  partidasInexistentes: string[];
  advertencias: string[];
}> {
  const { CostLedgerApplicationService } =
    await import("@/lib/finance/application/CostLedgerApplicationService");
  const { FirestoreCostLedgerRepository } =
    await import("@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository");
  const { db } = await import("@/lib/firebase");
  const { doc, getDoc, runTransaction, increment, serverTimestamp } =
    await import("firebase/firestore");

  const repo = new FirestoreCostLedgerRepository();
  const appService = new CostLedgerApplicationService(repo);
  const partidaRef = (partidaId: string) =>
    doc(db, "proyectos", proyectoId, "presupuesto_partidas", partidaId);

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
      partidasInexistentes: [],
      advertencias: [],
    };
  }

  // Partidas referenciadas: si una ya no existe (se borró del presupuesto), no
  // se compromete (y se avisa), igual que la recepción en bodega. Antes se
  // escribía el COMPROMETIDO en el Ledger y luego el `tx.update` sobre la
  // partida inexistente fallaba con NOT_FOUND: quedaba un compromiso fantasma
  // en el Ledger y la OC trabada sin poder aprobarse (30-dic-2026).
  const partidasInexistentes: string[] = [];
  for (const partidaId of Array.from(porPartida.keys())) {
    const ps = await getDoc(partidaRef(partidaId));
    if (!ps.exists()) {
      partidasInexistentes.push(partidaId);
      porPartida.delete(partidaId);
    }
  }
  const advertencias = partidasInexistentes.map(
    (pid) =>
      `La partida ${pid} de la OC ${ocNumero} ya no existe en el presupuesto; no se comprometió su costo.`,
  );
  if (advertencias.length > 0) {
    console.warn("[procesarAprobacionCascade]", advertencias.join(" "));
  }

  if (porPartida.size === 0) {
    return {
      partidasAfectadas: 0,
      montoComprometido: 0,
      itemsSinPartida,
      ledgerResults: [],
      partidasInexistentes,
      advertencias,
    };
  }

  const fechaHoy = fechaISOChile();
  const imputaciones = Array.from(porPartida.entries()).map(
    ([partidaId, monto]) => ({
      partidaId,
      monto,
    }),
  );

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

  // ── PASO 2: Dual-write legacy rollup (idempotente por marca en la OC) ──────
  // Ledger y rollup no pueden compartir transacción (el repo del Ledger usa su
  // propia). Si el paso 2 falló en un intento previo, el reintento ve el Ledger
  // como DEDUPLICATED: la marca `compromisoAplicado` de la OC decide si el
  // rollup ya se aplicó. Rollup + marca se escriben en UNA transacción
  // (lectura de la marca + increments), así que nunca hay doble conteo ni
  // aplicación parcial, ni siquiera con aprobaciones concurrentes.
  const aplicables = imputaciones.filter((_, i) => {
    const st = ledgerResults[i]?.status;
    return st === "CREATED" || st === "DEDUPLICATED";
  });
  let montoComprometido = 0;
  const partidasActualizadas = new Set<string>();

  if (aplicables.length > 0) {
    const ocRef = doc(db, "ordenes_compra", ocId);
    await runTransaction(db, async (tx) => {
      const ocSnap = await tx.get(ocRef);
      if (ocSnap.exists() && ocSnap.data()?.compromisoAplicado === true) return;
      // Todas las lecturas antes de cualquier escritura (regla de Firestore):
      // se relee cada partida por si se borró entre la verificación previa y
      // esta transacción; una inexistente se omite en vez de abortar con NOT_FOUND.
      const existe = new Map<string, boolean>();
      for (const imp of aplicables) {
        const ps = await tx.get(partidaRef(imp.partidaId));
        existe.set(imp.partidaId, ps.exists());
      }
      let monto = 0;
      const partidas = new Set<string>();
      for (const imp of aplicables) {
        if (!existe.get(imp.partidaId)) continue;
        tx.update(partidaRef(imp.partidaId), {
          costoComprometido: increment(imp.monto),
          actualizadoEn: serverTimestamp(),
        });
        monto += imp.monto;
        partidas.add(imp.partidaId);
      }
      tx.update(ocRef, {
        compromisoAplicado: true,
        compromisoAplicadoEn: serverTimestamp(),
        montoComprometido: monto,
      });
      // Se asigna solo tras armar todo: si la transacción reintenta, se recalcula.
      montoComprometido = monto;
      partidasActualizadas.clear();
      partidas.forEach((p) => partidasActualizadas.add(p));
    });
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
    partidasInexistentes,
    advertencias,
  };
}

/**
 * Reversa el compromiso financiero de una OC anulada: entradas negativas en el
 * Ledger y rollup legacy. Solo se devuelve el SALDO: lo ya recibido lo liberó
 * la recepción (COMPROMETIDO -1). Devolver el total dejaba el comprometido en
 * negativo (OC de $10M con $4M recibidos → -$4M) e inflaba lo disponible.
 */
export async function reversarCompromiso(
  ocId: string,
  ocNumero: string,
  proyectoId: string,
  orgId: string,
  reversadoPor: string,
): Promise<{ revertidas: number; montoReversado: number }> {
  const { FirestoreCostLedgerRepository } =
    await import("@/lib/finance/infrastructure/repositories/FirestoreCostLedgerRepository");
  const { CostLedgerApplicationService } =
    await import("@/lib/finance/application/CostLedgerApplicationService");
  const { CostEntryType, CostEntryOriginType } =
    await import("@/lib/finance/domain/enums/CostLedgerTypes");
  const { db } = await import("@/lib/firebase");
  const {
    doc,
    runTransaction,
    increment,
    serverTimestamp,
    getDocs,
    query,
    collection,
    where,
  } = await import("firebase/firestore");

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

  // Lo que las recepciones de esta OC ya liberaron, por partida.
  const recepciones = await getDocs(
    query(
      collection(db, "organizaciones", orgId, "cost_ledger"),
      where("obraId", "==", proyectoId),
      where("origenTipo", "==", CostEntryOriginType.RECEPCION),
      where("origenNumero", "==", ocNumero),
      where("tipo", "==", CostEntryType.COMPROMETIDO),
    ),
  );
  const liberado = new Map<string, number>();
  for (const d of recepciones.docs) {
    const r = d.data() as { partidaId?: string; monto: number };
    if (r.partidaId) liberado.set(r.partidaId, (liberado.get(r.partidaId) ?? 0) + r.monto);
  }

  // PASO 1: reversas en el Ledger (idempotentes: una entrada ya reversada
  // devuelve ERROR/DEDUPLICATED y se ignora; el reintento continúa).
  const entradas = snap.docs
    .map((d) => d.data() as { id: string; partidaId?: string; monto: number })
    .filter((e) => !!e.id)
    .map((e) => ({ ...e, monto: Math.max(0, e.monto - (liberado.get(e.partidaId ?? "") ?? 0)) }))
    .filter((e) => e.monto > 0);
  for (const e of entradas) {
    await appService.reverseEntry({ orgId, entryId: e.id, reversadoPor, monto: e.monto });
  }

  // PASO 2: rollup legacy en UNA transacción guardada por marca en la OC.
  // - `compromisoReversado`: el rollup ya se deshizo (reintento tras fallo).
  // - sin `compromisoAplicado`: el rollup nunca se sumó, no hay qué restar.
  const ocRef = doc(db, "ordenes_compra", ocId);
  let montoReversado = 0;
  await runTransaction(db, async (tx) => {
    const ocSnap = await tx.get(ocRef);
    const oc = ocSnap.exists() ? ocSnap.data() : undefined;
    if (oc?.compromisoReversado === true) {
      montoReversado = 0;
      return;
    }
    // Lecturas antes de escribir: una partida borrada del presupuesto no tiene
    // rollup que restaurar, y un `tx.update` sobre ella abortaría la anulación
    // con NOT_FOUND.
    const partidaExiste = new Map<string, boolean>();
    if (!oc || oc.compromisoAplicado === true) {
      for (const e of entradas) {
        if (!e.partidaId || partidaExiste.has(e.partidaId)) continue;
        const ps = await tx.get(
          doc(db, "proyectos", proyectoId, "presupuesto_partidas", e.partidaId),
        );
        partidaExiste.set(e.partidaId, ps.exists());
      }
    }
    let monto = 0;
    if (!oc || oc.compromisoAplicado === true) {
      for (const e of entradas) {
        if (!e.partidaId || !partidaExiste.get(e.partidaId)) continue;
        tx.update(
          doc(db, "proyectos", proyectoId, "presupuesto_partidas", e.partidaId),
          {
            costoComprometido: increment(-e.monto),
            actualizadoEn: serverTimestamp(),
          },
        );
        monto += e.monto;
      }
    }
    if (ocSnap.exists()) {
      tx.update(ocRef, {
        compromisoReversado: true,
        compromisoReversadoEn: serverTimestamp(),
      });
    }
    montoReversado = monto;
  });

  return {
    revertidas: entradas.length,
    montoReversado,
  };
}

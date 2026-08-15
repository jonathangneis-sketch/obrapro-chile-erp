/**
 * ObraPro Chile — Cost Ledger · Firestore Repository
 *
 * Implementación de producción de ICostLedgerRepository.
 * Colección: organizaciones/{orgId}/cost_ledger/{entryId}
 *
 * ── Idempotencia ─────────────────────────────────────────────────────────────
 * Implementada via transacción Firestore:
 *   1. getDoc por idempotencyKey en índice de idempotencyKey
 *   2. Si existe → retorna false sin crear
 *   3. Si no existe → crea en la misma transacción
 *
 * ── Tenant Isolation ────────────────────────────────────────────────────────
 * La colección está anidada bajo organizaciones/{orgId}/.
 * Las Firestore Rules garantizan que solo miembros del orgId pueden acceder.
 *
 * ── Inmutabilidad ────────────────────────────────────────────────────────────
 * Las entradas NO se modifican. La única excepción es markAsReversed() que
 * agrega el campo reversadoEn/reversadoPor a la entrada original.
 * Las Firestore Rules deben restringir el update solo a ese campo.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  runTransaction,
  updateDoc,
  serverTimestamp,
  Timestamp,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  ICostLedgerRepository,
  CostLedgerQueryOptions,
  PartidaCostSummary,
  ObraCostSummary,
} from '../../domain/repositories/CostLedgerRepository';
import { CostLedgerEntry, CostLedgerEntryProps, MOContext, CostRollupSnapshot } from '../../domain/entities/CostLedgerEntry';
import { IdempotencyKey } from '../../domain/value-objects/IdempotencyKey';
import { Money } from '../../domain/value-objects/Money';
import {
  CostEntryType,
  CostEntryCategory,
  CostEntryOriginType,
} from '../../domain/enums/CostLedgerTypes';

// ── Helpers de ruta ──────────────────────────────────────────────────────────

function ledgerCol(orgId: string) {
  return collection(db, 'organizaciones', orgId, 'cost_ledger');
}

function ledgerDoc(orgId: string, entryId: string) {
  return doc(db, 'organizaciones', orgId, 'cost_ledger', entryId);
}

// ── Serialización ─────────────────────────────────────────────────────────────

function toFirestore(entry: CostLedgerEntry): Record<string, unknown> {
  return {
    id: entry.id,
    orgId: entry.orgId,
    obraId: entry.obraId,
    partidaId: entry.partidaId ?? null,
    tipo: entry.tipo,
    categoria: entry.categoria,
    monto: entry.monto.amount,
    moneda: entry.monto.currency,
    signo: entry.signo,
    origenTipo: entry.origenTipo,
    origenId: entry.origenId,
    origenNumero: entry.origenNumero ?? null,
    fecha: entry.fecha,
    creadoEn: serverTimestamp(),
    creadoPor: entry.creadoPor,
    idempotencyKey: entry.idempotencyKey.value,
    moContext: entry.moContext ?? null,
    reversaDe: entry.reversaDe ?? null,
    reversadoEn: entry.reversadoEn ?? null,
    reversadoPor: entry.reversadoPor ?? null,
    rollupSnapshot: entry.rollupSnapshot ?? null,
  };
}

function fromFirestore(data: Record<string, unknown>): CostLedgerEntry {
  const toDate = (v: unknown): Date => {
    if (v instanceof Timestamp) return v.toDate();
    if (v instanceof Date) return v;
    return new Date(v as string);
  };

  const props: CostLedgerEntryProps = {
    id: data.id as string,
    orgId: data.orgId as string,
    obraId: data.obraId as string,
    partidaId: (data.partidaId as string | null) ?? undefined,
    tipo: data.tipo as CostEntryType,
    categoria: data.categoria as CostEntryCategory,
    monto: new Money(data.monto as number, (data.moneda as 'CLP' | 'UF' | 'USD') ?? 'CLP'),
    signo: data.signo as 1 | -1,
    origenTipo: data.origenTipo as CostEntryOriginType,
    origenId: data.origenId as string,
    origenNumero: (data.origenNumero as string | null) ?? undefined,
    fecha: data.fecha as string,
    creadoEn: toDate(data.creadoEn),
    creadoPor: data.creadoPor as string,
    idempotencyKey: new IdempotencyKey(data.idempotencyKey as string),
    moContext: (data.moContext as MOContext | null) ?? undefined,
    reversaDe: (data.reversaDe as string | null) ?? undefined,
    reversadoEn: data.reversadoEn ? toDate(data.reversadoEn) : undefined,
    reversadoPor: (data.reversadoPor as string | null) ?? undefined,
    rollupSnapshot: (data.rollupSnapshot as CostRollupSnapshot | null) ?? undefined,
  };

  return CostLedgerEntry.create(props);
}

// ── Repository ────────────────────────────────────────────────────────────────

export class FirestoreCostLedgerRepository implements ICostLedgerRepository {

  async save(entry: CostLedgerEntry): Promise<boolean> {
    const docRef = ledgerDoc(entry.orgId, entry.id);
    const keyStr = entry.idempotencyKey.value;

    // Guardia de idempotencia via transacción
    try {
      let created = false;
      await runTransaction(db, async (tx) => {
        // Buscar por idempotencyKey en la colección
        // Nota: en producción esto requiere un índice en idempotencyKey
        const keyQuery = query(
          ledgerCol(entry.orgId),
          where('idempotencyKey', '==', keyStr),
          limit(1),
        );
        const keySnap = await getDocs(keyQuery);

        if (!keySnap.empty) {
          // Ya existe — no crear
          created = false;
          return;
        }

        // No existe — crear en la misma transacción
        tx.set(docRef, toFirestore(entry));
        created = true;
      });
      return created;
    } catch (error) {
      // Si la transacción falla, propagar el error
      console.error(`[FirestoreCostLedgerRepository] Error al guardar entrada ${entry.id}:`, error);
      throw error;
    }
  }

  async findByIdempotencyKey(key: IdempotencyKey, orgId: string): Promise<CostLedgerEntry | null> {
    const q = query(
      ledgerCol(orgId),
      where('idempotencyKey', '==', key.value),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return fromFirestore(snap.docs[0].data() as Record<string, unknown>);
  }

  async findById(id: string, orgId: string): Promise<CostLedgerEntry | null> {
    const snap = await getDoc(ledgerDoc(orgId, id));
    if (!snap.exists()) return null;
    return fromFirestore(snap.data() as Record<string, unknown>);
  }

  async list(options: CostLedgerQueryOptions): Promise<CostLedgerEntry[]> {
    const constraints: Parameters<typeof query>[1][] = [
      where('obraId', '==', options.obraId),
    ];

    if (options.partidaId) {
      constraints.push(where('partidaId', '==', options.partidaId));
    }
    if (options.tipo) {
      constraints.push(where('tipo', '==', options.tipo));
    }
    if (options.categoria) {
      constraints.push(where('categoria', '==', options.categoria));
    }
    if (options.fechaDesde) {
      constraints.push(where('fecha', '>=', options.fechaDesde));
    }
    if (options.fechaHasta) {
      constraints.push(where('fecha', '<=', options.fechaHasta));
    }

    constraints.push(orderBy('fecha', 'desc'));

    const q = query(ledgerCol(options.orgId), ...constraints);
    const snap = await getDocs(q);

    let entries = snap.docs.map(d => fromFirestore(d.data() as Record<string, unknown>));

    if (!options.incluirReversas) {
      entries = entries.filter(e => !e.isReversa);
    }

    return entries;
  }

  async markAsReversed(
    entryId: string,
    orgId: string,
    reversadoPor: string,
    reversadoEn: Date,
  ): Promise<void> {
    await updateDoc(ledgerDoc(orgId, entryId), {
      reversadoEn: Timestamp.fromDate(reversadoEn),
      reversadoPor,
    });
  }

  async getObraCostSummary(obraId: string, orgId: string): Promise<ObraCostSummary> {
    const entries = await this.list({ obraId, orgId, incluirReversas: true });

    let comprometido = 0;
    let incurrido = 0;
    let pagado = 0;
    const porPartidaMap = new Map<string, PartidaCostSummary>();
    const porCategoria: Record<string, number> = {};

    for (const e of entries) {
      const neto = e.montoNeto;

      if (e.tipo === CostEntryType.COMPROMETIDO) comprometido += neto;
      if (e.tipo === CostEntryType.INCURRIDO) incurrido += neto;
      if (e.tipo === CostEntryType.PAGADO) pagado += neto;

      if (e.partidaId) {
        const prev = porPartidaMap.get(e.partidaId) ?? {
          obraId, orgId, partidaId: e.partidaId,
          comprometido: 0, incurrido: 0, pagado: 0, totalUsado: 0,
        };
        if (e.tipo === CostEntryType.COMPROMETIDO) prev.comprometido += neto;
        if (e.tipo === CostEntryType.INCURRIDO) prev.incurrido += neto;
        if (e.tipo === CostEntryType.PAGADO) prev.pagado += neto;
        prev.totalUsado = prev.comprometido + prev.incurrido;
        porPartidaMap.set(e.partidaId, prev);
      }

      const catKey = e.categoria as string;
      porCategoria[catKey] = (porCategoria[catKey] ?? 0) + neto;
    }

    return {
      obraId, orgId, comprometido, incurrido, pagado,
      totalUsado: comprometido + incurrido,
      porPartida: Array.from(porPartidaMap.values()),
      porCategoria,
    };
  }

  async getPartidaCostSummary(obraId: string, orgId: string, partidaId: string): Promise<PartidaCostSummary> {
    const entries = await this.list({ obraId, orgId, partidaId, incluirReversas: true });

    let comprometido = 0;
    let incurrido = 0;
    let pagado = 0;

    for (const e of entries) {
      const neto = e.montoNeto;
      if (e.tipo === CostEntryType.COMPROMETIDO) comprometido += neto;
      if (e.tipo === CostEntryType.INCURRIDO) incurrido += neto;
      if (e.tipo === CostEntryType.PAGADO) pagado += neto;
    }

    return { obraId, orgId, partidaId, comprometido, incurrido, pagado, totalUsado: comprometido + incurrido };
  }
}

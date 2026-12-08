/**
 * ObraPro Chile — Cost Ledger · InMemoryCostLedgerRepository
 *
 * Implementación en memoria para tests. No escribe a Firestore.
 * Implementa idempotencia y todas las queries del contrato.
 */
import { ICostLedgerRepository, CostLedgerQueryOptions, PartidaCostSummary, ObraCostSummary } from '../../domain/repositories/CostLedgerRepository';
import { CostLedgerEntry } from '../../domain/entities/CostLedgerEntry';
import { IdempotencyKey } from '../../domain/value-objects/IdempotencyKey';
import { CostEntryType } from '../../domain/enums/CostLedgerTypes';

export class InMemoryCostLedgerRepository implements ICostLedgerRepository {
  private entries: Map<string, CostLedgerEntry> = new Map();
  /** Índice secundario por idempotencyKey */
  private byIdempotencyKey: Map<string, CostLedgerEntry> = new Map();

  async save(entry: CostLedgerEntry): Promise<boolean> {
    const keyStr = entry.idempotencyKey.value;

    // Guardia de idempotencia
    if (this.byIdempotencyKey.has(keyStr)) {
      return false; // Ya existe — no duplicar
    }

    this.entries.set(entry.id, entry);
    this.byIdempotencyKey.set(keyStr, entry);
    return true;
  }

  async findByIdempotencyKey(key: IdempotencyKey, _orgId: string): Promise<CostLedgerEntry | null> {
    void _orgId;
    return this.byIdempotencyKey.get(key.value) ?? null;
  }

  async findById(id: string, _orgId: string): Promise<CostLedgerEntry | null> {
    void _orgId;
    return this.entries.get(id) ?? null;
  }

  async list(options: CostLedgerQueryOptions): Promise<CostLedgerEntry[]> {
    return Array.from(this.entries.values()).filter(e => {
      if (e.orgId !== options.orgId) return false;
      if (e.obraId !== options.obraId) return false;
      if (options.partidaId && e.partidaId !== options.partidaId) return false;
      if (options.tipo && e.tipo !== options.tipo) return false;
      if (options.categoria && e.categoria !== options.categoria) return false;
      if (options.fechaDesde && e.fecha < options.fechaDesde) return false;
      if (options.fechaHasta && e.fecha > options.fechaHasta) return false;
      if (!options.incluirReversas && e.isReversa) return false;
      return true;
    });
  }

  async markAsReversed(entryId: string, _orgId: string, reversadoPor: string, reversadoEn: Date): Promise<void> {
    // En memoria no podemos mutar la entidad (es inmutable), pero podemos registrarlo como log
    // En producción este campo se escribe directamente en Firestore
    console.log(`[InMemoryCostLedgerRepo] Entrada ${entryId} marcada como reversada por ${reversadoPor} en ${reversadoEn.toISOString()}`);
  }

  async getObraCostSummary(obraId: string, orgId: string): Promise<ObraCostSummary> {
    const allEntries = await this.list({ obraId, orgId, incluirReversas: true });

    let comprometido = 0;
    let incurrido = 0;
    let pagado = 0;
    const porPartidaMap = new Map<string, PartidaCostSummary>();
    const porCategoria: Record<string, number> = {};

    for (const e of allEntries) {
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
      obraId,
      orgId,
      comprometido,
      incurrido,
      pagado,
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

  /** Utilidad de tests: total de entradas almacenadas */
  get size(): number {
    return this.entries.size;
  }

  /** Utilidad de tests: limpia todo */
  clear(): void {
    this.entries.clear();
    this.byIdempotencyKey.clear();
  }
}

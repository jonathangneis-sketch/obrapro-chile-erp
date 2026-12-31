/**
 * ObraPro Chile — Cost Ledger · Application Service
 *
 * Capa de aplicación que orquesta todos los movimientos financieros.
 * NINGÚN módulo (abastecimiento, bodega, RRHH, activos, finanzas) debe
 * escribir directamente al Ledger — deben pasar por aquí.
 *
 * ── Responsabilidades ────────────────────────────────────────────────────────
 * 1. Validar los parámetros de negocio
 * 2. Construir el CostLedgerEntry con la IdempotencyKey correcta
 * 3. Detectar duplicados (deduplicación por idempotencyKey)
 * 4. Persistir via repositorio
 * 5. Retornar resultado explícito (creado | deduplicado | error)
 *
 * ── NO hace ──────────────────────────────────────────────────────────────────
 * - NO decide si un gasto es válido (eso es dominio del módulo que llama)
 * - NO escribe directamente a Firestore (usa el repositorio)
 * - NO inventa datos (si no hay partidaId, lo dice — no usa strings mágicos)
 */
import { ICostLedgerRepository } from '../domain/repositories/CostLedgerRepository';
import { CostLedgerEntry, MOContext, CostRollupSnapshot } from '../domain/entities/CostLedgerEntry';
import { IdempotencyKey } from '../domain/value-objects/IdempotencyKey';
import { Money } from '../domain/value-objects/Money';
import {
  CostEntryType,
  CostEntryCategory,
  CostEntryOriginType,
} from '../domain/enums/CostLedgerTypes';

// ── Tipos de retorno ──────────────────────────────────────────────────────────

export type LedgerOperationStatus = 'CREATED' | 'DEDUPLICATED' | 'ERROR';

export interface LedgerOperationResult {
  status: LedgerOperationStatus;
  entryId?: string;
  idempotencyKey: string;
  /** Presente cuando status='DEDUPLICATED' — ID de la entrada existente */
  existingEntryId?: string;
  reason?: string;
}

// ── Parámetros de operación ───────────────────────────────────────────────────

export interface RecordCommittedCostParams {
  orgId: string;
  obraId: string;
  /** ID del documento origen (OC) */
  ocId: string;
  /** Número legible de la OC */
  ocNumero?: string;
  /** Monto comprometido en CLP */
  monto: number;
  moneda?: 'CLP' | 'UF' | 'USD';
  /**
   * Imputación por partida. Cada ítem comprometido debe imputarse a una partida.
   * Si un ítem no tiene partidaId, no puede ser comprometido hasta que se asigne.
   */
  imputaciones: Array<{
    partidaId: string;
    monto: number;
  }>;
  fecha: string;
  creadoPor: string;
  rollupSnapshot?: CostRollupSnapshot;
}

export interface RecordActualCostParams {
  orgId: string;
  obraId: string;
  /** ID del movimiento origen */
  origenId: string;
  origenTipo: CostEntryOriginType;
  /** Número legible del documento origen */
  origenNumero?: string;
  categoria: CostEntryCategory;
  monto: number;
  moneda?: 'CLP' | 'UF' | 'USD';
  partidaId?: string;
  fecha: string;
  creadoPor: string;
  moContext?: MOContext;
  rollupSnapshot?: CostRollupSnapshot;
}

export interface RecordPaidCostParams {
  orgId: string;
  obraId: string;
  pagoId: string;
  pagoNumero?: string;
  monto: number;
  moneda?: 'CLP' | 'UF' | 'USD';
  categoria: CostEntryCategory;
  partidaId?: string;
  /** ID de la factura que origina este pago */
  facturaId?: string;
  fecha: string;
  creadoPor: string;
}

export interface ReverseEntryParams {
  orgId: string;
  entryId: string;
  reversadoPor: string;
  /** Monto a reversar si es solo una parte (saldo de una OC). Por defecto, todo. */
  monto?: number;
  razon?: string;
}

// ── Service ───────────────────────────────────────────────────────────────────

export class CostLedgerApplicationService {
  constructor(private readonly repo: ICostLedgerRepository) {}

  /**
   * Registra el costo COMPROMETIDO al aprobar una OC.
   * Genera una entrada por cada imputación de partida.
   * Si una imputación ya fue registrada (idempotency), se omite sin error.
   */
  async recordCommittedCost(params: RecordCommittedCostParams): Promise<LedgerOperationResult[]> {
    const results: LedgerOperationResult[] = [];

    if (params.imputaciones.length === 0) {
      return [{
        status: 'ERROR',
        idempotencyKey: '',
        reason: 'Sin imputaciones de partida — OC no puede comprometer sin partidas asignadas',
      }];
    }

    for (const imputacion of params.imputaciones) {
      const idKey = IdempotencyKey.build({
        origenTipo: CostEntryOriginType.OC,
        origenId: params.ocId,
        tipo: CostEntryType.COMPROMETIDO,
        obraId: params.obraId,
        partidaId: imputacion.partidaId,
        categoria: CostEntryCategory.MATERIALES,
      });

      // Guardia de deduplicación
      const existing = await this.repo.findByIdempotencyKey(idKey, params.orgId);
      if (existing) {
        results.push({
          status: 'DEDUPLICATED',
          idempotencyKey: idKey.value,
          existingEntryId: existing.id,
        });
        continue;
      }

      const entry = CostLedgerEntry.create({
        id: crypto.randomUUID(),
        orgId: params.orgId,
        obraId: params.obraId,
        partidaId: imputacion.partidaId,
        tipo: CostEntryType.COMPROMETIDO,
        categoria: CostEntryCategory.MATERIALES,
        monto: new Money(imputacion.monto, params.moneda ?? 'CLP'),
        signo: 1,
        origenTipo: CostEntryOriginType.OC,
        origenId: params.ocId,
        origenNumero: params.ocNumero,
        fecha: params.fecha,
        creadoPor: params.creadoPor,
        idempotencyKey: idKey,
        rollupSnapshot: params.rollupSnapshot,
      });

      const saved = await this.repo.save(entry);
      results.push({
        status: saved ? 'CREATED' : 'DEDUPLICATED',
        entryId: saved ? entry.id : undefined,
        idempotencyKey: idKey.value,
      });
    }

    return results;
  }

  /**
   * Registra un costo INCURRIDO (materiales, MO, equipos).
   */
  async recordActualCost(params: RecordActualCostParams): Promise<LedgerOperationResult> {
    const idKey = IdempotencyKey.build({
      origenTipo: params.origenTipo,
      origenId: params.origenId,
      tipo: CostEntryType.INCURRIDO,
      obraId: params.obraId,
      partidaId: params.partidaId,
      categoria: params.categoria,
    });

    const existing = await this.repo.findByIdempotencyKey(idKey, params.orgId);
    if (existing) {
      return {
        status: 'DEDUPLICATED',
        idempotencyKey: idKey.value,
        existingEntryId: existing.id,
      };
    }

    const entry = CostLedgerEntry.create({
      id: crypto.randomUUID(),
      orgId: params.orgId,
      obraId: params.obraId,
      partidaId: params.partidaId,
      tipo: CostEntryType.INCURRIDO,
      categoria: params.categoria,
      monto: new Money(params.monto, params.moneda ?? 'CLP'),
      signo: 1,
      origenTipo: params.origenTipo,
      origenId: params.origenId,
      origenNumero: params.origenNumero,
      fecha: params.fecha,
      creadoPor: params.creadoPor,
      idempotencyKey: idKey,
      moContext: params.moContext,
      rollupSnapshot: params.rollupSnapshot,
    });

    const saved = await this.repo.save(entry);
    return {
      status: saved ? 'CREATED' : 'DEDUPLICATED',
      entryId: saved ? entry.id : undefined,
      idempotencyKey: idKey.value,
    };
  }

  /**
   * Registra un costo PAGADO.
   * Solo debe llamarse cuando existe evidencia real de pago.
   */
  async recordPaidCost(params: RecordPaidCostParams): Promise<LedgerOperationResult> {
    const idKey = IdempotencyKey.build({
      origenTipo: CostEntryOriginType.PAGO,
      origenId: params.pagoId,
      tipo: CostEntryType.PAGADO,
      obraId: params.obraId,
      partidaId: params.partidaId,
      categoria: params.categoria,
    });

    const existing = await this.repo.findByIdempotencyKey(idKey, params.orgId);
    if (existing) {
      return {
        status: 'DEDUPLICATED',
        idempotencyKey: idKey.value,
        existingEntryId: existing.id,
      };
    }

    const entry = CostLedgerEntry.create({
      id: crypto.randomUUID(),
      orgId: params.orgId,
      obraId: params.obraId,
      partidaId: params.partidaId,
      tipo: CostEntryType.PAGADO,
      categoria: params.categoria,
      monto: new Money(params.monto, params.moneda ?? 'CLP'),
      signo: 1,
      origenTipo: CostEntryOriginType.PAGO,
      origenId: params.pagoId,
      origenNumero: params.pagoNumero,
      fecha: params.fecha,
      creadoPor: params.creadoPor,
      idempotencyKey: idKey,
    });

    const saved = await this.repo.save(entry);
    return {
      status: saved ? 'CREATED' : 'DEDUPLICATED',
      entryId: saved ? entry.id : undefined,
      idempotencyKey: idKey.value,
    };
  }

  /**
   * Reversa una entrada existente.
   * Crea una entrada compensatoria con signo=-1.
   * Marca la entrada original como reversada.
   */
  async reverseEntry(params: ReverseEntryParams): Promise<LedgerOperationResult> {
    const original = await this.repo.findById(params.entryId, params.orgId);
    if (!original) {
      return {
        status: 'ERROR',
        idempotencyKey: '',
        reason: `Entrada ${params.entryId} no encontrada en org ${params.orgId}`,
      };
    }

    if (original.isReversada) {
      return {
        status: 'ERROR',
        idempotencyKey: IdempotencyKey.reversa(params.entryId, original.obraId).value,
        reason: `Entrada ${params.entryId} ya fue reversada`,
      };
    }

    const reversaKey = IdempotencyKey.reversa(params.entryId, original.obraId);
    const existingReversa = await this.repo.findByIdempotencyKey(reversaKey, params.orgId);
    if (existingReversa) {
      return {
        status: 'DEDUPLICATED',
        idempotencyKey: reversaKey.value,
        existingEntryId: existingReversa.id,
      };
    }

    const reversaEntry = CostLedgerEntry.createReversa(
      original,
      params.reversadoPor,
      crypto.randomUUID(),
      params.monto,
    );
    const saved = await this.repo.save(reversaEntry);

    if (saved) {
      await this.repo.markAsReversed(params.entryId, params.orgId, params.reversadoPor, new Date());
    }

    return {
      status: saved ? 'CREATED' : 'DEDUPLICATED',
      entryId: saved ? reversaEntry.id : undefined,
      idempotencyKey: reversaKey.value,
    };
  }

  /**
   * Resumen de costos de una partida.
   */
  async getPartidaCostSummary(obraId: string, orgId: string, partidaId: string) {
    return this.repo.getPartidaCostSummary(obraId, orgId, partidaId);
  }

  /**
   * Resumen de costos de toda la obra.
   */
  async getObraCostSummary(obraId: string, orgId: string) {
    return this.repo.getObraCostSummary(obraId, orgId);
  }
}

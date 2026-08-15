/**
 * ObraPro Chile — Cost Ledger · Repository Interface
 *
 * Define el contrato que deben implementar todos los repositorios del Ledger.
 * Actualmente: InMemoryCostLedgerRepository (tests) y FirestoreCostLedgerRepository (producción).
 */
import { CostLedgerEntry } from '../entities/CostLedgerEntry';
import { IdempotencyKey } from '../value-objects/IdempotencyKey';
import { CostEntryType, CostEntryCategory } from '../enums/CostLedgerTypes';

export interface CostLedgerQueryOptions {
  obraId: string;
  orgId: string;
  partidaId?: string;
  tipo?: CostEntryType;
  categoria?: CostEntryCategory;
  /** Fecha inicio YYYY-MM-DD (inclusive) */
  fechaDesde?: string;
  /** Fecha fin YYYY-MM-DD (inclusive) */
  fechaHasta?: string;
  /** Incluir reversas en el resultado */
  incluirReversas?: boolean;
}

export interface PartidaCostSummary {
  obraId: string;
  orgId: string;
  partidaId: string;
  comprometido: number;
  incurrido: number;
  pagado: number;
  /** Suma comprometido + incurrido */
  totalUsado: number;
}

export interface ObraCostSummary {
  obraId: string;
  orgId: string;
  comprometido: number;
  incurrido: number;
  pagado: number;
  totalUsado: number;
  porPartida: PartidaCostSummary[];
  porCategoria: Record<string, number>;
}

export interface ReconciliationResult {
  obraId: string;
  orgId: string;
  partizaId?: string;
  /** Suma del Ledger */
  ledgerComprometido: number;
  ledgerIncurrido: number;
  /** Valores del rollup en presupuesto_partidas */
  rollupComprometido: number;
  rollupIncurrido: number;
  /** Diferencias (Ledger - Rollup) */
  diferenciaComprometido: number;
  diferenciaIncurrido: number;
  /** ¿Están en sincronía? */
  enSinconia: boolean;
}

export interface ICostLedgerRepository {
  /**
   * Persiste una nueva entrada.
   * Debe garantizar que si ya existe un documento con la misma idempotencyKey,
   * NO se crea una nueva entrada (operación idempotente).
   * @returns true si fue creada, false si ya existía (deduplicada)
   */
  save(entry: CostLedgerEntry): Promise<boolean>;

  /**
   * Busca una entrada por clave de idempotencia.
   * Usado para la guardia de deduplicación.
   */
  findByIdempotencyKey(key: IdempotencyKey, orgId: string): Promise<CostLedgerEntry | null>;

  /**
   * Busca una entrada por ID.
   */
  findById(id: string, orgId: string): Promise<CostLedgerEntry | null>;

  /**
   * Lista entradas con filtros.
   */
  list(options: CostLedgerQueryOptions): Promise<CostLedgerEntry[]>;

  /**
   * Marca una entrada como reversada (soft-mark en la entrada original).
   * La reversa en sí es una entrada separada — este método solo marca
   * la entrada original para que las consultas puedan excluirla si es necesario.
   */
  markAsReversed(entryId: string, orgId: string, reversadoPor: string, reversadoEn: Date): Promise<void>;

  /**
   * Calcula el resumen de costos de una obra desde el Ledger.
   */
  getObraCostSummary(obraId: string, orgId: string): Promise<ObraCostSummary>;

  /**
   * Calcula el resumen de costos de una partida específica.
   */
  getPartidaCostSummary(obraId: string, orgId: string, partidaId: string): Promise<PartidaCostSummary>;
}

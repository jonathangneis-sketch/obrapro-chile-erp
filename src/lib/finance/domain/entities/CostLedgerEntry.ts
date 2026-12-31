/**
 * ObraPro Chile — Cost Ledger · CostLedgerEntry
 *
 * La entidad central del sistema de control de costos de obra.
 *
 * ── Principio fundamental ───────────────────────────────────────────────────
 * Cada movimiento financiero es INMUTABLE. No se edita. Para corregir,
 * se crea una entrada compensatoria con signo = -1 y origenTipo = REVERSA.
 *
 * ── Relación con CommittedCost / ActualCost ──────────────────────────────────
 * CommittedCost y ActualCost de src/lib/finance/domain/entities/Cost.ts
 * son conceptualmente instancias de CostLedgerEntry con tipo COMPROMETIDO
 * e INCURRIDO respectivamente. Se mantienen como Value Objects de dominio
 * para compatibilidad con PurchaseOrder, Invoice y FirestoreAdapter.
 * CostLedgerEntry es la entidad persistida y trazable.
 *
 * ── Tenant Isolation ────────────────────────────────────────────────────────
 * orgId está presente en cada entrada. La colección está anidada bajo
 * organizaciones/{orgId}/cost_ledger/{entryId} para garantizar que
 * las Firestore Rules basen la autorización en la ruta, no en un campo.
 */
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { Money } from '../value-objects/Money';
import { IdempotencyKey } from '../value-objects/IdempotencyKey';
import {
  CostEntryType,
  CostEntryCategory,
  CostEntryOriginType,
} from '../enums/CostLedgerTypes';

export type CostEntrySigno = 1 | -1;

/**
 * Contexto laboral — presente solo en entradas de MANO_OBRA.
 * Permite trazabilidad a nivel de trabajador individual.
 */
export interface MOContext {
  trabajadorId: string;
  trabajadorNombre?: string;
  /**
   * Sueldo base del período (referencia). NO representa costo empresa.
   * El costo empresa (con AFP, salud, mutual, SENCE, etc.) va en Money.amount.
   */
  sueldoBase?: number;
  /** Período de la liquidación: YYYY-MM */
  periodoLiquidacion: string;
}

/**
 * Snapshot de rollup — refleja el estado acumulado de la partida
 * en el momento de crear esta entrada. Permite reconstruir el historial.
 */
export interface CostRollupSnapshot {
  bac?: number;
  comprometido?: number;
  incurrido?: number;
  pagado?: number;
}

export interface CostLedgerEntryProps {
  id: string;
  orgId: string;
  obraId: string;
  partidaId?: string;

  tipo: CostEntryType;
  categoria: CostEntryCategory;
  monto: Money;

  /**
   * 1  = costo (afecta positivamente el gasto)
   * -1 = reversa/compensación (descuenta)
   */
  signo: CostEntrySigno;

  origenTipo: CostEntryOriginType;
  /** ID del documento origen (OC, movimiento bodega, liquidación, etc.) */
  origenId: string;
  /** Número legible del documento origen (ej: OC-2026-0042) */
  origenNumero?: string;

  /** Fecha del costo (fecha del evento, NO del registro en sistema) YYYY-MM-DD */
  fecha: string;

  creadoEn: Date;
  creadoPor: string;

  idempotencyKey: IdempotencyKey;

  moContext?: MOContext;

  /** ID de la entrada que esta reversa compensa */
  reversaDe?: string;
  reversadoEn?: Date;
  reversadoPor?: string;

  /** Snapshot del rollup al momento de crear la entrada (auditoría) */
  rollupSnapshot?: CostRollupSnapshot;
}

export class CostLedgerEntry {
  private constructor(private readonly props: CostLedgerEntryProps) {
    this.validate();
  }

  private validate(): void {
    if (!this.props.id) throw new Error('CostLedgerEntry: id es requerido');
    if (!this.props.orgId) throw new Error('CostLedgerEntry: orgId es requerido');
    if (!this.props.obraId) throw new Error('CostLedgerEntry: obraId es requerido');
    if (this.props.monto.amount <= 0) {
      throw new Error('CostLedgerEntry: monto debe ser positivo (usa signo=-1 para reversas)');
    }
    if (this.props.signo !== 1 && this.props.signo !== -1) {
      throw new Error('CostLedgerEntry: signo debe ser 1 o -1');
    }
    if (this.props.tipo === CostEntryType.FORECAST_AJUSTE && this.props.partidaId === undefined) {
      throw new Error('CostLedgerEntry: FORECAST_AJUSTE requiere partidaId');
    }
    if (!this.props.fecha || !/^\d{4}-\d{2}-\d{2}$/.test(this.props.fecha)) {
      throw new Error('CostLedgerEntry: fecha debe ser YYYY-MM-DD');
    }
    if (this.props.origenTipo === CostEntryOriginType.REVERSA && !this.props.reversaDe) {
      throw new Error('CostLedgerEntry: reversa requiere reversaDe (ID de la entrada original)');
    }
    if (this.props.categoria === CostEntryCategory.MANO_OBRA && !this.props.moContext) {
      // moContext es recomendado para MO, pero no bloquea si falta (liquidaciones pueden ser anónimas)
    }
  }

  // ── Getters ────────────────────────────────────────────────────────────────

  get id(): string { return this.props.id; }
  get orgId(): string { return this.props.orgId; }
  get obraId(): string { return this.props.obraId; }
  get partidaId(): string | undefined { return this.props.partidaId; }
  get tipo(): CostEntryType { return this.props.tipo; }
  get categoria(): CostEntryCategory { return this.props.categoria; }
  get monto(): Money { return this.props.monto; }
  get signo(): CostEntrySigno { return this.props.signo; }
  get origenTipo(): CostEntryOriginType { return this.props.origenTipo; }
  get origenId(): string { return this.props.origenId; }
  get origenNumero(): string | undefined { return this.props.origenNumero; }
  get fecha(): string { return this.props.fecha; }
  get creadoEn(): Date { return this.props.creadoEn; }
  get creadoPor(): string { return this.props.creadoPor; }
  get idempotencyKey(): IdempotencyKey { return this.props.idempotencyKey; }
  get moContext(): MOContext | undefined { return this.props.moContext; }
  get reversaDe(): string | undefined { return this.props.reversaDe; }
  get reversadoEn(): Date | undefined { return this.props.reversadoEn; }
  get reversadoPor(): string | undefined { return this.props.reversadoPor; }
  get rollupSnapshot(): CostRollupSnapshot | undefined { return this.props.rollupSnapshot; }

  /**
   * Monto neto con signo — el valor real que afecta al costo de la obra.
   * Un COMPROMETIDO de $1.000.000 (signo=1) = +1.000.000 al comprometido.
   * Una reversa (signo=-1) = -1.000.000.
   */
  get montoNeto(): number {
    return this.props.monto.amount * this.props.signo;
  }

  get isReversa(): boolean {
    return this.props.signo === -1;
  }

  get isReversada(): boolean {
    return this.props.reversadoEn !== undefined;
  }

  // ── Factory Methods ────────────────────────────────────────────────────────

  /**
   * Crea una entrada estándar de costo.
   */
  static create(props: Omit<CostLedgerEntryProps, 'creadoEn'>): CostLedgerEntry {
    return new CostLedgerEntry({
      ...props,
      creadoEn: new Date(),
    });
  }

  /**
   * Crea la entrada de reversa compensatoria para una entrada original.
   * La reversa tiene signo=-1 y origenTipo=REVERSA. `monto` permite reversar
   * solo una parte; nunca más que la entrada original.
   */
  static createReversa(
    original: CostLedgerEntry,
    reversadoPor: string,
    newId: string,
    monto?: number,
  ): CostLedgerEntry {
    if (monto !== undefined && monto > original.monto.amount) {
      throw new Error('CostLedgerEntry: la reversa no puede superar el monto original');
    }
    return new CostLedgerEntry({
      id: newId,
      orgId: original.orgId,
      obraId: original.obraId,
      partidaId: original.partidaId,
      tipo: original.tipo,
      categoria: original.categoria,
      monto: monto === undefined ? original.monto : new Money(monto, original.monto.currency),
      signo: -1,
      origenTipo: CostEntryOriginType.REVERSA,
      origenId: original.id,
      origenNumero: `REVERSA:${original.origenNumero ?? original.origenId}`,
      fecha: fechaISOChile(),
      creadoEn: new Date(),
      creadoPor: reversadoPor,
      idempotencyKey: IdempotencyKey.reversa(original.id, original.obraId),
      reversaDe: original.id,
    });
  }
}

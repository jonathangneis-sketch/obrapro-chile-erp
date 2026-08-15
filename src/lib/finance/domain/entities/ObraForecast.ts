/**
 * ObraPro Chile — Cost Ledger · ObraForecast
 *
 * Estructura de forecast y EAC por obra.
 * Primera versión: EAC manual + estructura para CPI cuando existan datos.
 *
 * Regla: NO inventar CPI/EV/PV. Si no existen datos, el campo queda
 * explícitamente undefined.
 *
 * Colección Firestore: organizaciones/{orgId}/obra_forecast/{obraId}
 */
import { Money } from '../value-objects/Money';

export interface ObraForecastProps {
  obraId: string;
  orgId: string;

  /** BAC = Budget at Completion (suma de BAC de todas las partidas) */
  bac: Money;

  /**
   * EAC calculado automáticamente via CPI = EV / AC si ambos están disponibles.
   * Formula: EAC = BAC / CPI
   * Si no hay CPI, queda undefined.
   */
  eacCalculado?: Money;

  /**
   * EAC ajustado manualmente por el jefe de obra.
   * Este valor tiene precedencia sobre eacCalculado para reportes.
   */
  eacAjustado?: Money;

  /**
   * EAC aprobado formalmente por gerencia.
   * Requiere justificación.
   */
  eacAprobado?: Money;

  /**
   * Cost Performance Index = EV / AC.
   * Solo presente si se ha calculado Earned Value formal.
   * NO usar avance físico directo como proxy de EV sin definición formal.
   */
  cpi?: number;

  /** Varianza absoluta = incurrido - BAC */
  varianzaAbsoluta?: Money;

  /** Varianza % = (incurrido - BAC) / BAC */
  varianzaPct?: number;

  /** Versión del forecast (histórico) */
  version: number;

  /** Justificación del ajuste manual */
  justificacion?: string;

  actualizadoEn: Date;
  actualizadoPor: string;
}

export class ObraForecast {
  constructor(private readonly props: ObraForecastProps) {}

  get obraId(): string { return this.props.obraId; }
  get orgId(): string { return this.props.orgId; }
  get bac(): Money { return this.props.bac; }
  get eacCalculado(): Money | undefined { return this.props.eacCalculado; }
  get eacAjustado(): Money | undefined { return this.props.eacAjustado; }
  get eacAprobado(): Money | undefined { return this.props.eacAprobado; }
  get cpi(): number | undefined { return this.props.cpi; }
  get varianzaAbsoluta(): Money | undefined { return this.props.varianzaAbsoluta; }
  get varianzaPct(): number | undefined { return this.props.varianzaPct; }
  get version(): number { return this.props.version; }
  get justificacion(): string | undefined { return this.props.justificacion; }
  get actualizadoEn(): Date { return this.props.actualizadoEn; }
  get actualizadoPor(): string { return this.props.actualizadoPor; }

  /**
   * EAC efectivo para reportes: aprobado > ajustado > calculado > BAC.
   */
  get eacEfectivo(): Money {
    return this.props.eacAprobado
      ?? this.props.eacAjustado
      ?? this.props.eacCalculado
      ?? this.props.bac;
  }

  /**
   * Calcula EAC desde CPI si está disponible.
   * Solo válido si CPI > 0.
   */
  static calcularEACdesdeCPI(bac: Money, cpi: number): Money | undefined {
    if (cpi <= 0) return undefined;
    return new Money(Math.round(bac.amount / cpi), bac.currency);
  }
}

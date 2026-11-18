import { Money } from "../../../finance/domain/value-objects/Money";
import { Percentage } from "../../../finance/domain/value-objects/Percentage";
import { IVA_TASA, IVA_DIVISOR_BRUTO } from "../../../kernel/constants/tributario";
import { TaxAmount } from "../../../finance/domain/value-objects/TaxAmount";

/**
 * Calculadora y Validadora de IVA de acuerdo al SII (Servicio de Impuestos Internos).
 * Aislada aquí para que si el % cambia en el futuro, solo se modifica en este módulo.
 */
export class IvaCalculator {
  // Actualmente 19% en Chile
  private static readonly IVA_RATE = Percentage.fromDecimal(IVA_TASA);

  /**
   * Dado un monto neto, calcula el monto de IVA correspondiente.
   */
  public static calculateFromNet(netAmount: Money): TaxAmount {
    return new TaxAmount(netAmount, this.IVA_RATE, 'IVA');
  }

  /**
   * Dado un monto bruto (total), extrae el IVA y el Neto.
   * Utiliza redondeo matemático según reglas SII.
   */
  public static extractFromGross(grossAmount: Money): { net: Money, tax: TaxAmount } {
    // Neto = Bruto / 1.19
    const netValue = grossAmount.amount / IVA_DIVISOR_BRUTO;
    const netMoney = new Money(netValue, grossAmount.currency);
    
    // IVA = Bruto - Neto (Para evitar diferencias por redondeo)
    const taxMoney = grossAmount.subtract(netMoney);
    const taxAmount = new TaxAmount(netMoney, this.IVA_RATE, 'IVA');
    
    // Override manual para calzar el monto exacto por centavos/redondeos
    Object.defineProperty(taxAmount, 'calculatedAmount', { value: taxMoney, writable: false });

    return {
      net: netMoney,
      tax: taxAmount
    };
  }
}

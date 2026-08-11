export interface ProfitabilityInput {
  contractRevenue: number;
  actualCost: number;
  forecastCost: number;
}

export interface ProfitabilityOutput {
  expectedMargin: number;
  expectedMarginPercent: number;
  currentMargin: number;
  currentMarginPercent: number;
  projectedMargin: number;
  projectedMarginPercent: number;
  varianceAmount: number;
  riskStatus: 'OK' | 'WARNING' | 'CRITICAL';
}

export class ProfitabilityEngine {
  public static calculate(input: ProfitabilityInput, initialBudgetCost: number): ProfitabilityOutput {
    // Current Result
    const currentMargin = input.contractRevenue - input.actualCost;
    const currentMarginPercent = input.contractRevenue > 0 ? currentMargin / input.contractRevenue : 0;

    // Projected Result
    const projectedMargin = input.contractRevenue - input.forecastCost;
    const projectedMarginPercent = input.contractRevenue > 0 ? projectedMargin / input.contractRevenue : 0;

    // Expected Margin (from initial baseline)
    const expectedMargin = input.contractRevenue - initialBudgetCost;
    const expectedMarginPercent = input.contractRevenue > 0 ? expectedMargin / input.contractRevenue : 0;

    const varianceAmount = projectedMargin - expectedMargin;
    
    let riskStatus: 'OK' | 'WARNING' | 'CRITICAL' = 'OK';
    if (projectedMarginPercent < 0) {
      riskStatus = 'CRITICAL'; // Pérdida proyectada
    } else if (projectedMarginPercent <= expectedMarginPercent * 0.5) {
      riskStatus = 'WARNING'; // Margen proyectado cae más de un 50% de lo esperado
    }

    return {
      expectedMargin,
      expectedMarginPercent,
      currentMargin,
      currentMarginPercent,
      projectedMargin,
      projectedMarginPercent,
      varianceAmount,
      riskStatus
    };
  }
}

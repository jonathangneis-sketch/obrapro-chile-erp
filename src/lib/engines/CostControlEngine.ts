export interface CostControlInput {
  budgetAmount: number;
  committedAmount: number;
  actualAmount: number;
  physicalProgress: number; // 0 a 1
}

export interface CostControlOutput {
  budgetAmount: number;
  committedAmount: number;
  actualAmount: number;
  remainingBudget: number;
  forecastAmount: number;
  varianceAmount: number;
  variancePercent: number;
  progress: number;
  riskStatus: 'OK' | 'WARNING' | 'CRITICAL';
}

export class CostControlEngine {
  public static calculate(input: CostControlInput): CostControlOutput {
    const remainingBudget = input.budgetAmount - input.actualAmount - input.committedAmount;
    
    // Earned Value Management baseline
    // Si el avance físico es mayor a 0, el forecast se calcula promediando.
    // Si no hay avance, forecast es budget.
    let forecastAmount = input.budgetAmount;
    if (input.physicalProgress > 0) {
      // Costo proyectado a término (Estimate at Completion)
      forecastAmount = input.actualAmount / input.physicalProgress;
    }

    const varianceAmount = input.budgetAmount - forecastAmount;
    const variancePercent = input.budgetAmount > 0 ? varianceAmount / input.budgetAmount : 0;
    
    let riskStatus: 'OK' | 'WARNING' | 'CRITICAL' = 'OK';
    
    if (variancePercent < -0.1) {
      riskStatus = 'CRITICAL'; // Más de 10% de sobrecosto
    } else if (variancePercent < 0) {
      riskStatus = 'WARNING'; // Hasta 10% de sobrecosto
    }

    return {
      budgetAmount: input.budgetAmount,
      committedAmount: input.committedAmount,
      actualAmount: input.actualAmount,
      remainingBudget,
      forecastAmount,
      varianceAmount,
      variancePercent,
      progress: input.physicalProgress,
      riskStatus
    };
  }
}

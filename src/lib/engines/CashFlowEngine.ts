export interface CashFlowTransaction {
  date: Date;
  amount: number;
  type: 'INFLOW' | 'OUTFLOW';
}

export interface CashFlowOutput {
  openingCash: number;
  totalInflows: number;
  totalOutflows: number;
  netCashFlow: number;
  closingCash: number;
}

export class CashFlowEngine {
  public static calculate(openingCash: number, transactions: CashFlowTransaction[]): CashFlowOutput {
    let totalInflows = 0;
    let totalOutflows = 0;

    for (const tx of transactions) {
      if (tx.type === 'INFLOW') {
        totalInflows += tx.amount;
      } else {
        totalOutflows += tx.amount;
      }
    }

    const netCashFlow = totalInflows - totalOutflows;
    const closingCash = openingCash + netCashFlow;

    return {
      openingCash,
      totalInflows,
      totalOutflows,
      netCashFlow,
      closingCash
    };
  }
}

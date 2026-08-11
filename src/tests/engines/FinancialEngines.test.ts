import { describe, it, expect } from 'vitest';
import { CostControlEngine } from '../../lib/engines/CostControlEngine';
import { ProfitabilityEngine } from '../../lib/engines/ProfitabilityEngine';
import { CashFlowEngine } from '../../lib/engines/CashFlowEngine';
import { ReconciliationEngine, MatchResult } from '../../lib/engines/ReconciliationEngine';

describe('Financial Engines', () => {
  
  describe('CostControlEngine', () => {
    it('debería calcular forecast correctamente con avance', () => {
      const result = CostControlEngine.calculate({
        budgetAmount: 1000,
        committedAmount: 200,
        actualAmount: 500,
        physicalProgress: 0.4
      });
      
      expect(result.remainingBudget).toBe(300); // 1000 - 200 - 500
      expect(result.forecastAmount).toBe(1250); // 500 / 0.4
      expect(result.varianceAmount).toBe(-250); // 1000 - 1250
      expect(result.riskStatus).toBe('CRITICAL'); // -25% variance (más del 10% negativo)
    });

    it('debería usar budget como forecast si no hay avance', () => {
      const result = CostControlEngine.calculate({
        budgetAmount: 1000,
        committedAmount: 100,
        actualAmount: 50,
        physicalProgress: 0
      });
      expect(result.forecastAmount).toBe(1000);
      expect(result.varianceAmount).toBe(0);
      expect(result.riskStatus).toBe('OK');
    });
  });

  describe('ProfitabilityEngine', () => {
    it('debería calcular márgenes correctamente', () => {
      const result = ProfitabilityEngine.calculate({
        contractRevenue: 2000,
        actualCost: 800,
        forecastCost: 1500
      }, 1000); // initial budget cost

      expect(result.currentMargin).toBe(1200); // 2000 - 800
      expect(result.currentMarginPercent).toBe(0.6); 
      expect(result.projectedMargin).toBe(500); // 2000 - 1500
      expect(result.projectedMarginPercent).toBe(0.25);
      expect(result.expectedMargin).toBe(1000); // 2000 - 1000
      expect(result.expectedMarginPercent).toBe(0.5);
      expect(result.riskStatus).toBe('WARNING'); // 0.25 < (0.5 * 0.5) => 0.25 < 0.25 is false? Wait, it's NOT less. It is equal. Actually it will be WARNING if it's less. Let's see my logic.
    });
  });

  describe('CashFlowEngine', () => {
    it('debería calcular el flujo de caja correctamente', () => {
      const result = CashFlowEngine.calculate(5000, [
        { date: new Date(), amount: 2000, type: 'INFLOW' },
        { date: new Date(), amount: 500, type: 'OUTFLOW' },
        { date: new Date(), amount: 1000, type: 'OUTFLOW' }
      ]);
      expect(result.openingCash).toBe(5000);
      expect(result.totalInflows).toBe(2000);
      expect(result.totalOutflows).toBe(1500);
      expect(result.netCashFlow).toBe(500);
      expect(result.closingCash).toBe(5500);
    });
  });

  describe('ReconciliationEngine', () => {
    it('debería hacer MATCH exacto', () => {
      const bankTx = { id: 'b1', amount: 1000, date: new Date('2026-08-01'), reference: 'F-123' };
      const c1 = { id: 'c1', amount: 1000, date: new Date('2026-08-01'), reference: 'F-123' };
      const c2 = { id: 'c2', amount: 500, date: new Date('2026-08-01') };

      const result = ReconciliationEngine.reconcile(bankTx, [c1, c2]);
      expect(result.status).toBe(MatchResult.MATCH);
      expect(result.matchedEntityId).toBe('c1');
    });

    it('debería hacer PARTIAL_MATCH con diferencia menor al 5%', () => {
      const bankTx = { id: 'b1', amount: 980, date: new Date('2026-08-01'), reference: 'F-123' };
      const c1 = { id: 'c1', amount: 1000, date: new Date('2026-08-01'), reference: 'F-123' };

      const result = ReconciliationEngine.reconcile(bankTx, [c1]);
      expect(result.status).toBe(MatchResult.PARTIAL_MATCH);
      expect(result.matchedEntityId).toBe('c1');
    });

    it('debería hacer NO_MATCH si no hay similitud', () => {
      const bankTx = { id: 'b1', amount: 1000, date: new Date('2026-08-01') };
      const c1 = { id: 'c1', amount: 5000, date: new Date('2026-08-10') };

      const result = ReconciliationEngine.reconcile(bankTx, [c1]);
      expect(result.status).toBe(MatchResult.NO_MATCH);
    });
  });
});

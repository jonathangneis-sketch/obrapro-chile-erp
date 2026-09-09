import { describe, it, expect } from 'vitest';
import { FinancialProject } from '../../lib/finance/domain/entities/FinancialProject';
import { Contract } from '../../lib/finance/domain/entities/Contract';
import { Budget, BudgetItem } from '../../lib/finance/domain/entities/Budget';
import { Money } from '../../lib/finance/domain/value-objects/Money';
import { Percentage } from '../../lib/finance/domain/value-objects/Percentage';
import { CostControlEngine } from '../../lib/engines/CostControlEngine';
import { ProfitabilityEngine } from '../../lib/engines/ProfitabilityEngine';
import { CashFlowEngine } from '../../lib/engines/CashFlowEngine';

describe('Simulación de Obra E2E: Edificio Santiago', () => {
  it('Debería ejecutar el flujo de inicio a fin correctamente', () => {
    // 1. Crear Obra, Contrato y Presupuesto
    const projectId = 'PROJ-SANTIAGO';
    
    // Contrato por ,000,000
    const contract = new Contract(
      'CONT-001',
      projectId,
      new Money(1000000, 'CLP'),
      new Percentage(5),
      new Money(100000, 'CLP')
    );
    
    // Presupuesto de ,000 (Margen esperado = ,000)
    const budget = new Budget(projectId, [
      new BudgetItem('BI-01', '01.01', 'Obra Gruesa', new Money(700000, 'CLP'))
    ]);
    
    const project = new FinancialProject(projectId, 'Edificio Santiago', contract, budget);

    // 2. Aprobar OC (Genera COMMITTED Cost)
    let committedCost = 200000;
    
    // 3. Recibir Factura (Genera ACTUAL Cost y disminuye COMMITTED)
    const actualCost = 150000;
    // Si la OC era 200,000 y se facturó 150,000. Quedan 50,000 en COMMITTED.
    committedCost = 50000;
    
    // 4. Pagar Factura (Sale de Flujo de Caja)
    // El pago incluye IVA. Supongamos que pagamos 150,000 + 19% IVA = 178,500
    const paymentAmount = actualCost * 1.19;

    // 5. Flujo de caja inicial
    const cashFlow = CashFlowEngine.calculate(1000000, [ // Saldo inicial: ,000,000
      { date: new Date(), amount: paymentAmount, type: 'OUTFLOW' }
    ]);
    
    expect(cashFlow.closingCash).toBe(1000000 - paymentAmount);

    // 6. Generar Estado de Pago (Genera Revenue)
    const revenue = 300000; // Avance comercial de 30% del contrato
    
    // 7. Correr Cost Control Engine
    // Avance Físico real = 20%
    const costControl = CostControlEngine.calculate({
      budgetAmount: project.activeBudget.totalProjectedCost.amount,
      committedAmount: committedCost,
      actualAmount: actualCost,
      physicalProgress: 0.2
    });

    // 8. Correr Profitability Engine
    const profitability = ProfitabilityEngine.calculate({
      contractRevenue: project.activeContract.totalValue.amount,
      actualCost: costControl.actualAmount,
      forecastCost: costControl.forecastAmount
    }, project.activeBudget.totalProjectedCost.amount);

    // Verificamos los resultados de la simulación
    console.log('--- RESULTADOS SIMULACIÓN ---');
    console.log('Rentabilidad Esperada: ', profitability.expectedMargin);
    console.log('Rentabilidad Proyectada: ', profitability.projectedMargin);
    console.log('Costo Proyectado a Término: ', costControl.forecastAmount);
    console.log('Estado de Riesgo Rentabilidad: ', profitability.riskStatus);
    
    expect(costControl.actualAmount).toBe(150000);
    expect(costControl.forecastAmount).toBe(750000); // 150,000 / 0.2
    expect(profitability.expectedMargin).toBe(300000); // 1,000,000 - 700,000
    expect(profitability.projectedMargin).toBe(250000); // 1,000,000 - 750,000
    expect(profitability.riskStatus).toBe('OK'); // No baja del 50%
  });
});

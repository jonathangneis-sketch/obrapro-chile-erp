import { KPI, CashflowPoint, ProjectSummary } from '../types/finance';

export const kpis: KPI[] = [
  { id: 'total', title: 'Presupuesto Total', value: 150000000, trend: -0.03, unit: 'CLP' },
  { id: 'incurred', title: 'Costo Incurrido', value: 45000000, trend: 0.08, unit: 'CLP' },
  { id: 'available', title: 'Saldo Disponible', value: 105000000, trend: -0.01, unit: 'CLP' },
  { id: 'burn', title: 'Desviación', value: 0.12, trend: 0.12, unit: '%' }
];

export const cashflow: CashflowPoint[] = [
  { month: '2026-08', ingresos: 12000000, egresos: 8000000, neto: 4000000 },
  { month: '2026-09', ingresos: 15000000, egresos: 10000000, neto: 5000000 },
  { month: '2026-10', ingresos: 13000000, egresos: 9000000, neto: 4000000 },
  { month: '2026-11', ingresos: 16000000, egresos: 11000000, neto: 5000000 },
  { month: '2026-12', ingresos: 14000000, egresos: 9500000, neto: 4500000 },
  { month: '2027-01', ingresos: 17000000, egresos: 12000000, neto: 5000000 }
];

export const projects: ProjectSummary[] = [
  { id: 'obra-1', name: 'Costanera Norte', budget: 80000000, spent: 30000000, progress: 37 },
  { id: 'obra-2', name: 'Edificio A', budget: 70000000, spent: 15000000, progress: 21 }
];

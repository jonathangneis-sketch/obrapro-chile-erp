export type KPI = { 
  id: string; 
  title: string; 
  value: number; 
  trend: number; 
  unit?: string 
};

export type CashflowPoint = { 
  month: string; 
  ingresos: number; 
  egresos: number; 
  neto: number 
};

export type ProjectSummary = { 
  id: string; 
  name: string; 
  budget: number; 
  spent: number; 
  progress: number 
};

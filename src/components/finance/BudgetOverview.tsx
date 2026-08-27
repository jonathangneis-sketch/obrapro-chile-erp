'use client';

import React from 'react';
import BudgetCard from './BudgetCard';
import { KPI } from '@/types/finance';

export default function BudgetOverview({ kpis }: { kpis: KPI[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map(k => (
        <BudgetCard 
          key={k.id} 
          title={k.title} 
          value={k.value} 
          trend={k.trend} 
          unit={k.unit} 
        />
      ))}
    </div>
  );
}

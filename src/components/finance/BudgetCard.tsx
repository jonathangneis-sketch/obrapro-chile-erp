'use client';

import React from 'react';
import { cn } from '@/lib/utils'; // Usaremos cn en lugar de clsx directamente

export default function BudgetCard({ 
  title, 
  value, 
  trend, 
  unit = '' 
}: { 
  title: string; 
  value: number | string; 
  trend: number; 
  unit?: string;
}) {
  const positive = trend >= 0;
  
  return (
    <div 
      data-testid={`kpi-${title}`} 
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 shadow-sm hover:border-[var(--border-strong)] transition-colors cursor-pointer"
    >
      <div className="flex justify-between items-start">
        <div>
          <div className="text-[11px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
            {title}
          </div>
          <div className="mt-2 text-2xl font-black font-mono text-[var(--text-primary)]">
            {typeof value === 'number' ? value.toLocaleString('es-CL') : value} {unit}
          </div>
        </div>
        <div className={cn(
          'text-xs font-bold flex items-center px-2 py-1 rounded-full', 
          positive ? 'bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]' : 'bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]'
        )}>
          {positive ? '▲' : '▼'} {Math.abs(trend * 100).toFixed(1)}%
        </div>
      </div>
    </div>
  );
}

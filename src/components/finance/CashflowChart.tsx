'use client';

import React from 'react';
import { 
  ResponsiveContainer, 
  ComposedChart, 
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend 
} from 'recharts';
import { CashflowPoint } from '@/types/finance';

export default function CashflowChart({ series }: { series: CashflowPoint[] }) {
  // Configuración de formater para la moneda
  const formatCLP = (value: any) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value);

  return (
    <div data-testid="cashflow-chart" className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-sm">
      <h3 className="text-sm font-black uppercase tracking-widest text-[var(--text-secondary)] mb-6">
        Flujo de Caja Proyectado
      </h3>
      <div style={{ width: '100%', height: 320 }}>
        <ResponsiveContainer>
          <ComposedChart data={series} margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
            <XAxis 
              dataKey="month" 
              tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
              axisLine={false}
              tickLine={false}
              dy={10}
            />
            <YAxis 
              tickFormatter={(value) => `$${(value / 1000000).toFixed(0)}M`}
              tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
              axisLine={false}
              tickLine={false}
              dx={-10}
            />
            <Tooltip 
              formatter={(value: any) => formatCLP(value)}
              contentStyle={{ 
                backgroundColor: 'var(--bg-elevated)', 
                borderColor: 'var(--border-subtle)',
                borderRadius: '8px',
                fontSize: '12px'
              }}
              itemStyle={{ fontWeight: 'bold' }}
            />
            <Legend 
              wrapperStyle={{ fontSize: '11px', paddingTop: '20px' }}
              iconType="circle"
            />
            {/* Ingresos en verde, egresos en rojo, línea neta azul */}
            <Bar dataKey="ingresos" name="Ingresos" stackId="a" fill="#10B981" radius={[4, 4, 0, 0]} barSize={40} />
            <Bar dataKey="egresos" name="Egresos" stackId="a" fill="#EF4444" radius={[4, 4, 0, 0]} barSize={40} />
            <Line type="monotone" dataKey="neto" name="Neto" stroke="#3B82F6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

import React from 'react';
import { GlassCard } from '@/components/ui/GlassCard';

export default function Page() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-display font-bold text-white tracking-tight">Mantenimiento</h1>
        <p className="text-textMuted mt-2 text-lg">
          Gestión de reparaciones y mantenciones.
        </p>
      </header>

      <GlassCard className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <h2 className="text-xl font-medium text-white mb-2">Módulo en Desarrollo</h2>
          <p className="text-textMuted">
            Esta sección de <strong>Mantenimiento</strong> está siendo construida.
          </p>
        </div>
      </GlassCard>
    </div>
  );
}

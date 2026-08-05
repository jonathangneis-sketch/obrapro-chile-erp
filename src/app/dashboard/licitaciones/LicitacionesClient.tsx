"use client";

import React, { useState } from 'react';
import { Search, Filter, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { LicitacionCard, type LicitacionMercadoPublico } from '@/components/licitaciones/LicitacionCard';

export function LicitacionesClient() {
  const { user } = useAuth();
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]); // YYYY-MM-DD
  const [keyword, setKeyword] = useState('');
  const [licitaciones, setLicitaciones] = useState<LicitacionMercadoPublico[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState<string | null>(null);

  const fetchLicitaciones = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const idToken = await user?.getIdToken();
      if (!idToken) {
        throw new Error('Sesión no válida. Vuelve a iniciar sesión.');
      }
      // Convert YYYY-MM-DD to DDMMYYYY for the API
      const parts = fecha.split('-');
      const formattedDate = `${parts[2]}${parts[1]}${parts[0]}`;

      const res = await fetch(`/api/mercadopublico?fecha=${formattedDate}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();

      if (!res.ok) {
        if (data.error === 'TICKET_MISSING') {
          throw new Error('Falta el Ticket de la API. Configura MERCADO_PUBLICO_TICKET en tu entorno (.env.local).');
        }
        throw new Error(data.message || 'Error al obtener licitaciones.');
      }

      let filtered: LicitacionMercadoPublico[] = data.Listado || [];
      if (keyword.trim()) {
        const lowerKw = keyword.toLowerCase();
        filtered = filtered.filter((l) =>
          l.Nombre.toLowerCase().includes(lowerKw) || l.CodigoEstado.toString().includes(lowerKw) || l.CodigoExterno.toLowerCase().includes(lowerKw)
        );
      }
      setLicitaciones(filtered);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Importa una licitación REAL como proyecto en la organización (vía /api/projects,
  // que valida sesión, organización y límite de plan). No inserta datos falsos.
  const handleImport = async (lic: LicitacionMercadoPublico) => {
    if (!user || importing) return;
    setImporting(lic.CodigoExterno);
    const t = toast.loading('Importando licitación como proyecto…');
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken,
          data: {
            nombre: lic.Nombre,
            cliente: lic.Institucion || 'Mercado Público (ChileCompra)',
            tipo: 'licitacion',
            estado: 'buscando',
            fechaTermino: lic.FechaCierre || '',
          },
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'No se pudo importar la licitación.');
      toast.success(`"${lic.Nombre.slice(0, 40)}…" importada a tus proyectos.`, { id: t, duration: 4000 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al importar la licitación.', { id: t });
    } finally {
      setImporting(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-white flex items-center gap-3">
            <Search className="w-8 h-8 text-[var(--primary)]" />
            Mercado Público
          </h1>
          <p className="text-zinc-400 mt-2">Buscador en tiempo real de licitaciones públicas de ChileCompra.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Panel Izquierdo: Buscador y Filtros */}
        <div className="lg:col-span-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl p-5 sticky top-8">
          <h2 className="text-lg font-medium text-white mb-4 flex items-center gap-2">
            <Filter className="w-5 h-5 text-zinc-400" />
            Filtros
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Fecha de Publicación</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[#2D6BE4]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Palabra Clave o Código</label>
              <div className="relative">
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Ej: Construcción, 1234-5-LE23..."
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[#2D6BE4] placeholder:text-zinc-700"
                />
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <button
              onClick={fetchLicitaciones}
              disabled={isLoading}
              className="w-full mt-4 bg-[var(--primary)] hover:bg-[var(--primary)]/90 disabled:opacity-50 text-white rounded-lg py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {isLoading ? 'Buscando...' : 'Buscar Licitaciones'}
            </button>

            {error && (
              <div className="mt-4 bg-red-950/30 border border-red-900/50 rounded-lg p-3 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <p className="text-xs text-red-400 leading-relaxed">{error}</p>
              </div>
            )}
          </div>
        </div>

        {/* Panel Derecho: Resultados */}
        <div className="lg:col-span-3 space-y-4">
          {!isLoading && licitaciones.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-20 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl border-dashed">
              <Search className="w-12 h-12 text-zinc-800 mb-4" />
              <p className="text-zinc-500 text-sm">Selecciona una fecha y presiona Buscar para ver resultados reales.</p>
            </div>
          )}

          {!isLoading && licitaciones.length > 0 && (
            <div className="mb-2">
              <span className="text-sm text-zinc-400">Se encontraron <strong className="text-white">{licitaciones.length}</strong> licitaciones.</span>
            </div>
          )}

          {licitaciones.map((licitacion) => (
            <LicitacionCard
              key={licitacion.CodigoExterno}
              data={licitacion}
              onImport={handleImport}
              importing={importing === licitacion.CodigoExterno}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

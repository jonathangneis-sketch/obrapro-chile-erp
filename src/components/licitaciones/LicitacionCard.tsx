import React from 'react';
import { motion } from 'framer-motion';
import { Building, Calendar, ChevronRight, Hash, Loader2, FolderPlus } from 'lucide-react';

/** Forma de un ítem de `Listado` en la respuesta de la API de Mercado
 * Público (ChileCompra) — ver /api/mercadopublico. Campos opcionales
 * porque la API externa no garantiza presencia de todos ellos. */
export interface LicitacionMercadoPublico {
  CodigoExterno: string;
  CodigoEstado: number;
  Nombre: string;
  Institucion?: string;
  FechaCierre?: string;
}

interface LicitacionCardProps {
  data: LicitacionMercadoPublico;
  onImport?: (data: LicitacionMercadoPublico) => void;
  importing?: boolean;
}

export function LicitacionCard({ data, onImport, importing }: LicitacionCardProps) {
  const getEstadoBadge = (codigo: number) => {
    switch (codigo) {
      case 5: return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">Publicada</span>;
      case 6: return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">Cerrada</span>;
      case 7: return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] border border-[color-mix(in_srgb,var(--primary)_20%,transparent)]">Desierta</span>;
      case 8: return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">Adjudicada</span>;
      default: return <span className="px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase rounded-full bg-[var(--text-primary)] text-[var(--text-muted)] border border-[var(--border-strong)]">Estado {codigo}</span>;
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }} 
      animate={{ opacity: 1, y: 0 }}
      className="group bg-[var(--bg-base)] border border-[var(--border-default)] hover:border-[var(--primary)]/50 rounded-xl overflow-hidden transition-all duration-300 shadow-[0_4px_24px_rgba(0,0,0,0.2)] hover:shadow-[0_8px_32px_rgba(45,107,228,0.15)]"
    >
      <div className="p-5 flex flex-col md:flex-row gap-5">
        {/* Info Principal */}
        <div className="flex-1 space-y-3">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-xs font-mono text-[var(--text-muted)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 rounded-md">
              <Hash className="w-3 h-3 text-[var(--text-muted)]" />
              {data.CodigoExterno}
            </span>
            {getEstadoBadge(data.CodigoEstado)}
          </div>
          
          <h3 className="text-lg font-semibold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--primary)] transition-colors">
            {data.Nombre}
          </h3>
          
          <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--text-muted)]">
            {/* If the exact data shape differs slightly, these defaults will prevent crashes */}
            {data.Institucion && (
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-[var(--text-muted)]" />
                <span className="line-clamp-1">{data.Institucion || 'Desconocido'}</span>
              </div>
            )}
            {data.FechaCierre && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
                <span>Cierre: {formatDate(data.FechaCierre)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-row md:flex-col items-stretch justify-start gap-2 border-t md:border-t-0 md:border-l border-[var(--border-default)] pt-4 md:pt-0 md:pl-5 shrink-0">
          {onImport && (
            <button
              onClick={() => onImport(data)}
              disabled={importing}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-[var(--primary)] hover:brightness-110/90 disabled:opacity-50 text-[var(--bg-surface)] rounded-lg text-sm font-medium transition-all whitespace-nowrap"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderPlus className="w-4 h-4" />}
              {importing ? 'Importando…' : 'Importar como proyecto'}
            </button>
          )}
          <a
            href={`https://www.mercadopublico.cl/Procurement/Modules/RFB/DetailsAcquisition.aspx?qs=${data.CodigoExterno}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-[var(--bg-surface)] hover:bg-[var(--primary)]/10 text-[var(--text-muted)] hover:text-[var(--primary)] border border-[var(--border-subtle)] hover:border-[var(--primary)]/30 rounded-lg text-sm font-medium transition-all whitespace-nowrap"
          >
            Ver Ficha Oficial
            <ChevronRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </motion.div>
  );
}

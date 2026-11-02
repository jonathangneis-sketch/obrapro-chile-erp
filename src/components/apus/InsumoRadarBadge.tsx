"use client";

import React, { useState } from "react";
import { ShoppingCart, Loader2 } from "lucide-react";
import { formatCLP, formatFechaCL } from "@/lib/formato";
import { useAuthToken } from "@/hooks/useAuthToken";
import { B2BButton, B2BPanel } from "@/components/b2b";
import type { RadarPreciosInsumo } from "@/lib/domain/abastecimiento/radarPrecios";

interface InsumoRadarBadgeProps {
  recursoId?: string;
  recursoCodigo?: string;
  descripcion?: string;
}

export function InsumoRadarBadge({
  recursoId,
  recursoCodigo,
  descripcion,
}: InsumoRadarBadgeProps) {
  const getAuthToken = useAuthToken();
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [radar, setRadar] = useState<RadarPreciosInsumo | null>(null);
  const [consultado, setConsultado] = useState(false);

  const consultar = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (abierto) {
      setAbierto(false);
      return;
    }
    setAbierto(true);
    if (consultado) return;

    try {
      setCargando(true);
      const token = await getAuthToken();
      const params = new URLSearchParams();
      if (recursoId) params.set("recursoId", recursoId);
      if (recursoCodigo) params.set("recursoCodigo", recursoCodigo);
      if (descripcion) params.set("descripcion", descripcion);

      const res = await fetch(`/api/abastecimiento/radar-precios?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setRadar(json.radar ?? null);
      }
      setConsultado(true);
    } catch {
      // no bloqueante
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="relative inline-block text-left">
      <B2BButton
        type="button"
        variant="outline"
        tamano="sm"
        icon={ShoppingCart}
        onClick={consultar}
        title="Ver últimas 3 compras reales en órdenes de compra de cualquier obra"
      >
        Radar OCs
      </B2BButton>

      {abierto && (
        <B2BPanel
          relleno="compacto"
          className="absolute z-30 left-0 sm:left-auto sm:right-0 mt-1 w-64 shadow-xl space-y-2 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
            <span className="font-bold text-[10px] uppercase font-mono text-[var(--text-primary)]">
              Radar de Precios Reales
            </span>
            <B2BButton
              type="button"
              variant="ghost"
              tamano="sm"
              onClick={() => setAbierto(false)}
            >
              ✕
            </B2BButton>
          </div>

          {cargando ? (
            <div className="py-2 text-center text-[10px] text-[var(--text-muted)] flex items-center justify-center gap-1.5">
              <Loader2 className="w-3 h-3 animate-spin text-[var(--primary)]" />
              <span>Buscando en OCs...</span>
            </div>
          ) : !radar || radar.ultimasCompras.length === 0 ? (
            <div className="py-2 text-center text-[10px] text-[var(--text-muted)]">
              Sin compras previas registradas para este insumo.
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[10.5px]">
                <span className="text-[var(--text-muted)]">Promedio real:</span>
                <span className="font-mono font-bold text-[var(--primary)]">
                  {formatCLP(radar.precioPromedioHistorico)}
                </span>
              </div>

              <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                {radar.ultimasCompras.map((compra) => (
                  <div
                    key={compra.ocId}
                    className="p-1.5 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex flex-col gap-0.5"
                  >
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="font-mono text-[var(--text-primary)] font-semibold">
                        {compra.ocNumero}
                      </span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {formatCLP(compra.precioUnitario)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[9.5px] text-[var(--text-muted)]">
                      <span className="truncate max-w-[120px]">{compra.proveedorNombre}</span>
                      <span>{formatFechaCL(compra.fecha)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </B2BPanel>
      )}
    </div>
  );
}

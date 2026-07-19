"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, TrendingUp } from "lucide-react";
import {
  obtenerIndicadoresChile,
  formatCLP,
  type IndicadoresChile,
} from "@/lib/precios/indicadoresChile";

interface BannerPreciosReferenciaProps {
  fechaOrigen?: string;
  mostrarIndicadores?: boolean;
}

export function BannerPreciosReferencia({
  fechaOrigen = "2024",
  mostrarIndicadores = true,
}: BannerPreciosReferenciaProps) {
  const [indicadores, setIndicadores] = useState<IndicadoresChile | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!mostrarIndicadores) return;
    let isActive = true;
    setTimeout(() => {
      if (isActive) setCargando(true);
    }, 0);
    obtenerIndicadoresChile()
      .then((res) => {
        if (isActive) setIndicadores(res);
      })
      .catch(() => {
        if (isActive) setError(true);
      })
      .finally(() => {
        if (isActive) setCargando(false);
      });
    return () => {
      isActive = false;
    };
  }, [mostrarIndicadores]);

  return (
    <div
      className="rounded-lg px-4 py-3 flex flex-col gap-2"
      style={{
        background: "rgba(217,119,6,0.08)",
        border: "1px solid rgba(217,119,6,0.2)",
      }}
    >
      {/* Advertencia principal */}
      <div
        className="flex items-start gap-2 text-xs"
        style={{ color: "#b45309" }}
      >
        <AlertTriangle size={13} className="mt-0.5 shrink-0" />
        <span>
          Precios de referencia ({fechaOrigen}). Pueden no reflejar valores
          actuales de mercado.{" "}
          <strong>Verifica con tu proveedor antes de presupuestar.</strong>{" "}
          Puedes importar tu catálogo actualizado desde Configuración → Precios.
        </span>
      </div>

      {/* Indicadores económicos del día */}
      {mostrarIndicadores && (
        <div className="flex items-center gap-1 flex-wrap">
          <TrendingUp size={11} style={{ color: "var(--text-muted)" }} />
          {cargando && (
            <span
              className="text-xs flex items-center gap-1"
              style={{ color: "var(--text-muted)" }}
            >
              <RefreshCw size={10} className="animate-spin" /> Cargando
              indicadores...
            </span>
          )}
          {error && (
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              Indicadores no disponibles
            </span>
          )}
          {indicadores && (
            <div
              className="flex items-center gap-3 text-xs flex-wrap"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>
                <strong style={{ color: "var(--text-primary)" }}>UF</strong>{" "}
                {formatCLP(indicadores.uf)}
              </span>
              <span>
                <strong style={{ color: "var(--text-primary)" }}>UTM</strong>{" "}
                {formatCLP(indicadores.utm)}
              </span>
              <span>
                <strong style={{ color: "var(--text-primary)" }}>USD</strong>{" "}
                {formatCLP(indicadores.usd)}
              </span>
              <span>
                <strong style={{ color: "var(--text-primary)" }}>EUR</strong>{" "}
                {formatCLP(indicadores.eur)}
              </span>
              <span style={{ color: "var(--text-muted)" }}>
                Actualizado: {indicadores.fechaActualizacion}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

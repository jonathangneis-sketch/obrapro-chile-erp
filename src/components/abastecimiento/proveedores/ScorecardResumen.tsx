import React from "react";
import { TrendingUp } from "lucide-react";
import type { Scorecard } from "@/lib/domain/abastecimiento/scorecardProveedor";
import { ConfiabilidadBadge } from "./ConfiabilidadBadge";

function metrica(scorecard: Scorecard, clave: "cumplimiento_plazo" | "completitud") {
  return scorecard.metricas.find((m) => m.clave === clave);
}

/**
 * Chip compacto para la fila de la lista: score global (o "—" si no hay
 * evidencia todavía) + badge de confiabilidad. No se muestra un número
 * "preliminar" con el mismo peso visual que uno confiable — mostrar el
 * badge junto al número es lo que evita que un 100% de una sola entrega se
 * lea como un proveedor excelente.
 */
export function ScorecardChip({ scorecard }: { scorecard: Scorecard | undefined }) {
  if (!scorecard || scorecard.confiabilidad === "sin_datos") {
    return (
      <div style={{ textAlign: "right" }}>
        <ConfiabilidadBadge nivel="sin_datos" />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <TrendingUp size={13} style={{ color: "var(--primary)" }} />
      <span style={{ fontSize: "var(--tipo-caption)", fontWeight: 600, color: "var(--text-primary)" }}>
        {scorecard.scoreGlobal}
      </span>
      <ConfiabilidadBadge nivel={scorecard.confiabilidad} />
    </div>
  );
}

/**
 * Panel expandido para el detalle del proveedor: score global, desglose por
 * métrica medida (plazo, completitud) y el resumen legible que arma el motor.
 * La evaluación manual (estrellas) NO se reemplaza acá — sigue siendo su
 * propio bloque en la página; esto se agrega como una dimensión adicional,
 * no como su reemplazo (ver comentario de cabecera en `scorecardProveedor.ts`).
 */
export function ScorecardDetalle({ scorecard }: { scorecard: Scorecard | undefined }) {
  if (!scorecard || scorecard.confiabilidad === "sin_datos") {
    return (
      <div
        style={{
          padding: 16,
          borderRadius: 8,
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <ConfiabilidadBadge nivel="sin_datos" />
        <p style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)", margin: "8px 0 0" }}>
          Sin recepciones de OC registradas en el proyecto activo — no hay
          desempeño medido que mostrar todavía.
        </p>
      </div>
    );
  }

  const plazo = metrica(scorecard, "cumplimiento_plazo");
  const completitud = metrica(scorecard, "completitud");

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 8,
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-subtle)",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <TrendingUp size={14} style={{ color: "var(--primary)" }} />
          <span style={{ fontSize: "var(--tipo-cuerpo)", fontWeight: 700, color: "var(--text-primary)" }}>
            {scorecard.scoreGlobal}
          </span>
          <span style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)" }}>/ 100</span>
        </div>
        <ConfiabilidadBadge nivel={scorecard.confiabilidad} />
      </div>

      {plazo && plazo.muestras > 0 && (
        <MetricaRow etiqueta={plazo.etiqueta} valor={plazo.valor} muestras={plazo.muestras} />
      )}
      {completitud && completitud.muestras > 0 && (
        <MetricaRow
          etiqueta={completitud.etiqueta}
          valor={completitud.valor}
          muestras={completitud.muestras}
        />
      )}

      <p style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)", margin: 0 }}>
        {scorecard.resumen}
      </p>
    </div>
  );
}

function MetricaRow({
  etiqueta,
  valor,
  muestras,
}: {
  etiqueta: string;
  valor: number;
  muestras: number;
}) {
  const color =
    valor >= 80 ? "var(--status-success)" : valor >= 50 ? "var(--status-warning)" : "var(--status-error)";

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 8,
          fontSize: "var(--tipo-caption)",
          color: "var(--text-secondary)",
          marginBottom: 3.0,
        }}
      >
        <span>
          {etiqueta} <span style={{ color: "var(--text-muted)" }}>({muestras})</span>
        </span>
        <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{valor}%</span>
      </div>
      <div
        style={{
          height: 5,
          borderRadius: 99,
          background: "var(--border-subtle)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.min(100, Math.max(0, valor))}%`,
            background: color,
            borderRadius: 99,
          }}
        />
      </div>
    </div>
  );
}

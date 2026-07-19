"use client";

import React from "react";
import { DS, Especialidad } from "@/lib/design-system";
import {
  BookOpen,
  ChevronRight,
  Info,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Hash,
} from "lucide-react";

// ── Tipos ───────────────────────────────────────────────

interface MemoriaSection {
  id: string;
  titulo: string;
  nivel?: 1 | 2 | 3;
  children: React.ReactNode;
}

interface FormulaProps {
  expresion: string;
  variables?: Record<string, string>;
  resultado?: string;
  unidad?: string;
  referencia?: string;
}

interface CuadroProps {
  titulo: string;
  filas: Array<{ parametro: string; valor: string | number; unidad?: string }>;
  variant?: "neutral" | "highlight";
}

interface NormativaRefProps {
  codigo: string;
  descripcion: string;
  articulo?: string;
}

interface AlertaProps {
  tipo: "info" | "warning" | "success" | "danger";
  titulo?: string;
  children: React.ReactNode;
}

// ── Componente Principal ────────────────────────────────

interface MemoriaExplicativaProps {
  titulo: string;
  especialidad: Especialidad;
  sections?: MemoriaSection[];
  children: React.ReactNode;
}

export const MemoriaExplicativa: React.FC<MemoriaExplicativaProps> = ({
  titulo,
  especialidad,
  children,
}) => {
  const spec = DS.specialty[especialidad];

  return (
    <div
      style={{
        fontFamily: DS.fonts.body,
        color: DS.colors.text,
        lineHeight: 1.7,
      }}
    >
      {/* Título de sección de memoria */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 24,
          paddingBottom: 16,
          borderBottom: `2px solid ${spec.border}`,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: spec.bg,
            border: `1px solid ${spec.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <BookOpen size={18} color={spec.icon} strokeWidth={1.5} />
        </div>
        <div>
          <p
            style={{
              fontSize: 9,
              fontWeight: 700,
              color: spec.text,
              textTransform: "uppercase",
              letterSpacing: "0.15em",
              marginBottom: 2,
            }}
          >
            Memoria Explicativa
          </p>
          <h2
            style={{
              fontSize: 18,
              fontWeight: 800,
              color: DS.colors.primary,
              letterSpacing: "-0.02em",
              lineHeight: 1,
            }}
          >
            {titulo}
          </h2>
        </div>
      </div>

      {/* Contenido */}
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {children}
      </div>
    </div>
  );
};

// ── Encabezado de Sección ───────────────────────────────

export const SeccionMemoria: React.FC<{
  numero?: string;
  titulo: string;
  nivel?: 1 | 2;
  children: React.ReactNode;
}> = ({ numero, titulo, nivel = 1, children }) => {
  if (nivel === 2) {
    return (
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 12,
          }}
        >
          <ChevronRight size={14} color={DS.colors.textMuted} />
          <h4
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: DS.colors.textSecondary,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
            }}
          >
            {numero && (
              <span style={{ color: DS.colors.textFaint, marginRight: 6 }}>
                {numero}
              </span>
            )}
            {titulo}
          </h4>
        </div>
        <div style={{ paddingLeft: 22 }}>{children}</div>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 14,
        }}
      >
        {numero && (
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              background: DS.colors.primary,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: 9, fontWeight: 800, color: "#fff" }}>
              {numero}
            </span>
          </div>
        )}
        <h3
          style={{
            fontSize: 14,
            fontWeight: 800,
            color: DS.colors.primary,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          {titulo}
        </h3>
      </div>
      <div style={{ paddingLeft: numero ? 34 : 0 }}>{children}</div>
    </div>
  );
};

// ── Párrafo de Memoria ──────────────────────────────────

export const ParrafoMemoria: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p
    style={{
      fontSize: 13,
      color: DS.colors.textSecondary,
      lineHeight: 1.75,
      marginBottom: 12,
    }}
  >
    {children}
  </p>
);

// ── Fórmula Técnica ─────────────────────────────────────

export const FormulaMemoria: React.FC<FormulaProps> = ({
  expresion,
  variables,
  resultado,
  unidad,
  referencia,
}) => (
  <div
    style={{
      margin: "16px 0",
      borderRadius: DS.radius.md,
      border: `1px solid ${DS.colors.border}`,
      overflow: "hidden",
    }}
  >
    {/* Expresión matemática */}
    <div
      style={{
        background: DS.colors.surfaceMuted,
        padding: "14px 20px",
        borderBottom: variables ? `1px solid ${DS.colors.border}` : "none",
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <Hash size={14} color={DS.colors.primary} />
      <code
        style={{
          fontFamily: DS.fonts.mono,
          fontSize: 14,
          fontWeight: 600,
          color: DS.colors.primary,
          letterSpacing: "0.04em",
        }}
      >
        {expresion}
      </code>
      {resultado && (
        <>
          <span
            style={{
              color: DS.colors.textFaint,
              fontSize: 14,
              margin: "0 4px",
            }}
          >
            =
          </span>
          <strong
            style={{
              fontFamily: DS.fonts.mono,
              fontSize: 14,
              color: DS.colors.success,
              fontWeight: 800,
            }}
          >
            {resultado}
          </strong>
          {unidad && (
            <span
              style={{
                fontSize: 12,
                color: DS.colors.textMuted,
                marginLeft: 2,
              }}
            >
              {unidad}
            </span>
          )}
        </>
      )}
      {referencia && (
        <span
          style={{
            marginLeft: "auto",
            fontSize: 10,
            color: DS.colors.textFaint,
            fontStyle: "italic",
          }}
        >
          {referencia}
        </span>
      )}
    </div>

    {/* Variables */}
    {variables && Object.keys(variables).length > 0 && (
      <div style={{ padding: "12px 20px", background: "#ffffff" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px 24px",
          }}
        >
          {Object.entries(variables).map(([sym, desc]) => (
            <div
              key={sym}
              style={{ display: "flex", alignItems: "baseline", gap: 6 }}
            >
              <code
                style={{
                  fontFamily: DS.fonts.mono,
                  fontSize: 12,
                  fontWeight: 700,
                  color: DS.colors.primary,
                  background: DS.colors.infoBg,
                  padding: "1px 6px",
                  borderRadius: 4,
                }}
              >
                {sym}
              </code>
              <span style={{ fontSize: 11, color: DS.colors.textMuted }}>
                = {desc}
              </span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

// ── Cuadro de Parámetros ────────────────────────────────

export const CuadroParametros: React.FC<CuadroProps> = ({
  titulo,
  filas,
  variant = "neutral",
}) => (
  <div
    style={{
      margin: "16px 0",
      borderRadius: DS.radius.md,
      border: `1px solid ${DS.colors.border}`,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        padding: "10px 16px",
        background:
          variant === "highlight" ? DS.colors.primary : DS.colors.surfaceAlt,
        borderBottom: `1px solid ${DS.colors.border}`,
      }}
    >
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: variant === "highlight" ? "#ffffff" : DS.colors.primary,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
        }}
      >
        {titulo}
      </span>
    </div>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
      <tbody>
        {filas.map((fila, i) => (
          <tr
            key={i}
            style={{
              background: i % 2 === 0 ? "#ffffff" : DS.colors.surfaceAlt,
              borderBottom: `1px solid ${DS.colors.borderLight}`,
            }}
          >
            <td
              style={{
                padding: "9px 16px",
                color: DS.colors.textSecondary,
                fontWeight: 500,
                width: "55%",
              }}
            >
              {fila.parametro}
            </td>
            <td
              style={{
                padding: "9px 16px",
                fontFamily: DS.fonts.mono,
                fontWeight: 700,
                color: DS.colors.text,
                textAlign: "right",
              }}
            >
              {fila.valor}
              {fila.unidad && (
                <span
                  style={{
                    marginLeft: 6,
                    fontSize: 10,
                    fontWeight: 400,
                    color: DS.colors.textMuted,
                    fontFamily: DS.fonts.body,
                  }}
                >
                  {fila.unidad}
                </span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ── Referencia Normativa ────────────────────────────────

export const ReferenciaMemoria: React.FC<NormativaRefProps> = ({
  codigo,
  descripcion,
  articulo,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "flex-start",
      gap: 10,
      padding: "10px 14px",
      borderRadius: DS.radius.sm,
      background: DS.colors.infoBg,
      border: `1px solid ${DS.colors.infoBorder}`,
      margin: "8px 0",
    }}
  >
    <FileText
      size={14}
      color={DS.colors.info}
      style={{ marginTop: 1, flexShrink: 0 }}
    />
    <div>
      <span
        style={{
          fontSize: 11,
          fontWeight: 800,
          color: DS.colors.info,
          letterSpacing: "0.04em",
        }}
      >
        {codigo}
        {articulo && (
          <span
            style={{
              fontWeight: 500,
              marginLeft: 6,
              color: DS.colors.textMuted,
            }}
          >
            {articulo}
          </span>
        )}
      </span>
      <p style={{ fontSize: 11, color: DS.colors.textSecondary, marginTop: 2 }}>
        {descripcion}
      </p>
    </div>
  </div>
);

// ── Alerta / Nota ───────────────────────────────────────

export const AlertaMemoria: React.FC<AlertaProps> = ({
  tipo,
  titulo,
  children,
}) => {
  const config = {
    info: {
      bg: DS.colors.infoBg,
      border: DS.colors.infoBorder,
      color: DS.colors.info,
      Icon: Info,
    },
    warning: {
      bg: DS.colors.warningBg,
      border: DS.colors.warningBorder,
      color: DS.colors.warning,
      Icon: AlertTriangle,
    },
    success: {
      bg: DS.colors.successBg,
      border: DS.colors.successBorder,
      color: DS.colors.success,
      Icon: CheckCircle2,
    },
    danger: {
      bg: DS.colors.dangerBg,
      border: DS.colors.dangerBorder,
      color: DS.colors.danger,
      Icon: AlertTriangle,
    },
  }[tipo];

  const { Icon } = config;

  return (
    <div
      style={{
        display: "flex",
        gap: 12,
        padding: "12px 16px",
        borderRadius: DS.radius.md,
        background: config.bg,
        border: `1px solid ${config.border}`,
        margin: "12px 0",
      }}
    >
      <Icon
        size={16}
        color={config.color}
        style={{ marginTop: 2, flexShrink: 0 }}
      />
      <div>
        {titulo && (
          <p
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: config.color,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 4,
            }}
          >
            {titulo}
          </p>
        )}
        <div
          style={{
            fontSize: 12,
            color: DS.colors.textSecondary,
            lineHeight: 1.6,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

// ── Divider ─────────────────────────────────────────────

export const DividerMemoria: React.FC<{ label?: string }> = ({ label }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      margin: "4px 0",
    }}
  >
    <div style={{ flex: 1, height: 1, background: DS.colors.borderLight }} />
    {label && (
      <span
        style={{
          fontSize: 9,
          fontWeight: 700,
          color: DS.colors.textFaint,
          textTransform: "uppercase",
          letterSpacing: "0.15em",
        }}
      >
        {label}
      </span>
    )}
    <div style={{ flex: 1, height: 1, background: DS.colors.borderLight }} />
  </div>
);

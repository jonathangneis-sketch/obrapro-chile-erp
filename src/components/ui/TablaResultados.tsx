import React from "react";
import { DS } from "@/lib/design-system";
import { CheckCircle2, XCircle, AlertCircle, Minus } from "lucide-react";

export interface FilaResultado {
  descripcion: string;
  valorCalculado: number | string;
  unidad: string;
  limiteNormativo: string;
  cumple: boolean;
  normativa: string;
  nota?: string; // opcional: nota aclaratoria
}

interface TablaResultadosProps {
  titulo?: string;
  descripcion?: string;
  resultados: FilaResultado[];
  compact?: boolean;
}

export const TablaResultados: React.FC<TablaResultadosProps> = ({
  titulo,
  descripcion,
  resultados,
  compact = false,
}) => {
  const totalOk = resultados.filter((r) => r.cumple).length;
  const totalFail = resultados.filter((r) => !r.cumple).length;
  const allOk = totalFail === 0;

  const py = compact ? "8px" : "12px";
  const px = compact ? "12px" : "16px";
  const fs = compact ? 11 : 12;

  return (
    <div
      className="@container"
      style={{
        width: "100%",
        marginBottom: 28,
        borderRadius: DS.radius.md,
        border: `1px solid ${DS.colors.border}`,
        overflow: "hidden",
        boxShadow: DS.shadow.sm,
      }}
    >
      {/* Encabezado de tabla */}
      {(titulo || descripcion) && (
        <div
          style={{
            background: DS.colors.surfaceAlt,
            borderBottom: `1px solid ${DS.colors.border}`,
            padding: "14px clamp(12px, 4cqi, 20px)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <div style={{ minWidth: 0, flex: "1 1 200px" }}>
            {titulo && (
              <h3
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: DS.colors.primary,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  marginBottom: descripcion ? 3 : 0,
                }}
              >
                {titulo}
              </h3>
            )}
            {descripcion && (
              <p
                style={{
                  fontSize: 11,
                  color: DS.colors.textMuted,
                  lineHeight: 1.5,
                }}
              >
                {descripcion}
              </p>
            )}
          </div>
          {/* Resumen rápido */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <StatusChip label={`${totalOk} OK`} variant="success" />
            {totalFail > 0 && (
              <StatusChip label={`${totalFail} ✗`} variant="danger" />
            )}
          </div>
        </div>
      )}

      {/* Tabla */}
      <div style={{ overflowX: "auto" }}>
        <div className="overflow-x-auto">
          <table
            style={{ width: "100%", minWidth: 560, borderCollapse: "collapse", fontSize: fs }}
          >
            <thead>
              <tr
                style={{
                  background: DS.colors.primary,
                  color: "#ffffff",
                }}
              >
                <th
                  style={{
                    ...thStyle,
                    paddingTop: 11,
                    paddingBottom: 11,
                    paddingLeft: 20,
                    width: "34%",
                  }}
                >
                  Parámetro / Descripción
                </th>
                <th style={{ ...thStyle, width: "16%" }}>Valor Calculado</th>
                <th style={{ ...thStyle, width: "16%" }}>Límite / Exigencia</th>
                <th style={{ ...thStyle, width: "22%" }}>Referencia Normativa</th>
                <th style={{ ...thStyle, textAlign: "center", width: "12%" }}>
                  Estado
                </th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((res, idx) => {
                const isEven = idx % 2 === 0;
                return (
                  <tr
                    key={idx}
                    style={{
                      background: isEven ? "#ffffff" : DS.colors.surfaceAlt,
                      borderBottom: `1px solid ${DS.colors.borderLight}`,
                      transition: "background 0.15s",
                    }}
                  >
                    {/* Descripción */}
                    <td
                      style={{
                        padding: `${py} ${px} ${py} 20px`,
                        color: DS.colors.text,
                        fontWeight: 500,
                        lineHeight: 1.5,
                        verticalAlign: "top",
                      }}
                    >
                      {res.descripcion}
                      {res.nota && (
                        <div
                          style={{
                            marginTop: 3,
                            fontSize: 10,
                            color: DS.colors.textFaint,
                            fontStyle: "italic",
                          }}
                        >
                          {res.nota}
                        </div>
                      )}
                    </td>
  
                    {/* Valor Calculado */}
                    <td
                      style={{
                        padding: `${py} ${px}`,
                        fontFamily: DS.fonts.mono,
                        fontWeight: 700,
                        fontSize: fs,
                        color: DS.colors.textSecondary,
                        verticalAlign: "top",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {res.valorCalculado}
                      {res.unidad && (
                        <span
                          style={{
                            fontWeight: 400,
                            color: DS.colors.textMuted,
                            fontSize: fs - 1,
                            marginLeft: 4,
                          }}
                        >
                          {res.unidad}
                        </span>
                      )}
                    </td>
  
                    {/* Límite */}
                    <td
                      style={{
                        padding: `${py} ${px}`,
                        fontFamily: DS.fonts.mono,
                        fontSize: fs,
                        color: DS.colors.textMuted,
                        verticalAlign: "top",
                      }}
                    >
                      {res.limiteNormativo === "N/A" ? (
                        <span
                          style={{ color: DS.colors.textFaint, fontSize: fs - 1 }}
                        >
                          Informativo
                        </span>
                      ) : (
                        res.limiteNormativo
                      )}
                    </td>
  
                    {/* Normativa */}
                    <td
                      style={{
                        padding: `${py} ${px}`,
                        fontSize: 10,
                        color: DS.colors.textMuted,
                        verticalAlign: "top",
                        lineHeight: 1.5,
                      }}
                    >
                      {res.normativa}
                    </td>
  
                    {/* Estado */}
                    <td
                      style={{
                        padding: `${py} ${px}`,
                        textAlign: "center",
                        verticalAlign: "top",
                      }}
                    >
                      {res.limiteNormativo === "N/A" ? (
                        <EstadoBadge variant="info" />
                      ) : res.cumple ? (
                        <EstadoBadge variant="success" />
                      ) : (
                        <EstadoBadge variant="danger" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Resumen de verificación */}
      <div
        style={{
          padding: "10px 20px",
          background: allOk ? DS.colors.successBg : DS.colors.dangerBg,
          borderTop: `1px solid ${allOk ? DS.colors.successBorder : DS.colors.dangerBorder}`,
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        {allOk ? (
          <CheckCircle2 size={14} color={DS.colors.success} />
        ) : (
          <AlertCircle size={14} color={DS.colors.danger} />
        )}
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: allOk ? DS.colors.success : DS.colors.danger,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          {allOk
            ? `Verificación completa — ${totalOk} de ${resultados.length} parámetros cumplen exigencias normativas`
            : `Atención — ${totalFail} parámetro(s) no cumplen la normativa vigente`}
        </span>
      </div>
    </div>
  );
};

// ── Helpers ──────────────────────────────────────────────

const thStyle: React.CSSProperties = {
  padding: "11px 16px",
  fontSize: 10,
  fontWeight: 700,
  textTransform: "uppercase" as const,
  letterSpacing: "0.1em",
  textAlign: "left",
  borderRight: "1px solid rgba(255,255,255,0.08)",
};

const EstadoBadge = ({
  variant,
}: {
  variant: "success" | "danger" | "info";
}) => {
  const config = {
    success: {
      bg: DS.colors.successBg,
      border: DS.colors.successBorder,
      color: DS.colors.success,
      label: "CUMPLE",
      Icon: CheckCircle2,
    },
    danger: {
      bg: DS.colors.dangerBg,
      border: DS.colors.dangerBorder,
      color: DS.colors.danger,
      label: "NO CUMPLE",
      Icon: XCircle,
    },
    info: {
      bg: DS.colors.infoBg,
      border: DS.colors.infoBorder,
      color: DS.colors.info,
      label: "INFO",
      Icon: Minus,
    },
  }[variant];

  const { Icon } = config;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "3px 8px",
        borderRadius: 6,
        background: config.bg,
        border: `1px solid ${config.border}`,
        color: config.color,
        fontSize: 9.5,
        fontWeight: 800,
        letterSpacing: "0.08em",
        whiteSpace: "nowrap",
      }}
    >
      <Icon size={11} strokeWidth={2.5} />
      {config.label}
    </div>
  );
};

const StatusChip = ({
  label,
  variant,
}: {
  label: string;
  variant: "success" | "danger";
}) => {
  const colors = {
    success: {
      bg: DS.colors.successBg,
      border: DS.colors.successBorder,
      color: DS.colors.success,
    },
    danger: {
      bg: DS.colors.dangerBg,
      border: DS.colors.dangerBorder,
      color: DS.colors.danger,
    },
  }[variant];
  return (
    <div
      style={{
        padding: "3px 10px",
        borderRadius: 20,
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        fontSize: 10,
        fontWeight: 700,
        color: colors.color,
      }}
    >
      {label}
    </div>
  );
};

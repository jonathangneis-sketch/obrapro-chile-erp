import type {
  ResumenAgingSaldos,
  TramoAging,
} from "@/lib/domain/finanzas/agingSaldos";
import { formatCLP, formatPorcentaje } from "@/lib/formato";
import { B2BPanel } from "@/components/b2b/B2BPanel";

/**
 * Tabla de antigüedad de saldos para CxC y CxP.
 *
 * No es un gráfico: en cobranza y pagos lo que se necesita es el monto exacto
 * por tramo para decidir a quién apurar y qué se puede pagar. Las cifras van
 * en mono y alineadas a la derecha para compararlas en columna.
 */

const ETIQUETAS: Record<TramoAging, string> = {
  corriente: "Por vencer",
  d1_30: "1–30 días",
  d31_60: "31–60 días",
  d61_90: "61–90 días",
  d90_mas: "Más de 90 días",
};

const TONOS: Record<TramoAging, string> = {
  corriente: "var(--status-success)",
  d1_30: "var(--status-warning)",
  d31_60: "var(--status-warning)",
  d61_90: "var(--status-error)",
  d90_mas: "var(--status-error)",
};

export interface AgingSaldosProps {
  titulo: string;
  resumen: ResumenAgingSaldos;
  /** Nota al pie; por defecto explica de dónde sale el vencimiento. */
  nota?: string;
}

export function AgingSaldos({ titulo, resumen, nota }: AgingSaldosProps) {
  const porcentaje = (monto: number) =>
    resumen.total > 0
      ? formatPorcentaje((monto / resumen.total) * 100, 1)
      : "—";

  const celdaCifra = {
    padding: "9px 0",
    textAlign: "right" as const,
    fontFamily: "var(--font-mono)",
    fontSize: "var(--tipo-caption)",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap" as const,
  };

  return (
    <B2BPanel relleno="normal">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h3
            style={{
              margin: 0,
              fontSize: "var(--tipo-caption)",
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--text-primary)",
            }}
          >
            {titulo}
          </h3>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: "var(--tipo-caption)",
              color: "var(--text-muted)",
            }}
          >
            {resumen.cantidad} documento{resumen.cantidad === 1 ? "" : "s"}{" "}
            pendiente{resumen.cantidad === 1 ? "" : "s"}
          </p>
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "var(--tipo-caption)",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-muted)",
            }}
          >
            Total pendiente
          </div>
          <div
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "var(--tipo-titulo)",
              fontWeight: 700,
              lineHeight: 1.2,
              color: "var(--text-primary)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {formatCLP(resumen.total)}
          </div>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            minWidth: 520,
            borderCollapse: "collapse",
          }}
        >
          <thead>
            <tr>
              {["Tramo", "Documentos", "Monto", "% del total"].map(
                (encabezado, indice) => (
                  <th
                    key={encabezado}
                    scope="col"
                    style={{
                      padding: "7px 0",
                      textAlign: indice === 0 ? "left" : "right",
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      color: "var(--text-muted)",
                      borderBottom: "1px solid var(--border-default)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {encabezado}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {resumen.tramos.map((tramo) => (
              <tr
                key={tramo.tramo}
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
              >
                <td style={{ padding: "9px 12px 9px 0", minWidth: 140 }}>
                  <span
                    aria-hidden
                    style={{
                      display: "inline-block",
                      width: 3,
                      height: 11,
                      marginRight: 8,
                      verticalAlign: "-1px",
                      background: TONOS[tramo.tramo],
                    }}
                  />
                  <span
                    style={{
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 600,
                      color: "var(--text-secondary)",
                    }}
                  >
                    {ETIQUETAS[tramo.tramo]}
                  </span>
                </td>
                <td
                  style={{
                    ...celdaCifra,
                    color: "var(--text-secondary)",
                  }}
                >
                  {tramo.cantidad}
                </td>
                <td
                  style={{
                    ...celdaCifra,
                    paddingLeft: 14,
                    fontWeight: 700,
                    color:
                      tramo.tramo === "corriente"
                        ? "var(--text-primary)"
                        : TONOS[tramo.tramo],
                  }}
                >
                  {formatCLP(tramo.monto)}
                </td>
                <td
                  style={{
                    ...celdaCifra,
                    paddingLeft: 14,
                    color: "var(--text-muted)",
                  }}
                >
                  {porcentaje(tramo.monto)}
                </td>
              </tr>
            ))}
            {resumen.sinFecha.cantidad > 0 && (
              <tr style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                <td style={{ padding: "9px 12px 9px 0" }}>
                  <span
                    aria-hidden
                    style={{
                      display: "inline-block",
                      width: 3,
                      height: 11,
                      marginRight: 8,
                      verticalAlign: "-1px",
                      background: "var(--text-muted)",
                    }}
                  />
                  <span
                    style={{
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 600,
                      color: "var(--text-secondary)",
                    }}
                  >
                    Sin fecha válida
                  </span>
                </td>
                <td
                  style={{ ...celdaCifra, color: "var(--text-secondary)" }}
                >
                  {resumen.sinFecha.cantidad}
                </td>
                <td
                  style={{
                    ...celdaCifra,
                    paddingLeft: 14,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  {formatCLP(resumen.sinFecha.monto)}
                </td>
                <td
                  style={{
                    ...celdaCifra,
                    paddingLeft: 14,
                    color: "var(--text-muted)",
                  }}
                >
                  {porcentaje(resumen.sinFecha.monto)}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: "2px solid var(--border-default)" }}>
              <td
                style={{
                  padding: "10px 12px 0 0",
                  fontSize: "var(--tipo-caption)",
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  color: "var(--text-secondary)",
                }}
              >
                Total
              </td>
              <td
                style={{
                  ...celdaCifra,
                  paddingTop: 10,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                }}
              >
                {resumen.cantidad}
              </td>
              <td
                style={{
                  ...celdaCifra,
                  paddingTop: 10,
                  paddingLeft: 14,
                  fontWeight: 800,
                  color: "var(--text-primary)",
                }}
              >
                {formatCLP(resumen.total)}
              </td>
              <td
                style={{
                  ...celdaCifra,
                  paddingTop: 10,
                  paddingLeft: 14,
                  color: "var(--text-muted)",
                }}
              >
                {porcentaje(resumen.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 16px",
          alignItems: "baseline",
          marginTop: 12,
        }}
      >
        <span
          style={{
            fontSize: "var(--tipo-caption)",
            fontWeight: 700,
            color: "var(--text-secondary)",
          }}
        >
          Vencido: {formatCLP(resumen.montoVencido)} ·{" "}
          {formatPorcentaje(resumen.porcentajeVencido, 1)} del total
        </span>
        <span style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)", minWidth: 0 }}>
          {nota ??
            "Si el documento no trae vencimiento explícito, se usa la emisión + 30 días corridos (Ley 21.131). Sin fecha válida queda fuera de los tramos."}
        </span>
      </div>
    </B2BPanel>
  );
}

"use client";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { F29Calculator } from "@/lib/domain/economia/f29Calculator";
import { Gasto, EstadoDePago, F29Resumen } from "@/types/finanzas";
import {
  BarChart3,
  TrendingDown,
  TrendingUp,
  Calculator,
  Info,
  Loader2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ExportPDFButton } from "@/components/ui/ExportPDFButton";

const sty = {
  page: {
    maxWidth: 1600,
    margin: "0 auto",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap" as const,
    gap: "1rem",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--text-primary)",
    fontSize: "1.25rem",
    fontWeight: 700,
  },
  subtitle: {
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    marginTop: "0.25rem",
  },
  periodBar: {
    display: "flex",
    alignItems: "center",
    gap: "0.75rem",
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.5rem 1rem",
  },
  label: {
    color: "var(--text-muted)",
    fontSize: "0.7rem",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
  },
  input: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.35rem 0.5rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
  },
  leftCol: { display: "flex", flexDirection: "column" as const, gap: "1.5rem" },
  rightCol: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  debitBox: {
    background: "var(--bg-surface)",
    border: "1px solid var(--status-error)",
    borderRadius: "0.75rem",
    overflow: "hidden",
  },
  creditBox: {
    background: "var(--bg-surface)",
    border: "1px solid var(--status-success)",
    borderRadius: "0.75rem",
    overflow: "hidden",
  },
  boxHead: {
    padding: "0.75rem 1rem",
    borderBottom: "1px solid var(--border-subtle)",
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    fontWeight: 600,
    fontSize: "0.875rem",
  },
  boxBody: {
    padding: "1.5rem",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 120,
  },
  bigNum: {
    fontFamily: "var(--font-mono, monospace)",
    fontSize: "1.75rem",
    fontWeight: 900,
    letterSpacing: "-0.02em",
    whiteSpace: "nowrap" as const,
    fontVariantNumeric: "tabular-nums",
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  numLabel: {
    fontSize: "0.65rem",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.08em",
    color: "var(--text-muted)",
    marginTop: "0.5rem",
  },
  calcBox: {
    background: "var(--bg-elevated)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    overflow: "hidden",
  },
  calcHead: {
    padding: "0.75rem 1.25rem",
    borderBottom: "1px solid var(--border-default)",
  },
  calcBody: {
    padding: "1.25rem",
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.75rem",
  },
  calcRow: {
    display: "flex",
    flexWrap: "wrap" as const,
    justifyContent: "space-between",
    alignItems: "center",
    columnGap: "0.75rem",
    rowGap: "0.25rem",
    fontSize: "0.875rem",
  },
  divider: {
    height: 1,
    background: "var(--border-default)",
    margin: "0.25rem 0",
  },
  totalBox: {
    background: "var(--bg-base)",
    borderTop: "1px solid var(--border-default)",
    padding: "1.25rem",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "1rem",
  },
  infoBox: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.75rem 1rem",
    display: "flex",
    gap: "0.75rem",
    alignItems: "flex-start",
    fontSize: "0.75rem",
    color: "var(--text-secondary)",
    lineHeight: 1.5,
  },
  pdfHead: { display: "none" },
};

const formatCLP = (n: number) => formatCLPCanonical(n);

export function F29ConsolidadoView({ projectId }: { projectId: string }) {
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [edps, setEdps] = useState<EstadoDePago[]>([]);
  const [loading, setLoading] = useState(true);
  const [mesCorte, setMesCorte] = useState<string>(
    new Date().toISOString().substring(0, 7),
  );
  const [tasaPPM, setTasaPPM] = useState<number>(1.5);
  const [remanente, setRemanente] = useState<number>(0);

  const repo = finanzasApplicationService;

  async function loadData() {
    setLoading(true);
    try {
      const [g, e] = await Promise.all([
        repo.listGastos(projectId),
        repo.listEstadosDePago(projectId),
      ]);
      setGastos(g);
      setEdps(e);
    } catch (error: unknown) {
      console.error(error);
      toast.error(
        "No se pudieron cargar los datos del F29 (gastos y estados de pago). Revisa tu conexión y recarga.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setTimeout(() => void loadData(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const resumen: F29Resumen | null = useMemo(() => {
    if (loading) return null;
    return F29Calculator.calcular(mesCorte, gastos, edps, {
      tasaPPM,
      remanenteMesAnterior: remanente,
    });
  }, [gastos, edps, mesCorte, tasaPPM, remanente, loading]);

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          height: "50dvh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2
          size={32}
          className="animate-spin"
          style={{ color: "var(--text-muted)" }}
        />
      </div>
    );
  }

  return (
    <div id="f29-report-container" className="p-4 @md:p-6" style={sty.page}>
      {/* Membrete para PDF (oculto en pantalla) */}
      <div className="pdf-include" style={sty.pdfHead}>
        <h1
          style={{
            fontSize: "2rem",
            fontWeight: 900,
            color: "var(--text-primary)",
          }}
        >
          ObraPro Chile
        </h1>
        <p
          style={{
            fontSize: "0.875rem",
            color: "var(--text-secondary)",
            marginTop: "0.25rem",
          }}
        >
          Reporte Tributario F29 — Consolidado de Obra
        </p>
        <p
          style={{
            fontSize: "0.75rem",
            color: "var(--text-muted)",
            marginTop: "0.125rem",
          }}
        >
          Documento generado el {formatFechaConOpciones(new Date())}
        </p>
      </div>

      {/* Header */}
      <div style={sty.header}>
        <div style={{ minWidth: 0 }}>
          <div style={sty.titleRow}>
            <BarChart3 size={22} style={{ color: "var(--primary)" }} />
            <span>Consolidado F29</span>
          </div>
          <p style={sty.subtitle}>
            Cálculo proyectado del Formulario 29 cruzando IVA Débito (Ventas) e
            IVA Crédito (Compras).
          </p>
        </div>
        <div style={sty.periodBar}>
          <span style={sty.label}>Período</span>
          <input
            type="month"
            aria-label="Período"
            value={mesCorte}
            onChange={(e) => setMesCorte(e.target.value)}
            style={sty.input}
          />
        </div>
      </div>

      <div
        className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
        style={{ gap: "1.5rem" }}
      >
        {/* Col izquierda: Parámetros */}
        <div style={{ ...sty.leftCol, minWidth: 0 }}>
          <Card>
            <CardHeader
              style={{
                background: "var(--bg-base)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <CardTitle
                style={{
                  fontSize: "0.875rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  color: "var(--text-primary)",
                }}
              >
                <Calculator size={16} style={{ color: "var(--text-muted)" }} />
                Parámetros Tributarios
              </CardTitle>
            </CardHeader>
            <CardContent
              style={{
                paddingTop: "1rem",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              <div>
                <label htmlFor="f29-tasa-ppm" style={sty.label}>Tasa PPM (%)</label>
                <input
                  id="f29-tasa-ppm"
                  type="number"
                  step="0.1"
                  value={tasaPPM}
                  onChange={(e) => setTasaPPM(parseFloat(e.target.value) || 0)}
                  style={{
                    ...sty.input,
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "0.25rem",
                  }}
                />
                <p
                  style={{
                    fontSize: "0.7rem",
                    color: "var(--text-muted)",
                    marginTop: "0.25rem",
                  }}
                >
                  Pago Provisional Mensual sobre Ventas Netas.
                </p>
              </div>
              <div>
                <label htmlFor="f29-remanente" style={sty.label}>Remanente Mes Anterior (CLP)</label>
                <input
                  id="f29-remanente"
                  type="number"
                  value={remanente}
                  onChange={(e) => setRemanente(parseInt(e.target.value) || 0)}
                  style={{
                    ...sty.input,
                    width: "100%",
                    boxSizing: "border-box",
                    marginTop: "0.25rem",
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <div style={sty.infoBox}>
            <Info
              size={16}
              style={{ color: "var(--primary)", flexShrink: 0, marginTop: 1 }}
            />
            <span>
              <strong>Nota:</strong> Cálculo proyectado basado en los Estados de
              Pago facturados y los Gastos registrados en ObraPro. El cálculo
              tributario definitivo puede variar según la información contable
              oficial del SII.
            </span>
          </div>
        </div>

        {/* Col derecha: Cálculo */}
        <div style={{ ...sty.rightCol, minWidth: 0 }}>
          {resumen && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
            >
              {/* Débito / Crédito */}
              <div
                className="grid grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-1 @6xl:grid-cols-2"
                style={{ gap: "1rem" }}
              >
                <div style={sty.debitBox}>
                  <div style={{ ...sty.boxHead, color: "var(--status-error)" }}>
                    <TrendingUp size={16} />
                    Ventas (IVA Débito)
                  </div>
                  <div style={sty.boxBody}>
                    <div
                      style={{ ...sty.bigNum, color: "var(--status-error)" }}
                    >
                      {formatCLP(resumen.totalIvaDebito)}
                    </div>
                    <div style={sty.numLabel}>IVA a favor del Fisco</div>
                  </div>
                </div>
                <div style={sty.creditBox}>
                  <div
                    style={{ ...sty.boxHead, color: "var(--status-success)" }}
                  >
                    <TrendingDown size={16} />
                    Compras (IVA Crédito)
                  </div>
                  <div style={sty.boxBody}>
                    <div
                      style={{ ...sty.bigNum, color: "var(--status-success)" }}
                    >
                      {formatCLP(resumen.totalIvaCredito)}
                    </div>
                    <div style={sty.numLabel}>IVA a favor de la Empresa</div>
                  </div>
                </div>
              </div>

              {/* Cálculo de Impuestos */}
              <div style={sty.calcBox}>
                <div style={sty.calcHead}>
                  <span
                    style={{ ...sty.label, color: "var(--text-secondary)" }}
                  >
                    Cálculo de Impuestos
                  </span>
                </div>
                <div style={sty.calcBody}>
                  <div style={sty.calcRow}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      Posición IVA (Débito − Crédito)
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        color: "var(--text-primary)",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatCLP(
                        resumen.totalIvaDebito - resumen.totalIvaCredito,
                      )}
                    </span>
                  </div>
                  {resumen.remanenteMesAnterior > 0 && (
                    <div style={sty.calcRow}>
                      <span style={{ color: "var(--text-secondary)" }}>
                        Remanente Mes Anterior
                      </span>
                      <span
                        style={{
                          fontFamily: "var(--font-mono, monospace)",
                          color: "var(--status-success)",
                          fontWeight: 600,
                        }}
                      >
                        −{formatCLP(resumen.remanenteMesAnterior)}
                      </span>
                    </div>
                  )}
                  <div style={sty.divider} />
                  <div style={sty.calcRow}>
                    <span
                      style={{ color: "var(--text-primary)", fontWeight: 600 }}
                    >
                      IVA Determinado
                    </span>
                    {resumen.ivaAPagar < 0 ? (
                      <span
                        style={{
                          fontFamily: "var(--font-mono, monospace)",
                          color: "var(--status-success)",
                          background:
                            "color-mix(in srgb, var(--status-success) 10%, transparent)",
                          border:
                            "1px solid color-mix(in srgb, var(--status-success) 30%, transparent)",
                          borderRadius: "0.25rem",
                          padding: "0.1rem 0.5rem",
                          fontWeight: 700,
                        }}
                      >
                        Remanente: {formatCLP(Math.abs(resumen.ivaAPagar))}
                      </span>
                    ) : (
                      <span
                        style={{
                          fontFamily: "var(--font-mono, monospace)",
                          color: "var(--status-error)",
                          fontWeight: 700,
                        }}
                      >
                        {formatCLP(resumen.ivaAPagar)}
                      </span>
                    )}
                  </div>
                  <div style={sty.calcRow}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      PPM ({resumen.tasaPPM}%)
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {formatCLP(resumen.totalPPM)}
                    </span>
                  </div>
                  <div style={sty.calcRow}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      Retenciones Honorarios (15.25% · Ley 21.133, 2026)
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {formatCLP(resumen.totalRetencionesHonorarios)}
                    </span>
                  </div>
                </div>

                <div style={sty.totalBox}>
                  <div style={{ minWidth: 0, maxWidth: "100%" }}>
                    <div style={{ ...sty.label, marginBottom: "0.25rem" }}>
                      Total a Pagar (SII)
                    </div>
                    <div
                      style={{
                        fontFamily: "var(--font-mono, monospace)",
                        fontSize: "2rem",
                        fontWeight: 900,
                        color: "var(--text-primary)",
                        letterSpacing: "-0.03em",
                        whiteSpace: "nowrap",
                        fontVariantNumeric: "tabular-nums",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {formatCLP(resumen.impuestoTotalDeterminado)}
                    </div>
                  </div>
                  <ExportPDFButton
                    targetElementId="f29-report-container"
                    filename={`F29_${mesCorte}.pdf`}
                    label="Exportar Borrador F29"
                    className="bg-[var(--text-primary)] hover:opacity-90 text-[var(--bg-surface)] border-transparent px-6 py-3"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

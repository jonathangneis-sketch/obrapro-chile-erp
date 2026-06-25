"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { motion } from "framer-motion";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import {
  Wallet, TrendingUp, TrendingDown, Clock, FileText, AlertCircle
} from "lucide-react";
import Link from "next/link";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Factura {
  id: string;
  numeroFactura: string;
  entidad: string;
  tipo: string;         // "Emitida" | "Recibida" | "Emitida (Venta)" | "Recibida (Compra)"
  monto: number;
  fechaEmision: string; // ISO string: "2026-05-15T..."
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  organizationId: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatCLP = (val: number): string =>
  val.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

const formatMillones = (val: number): string => {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return formatCLP(val);
};

const MESES_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const isEmitida = (tipo: string) => tipo.toLowerCase().startsWith("emitida");
const isRecibida = (tipo: string) => tipo.toLowerCase().startsWith("recibida");

// Últimos N meses: devuelve array [{label, yearMonth}, ...]
function getUltimosNMeses(n: number): { label: string; yearMonth: string }[] {
  const result: { label: string; yearMonth: string }[] = [];
  const hoy = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    result.push({
      label: MESES_ES[d.getMonth()],
      yearMonth: `${d.getFullYear()}-${mm}`,
    });
  }
  return result;
}

// ─── Tooltip personalizado ────────────────────────────────────────────────────

interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function CustomBarTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "var(--bg-elevated)",
      border: "1px solid var(--border-default)",
      borderRadius: "8px",
      padding: "10px 14px",
      fontSize: "12px",
      color: "var(--text-primary)",
      boxShadow: "var(--shadow-card)",
    }}>
      <p style={{ fontWeight: 700, marginBottom: "6px", color: "var(--text-secondary)" }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color, margin: "2px 0" }}>
          {p.name}: {formatCLP(p.value)}
        </p>
      ))}
    </div>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  color?: string;
  index: number;
}

function KpiCard({ icon, label, value, sub, color, index }: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: index * 0.06 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: "12px",
        padding: "20px 24px",
        boxShadow: "var(--shadow-card)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <div style={{
          width: "36px", height: "36px", borderRadius: "8px",
          background: color ? `${color}18` : "var(--primary-muted, rgba(45,107,228,0.1))",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: color ?? "var(--primary)",
          flexShrink: 0,
        }}>
          {icon}
        </div>
        <span style={{ fontSize: "10.5px", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {label}
        </span>
      </div>
      <p style={{ fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)", fontSize: "22px", fontWeight: 700, color: color ?? "var(--text-primary)", margin: 0 }}>
        {value}
      </p>
      {sub && (
        <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: 0 }}>{sub}</p>
      )}
    </motion.div>
  );
}

// ─── Módulo principal ─────────────────────────────────────────────────────────

function TesoreriaModule() {
  const { user, sesion } = useAuth();
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const q = query(
          collection(db, "finanzas_facturacion"),
          where("organizationId", "==", sesion.organizationId)
        );
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Factura));
        setFacturas(docs);
      } catch (err) {
        console.error("[Tesoreria] Error Firestore:", err);
        // Permiso denegado u otro error → mostrar vacío sin crash
        setFacturas([]);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const hoy = new Date();
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;

  const kpis = useMemo(() => {
    const saldoDisponible =
      facturas.filter(f => isEmitida(f.tipo) && f.estado === "Pagada").reduce((s, f) => s + f.monto, 0)
      - facturas.filter(f => isRecibida(f.tipo) && f.estado === "Pagada").reduce((s, f) => s + f.monto, 0);

    const ingresosMes = facturas
      .filter(f => isEmitida(f.tipo) && f.estado === "Pagada" && f.fechaEmision.startsWith(mesActual))
      .reduce((s, f) => s + f.monto, 0);

    const egresosMes = facturas
      .filter(f => isRecibida(f.tipo) && f.estado === "Pagada" && f.fechaEmision.startsWith(mesActual))
      .reduce((s, f) => s + f.monto, 0);

    const pendienteCobrar = facturas
      .filter(f => isEmitida(f.tipo) && f.estado === "Pendiente")
      .reduce((s, f) => s + f.monto, 0);

    return { saldoDisponible, ingresosMes, egresosMes, pendienteCobrar };
  }, [facturas, mesActual]);

  // ── Datos gráfico (últimos 6 meses) ───────────────────────────────────────
  const meses6 = getUltimosNMeses(6);
  const chartData = useMemo(() => {
    return meses6.map(({ label, yearMonth }) => {
      const ingresos = facturas
        .filter(f => isEmitida(f.tipo) && f.estado === "Pagada" && f.fechaEmision.startsWith(yearMonth))
        .reduce((s, f) => s + f.monto, 0);
      const egresos = facturas
        .filter(f => isRecibida(f.tipo) && f.estado === "Pagada" && f.fechaEmision.startsWith(yearMonth))
        .reduce((s, f) => s + f.monto, 0);
      return { mes: label, Ingresos: ingresos, Egresos: egresos };
    });
  }, [facturas, meses6]);

  // ── Movimientos recientes (últimas 20, desc por fecha) ─────────────────────
  const movimientos = useMemo(() => {
    return [...facturas]
      .sort((a, b) => new Date(b.fechaEmision).getTime() - new Date(a.fechaEmision).getTime())
      .slice(0, 20);
  }, [facturas]);

  // ── Estado vacío ──────────────────────────────────────────────────────────
  const isEmpty = !loading && facturas.length === 0;

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div style={{ height: "32px", width: "200px", background: "var(--bg-elevated)", borderRadius: "8px", animation: "pulse 1.5s infinite" }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
          {[0, 1, 2, 3].map(i => (
            <div key={i} style={{ height: "100px", background: "var(--bg-elevated)", borderRadius: "12px", animation: "pulse 1.5s infinite" }} />
          ))}
        </div>
        <div style={{ height: "280px", background: "var(--bg-elevated)", borderRadius: "12px", animation: "pulse 1.5s infinite" }} />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <h1 style={{ fontFamily: "var(--font-display, 'Sora', sans-serif)", fontSize: "22px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
          Tesorería
        </h1>
        <p style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "4px" }}>
          Saldo y movimientos de caja
        </p>
      </motion.div>

      {/* ── KPI Grid ────────────────────────────────────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
        <KpiCard
          index={0}
          icon={<Wallet size={18} />}
          label="Saldo Disponible"
          value={formatCLP(kpis.saldoDisponible)}
          color={kpis.saldoDisponible >= 0 ? "var(--status-success, #16A34A)" : "var(--status-error, #DC2626)"}
          sub="Cobrado menos pagado"
        />
        <KpiCard
          index={1}
          icon={<TrendingUp size={18} />}
          label="Ingresos del Mes"
          value={formatCLP(kpis.ingresosMes)}
          color="var(--status-success, #16A34A)"
          sub={`Mes ${mesActual}`}
        />
        <KpiCard
          index={2}
          icon={<TrendingDown size={18} />}
          label="Egresos del Mes"
          value={formatCLP(kpis.egresosMes)}
          color="var(--status-error, #DC2626)"
          sub={`Mes ${mesActual}`}
        />
        <KpiCard
          index={3}
          icon={<Clock size={18} />}
          label="Pendiente por Cobrar"
          value={formatCLP(kpis.pendienteCobrar)}
          color="var(--status-warning, #D97706)"
          sub="Facturas emitidas sin pagar"
        />
      </div>

      {/* ── Gráfico flujo mensual ────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          padding: "24px",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2 style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 20px 0", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Flujo mensual — últimos 6 meses
        </h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData} barGap={4} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
            <XAxis
              dataKey="mes"
              tick={{ fontSize: 11, fill: "var(--text-secondary)", fontFamily: "var(--font-sans, Inter)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatMillones}
              tick={{ fontSize: 10, fill: "var(--text-muted)", fontFamily: "var(--font-mono, 'JetBrains Mono')" }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<CustomBarTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: "11px", color: "var(--text-secondary)", paddingTop: "12px" }}
            />
            <Bar dataKey="Ingresos" fill="var(--primary, #2D6BE4)" radius={[4, 4, 0, 0]} maxBarSize={32} />
            <Bar dataKey="Egresos" fill="var(--status-error, #DC2626)" radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </motion.div>

      {/* ── Tabla de movimientos recientes ──────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.18 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "var(--shadow-card)",
        }}
      >
        {/* Encabezado tabla */}
        <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)", margin: 0, textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Movimientos recientes
          </h2>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            Últimas {Math.min(movimientos.length, 20)} facturas
          </span>
        </div>

        {isEmpty ? (
          /* Estado vacío */
          <div style={{ padding: "64px 24px", textAlign: "center" }}>
            <AlertCircle size={36} style={{ color: "var(--text-muted)", margin: "0 auto 12px" }} />
            <p style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-secondary)", marginBottom: "8px" }}>
              Sin movimientos registrados
            </p>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", marginBottom: "20px" }}>
              Registra facturas en el módulo de Facturación para ver el flujo de caja.
            </p>
            <Link href="/dashboard/finanzas/facturacion" style={{
              display: "inline-flex", alignItems: "center", gap: "6px",
              background: "var(--primary)", color: "#ffffff",
              padding: "8px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: 600,
              textDecoration: "none",
            }}>
              <FileText size={14} />
              Registrar primera factura
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--bg-elevated)" }}>
                  {["Fecha", "Entidad", "Tipo", "Folio", "Estado", "Monto"].map(h => (
                    <th key={h} style={{
                      padding: "10px 16px", textAlign: h === "Monto" ? "right" : "left",
                      fontSize: "9.5px", fontWeight: 800, color: "var(--text-muted)",
                      textTransform: "uppercase", letterSpacing: "0.08em",
                      whiteSpace: "nowrap", borderBottom: "1px solid var(--border-subtle)",
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {movimientos.map((f, i) => {
                  const esIngreso = isEmitida(f.tipo);
                  return (
                    <tr
                      key={f.id}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: i % 2 === 0 ? "transparent" : "var(--bg-base)",
                      }}
                    >
                      {/* Fecha */}
                      <td style={{ padding: "10px 16px", fontSize: "12px", color: "var(--text-secondary)", whiteSpace: "nowrap", fontFamily: "var(--font-mono, monospace)" }}>
                        {new Date(f.fechaEmision).toLocaleDateString("es-CL")}
                      </td>
                      {/* Entidad */}
                      <td style={{ padding: "10px 16px", fontSize: "12px", color: "var(--text-primary)", fontWeight: 600 }}>
                        {f.entidad}
                      </td>
                      {/* Tipo badge */}
                      <td style={{ padding: "10px 16px" }}>
                        <span style={{
                          display: "inline-block",
                          padding: "3px 8px",
                          borderRadius: "4px",
                          fontSize: "10px",
                          fontWeight: 800,
                          letterSpacing: "0.05em",
                          textTransform: "uppercase",
                          background: esIngreso ? "rgba(22,163,74,0.12)" : "rgba(220,38,38,0.12)",
                          color: esIngreso ? "var(--status-success, #16A34A)" : "var(--status-error, #DC2626)",
                        }}>
                          {esIngreso ? "INGRESO" : "EGRESO"}
                        </span>
                      </td>
                      {/* Folio */}
                      <td style={{ padding: "10px 16px", fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-mono, monospace)" }}>
                        {f.numeroFactura || "—"}
                      </td>
                      {/* Estado */}
                      <td style={{ padding: "10px 16px" }}>
                        <span style={{
                          display: "inline-block",
                          padding: "3px 8px",
                          borderRadius: "4px",
                          fontSize: "10px",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          background: f.estado === "Pagada"
                            ? "rgba(22,163,74,0.10)"
                            : f.estado === "Pendiente"
                              ? "rgba(217,119,6,0.12)"
                              : "rgba(100,116,139,0.12)",
                          color: f.estado === "Pagada"
                            ? "var(--status-success, #16A34A)"
                            : f.estado === "Pendiente"
                              ? "var(--status-warning, #D97706)"
                              : "var(--text-muted)",
                        }}>
                          {f.estado}
                        </span>
                      </td>
                      {/* Monto */}
                      <td style={{
                        padding: "10px 16px",
                        textAlign: "right",
                        fontSize: "13px",
                        fontWeight: 700,
                        fontFamily: "var(--font-mono, monospace)",
                        color: esIngreso ? "var(--status-success, #16A34A)" : "var(--status-error, #DC2626)",
                        whiteSpace: "nowrap",
                      }}>
                        {esIngreso ? "+" : "-"}{formatCLP(f.monto)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ─── Page export ──────────────────────────────────────────────────────────────

export default function TesoreriaPage() {
  return (
    <div style={{ padding: "24px 32px", maxWidth: "1280px", margin: "0 auto" }}>
      <TesoreriaModule />
    </div>
  );
}

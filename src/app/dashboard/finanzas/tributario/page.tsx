"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import {
  FileText,
  TrendingUp,
  TrendingDown,
  Scale,
  AlertTriangle,
  Receipt,
  Clock,
} from "lucide-react";

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────
// FacturaFinanzas importada desde FinanzasRepository — no redeclarar

interface ResumenIVA {
  ivaDebito: number;
  ivaCredito: number;
  ivaPagar: number;
  creditoFavor: number;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// ──────────────────────────────────────────────
// Error Boundary
// ──────────────────────────────────────────────
class LocalErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          className="p-6 rounded-xl border"
          style={{
            background: "rgba(220,38,38,0.06)",
            borderColor: "rgba(220,38,38,0.3)",
            color: "var(--status-error)",
          }}
        >
          <h2 className="font-bold text-lg">Error en el módulo Tributario</h2>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            {this.state.error?.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ──────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────
const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function mesActualLabel(): string {
  const now = new Date();
  return `${MESES_ES[now.getMonth()]} ${now.getFullYear()}`;
}

function formatCLP(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-CL");
}

function esMesActual(fechaStr: string): boolean {
  if (!fechaStr) return false;
  const fecha = new Date(fechaStr + "T12:00:00");
  const now = new Date();
  return (
    fecha.getFullYear() === now.getFullYear() &&
    fecha.getMonth() === now.getMonth()
  );
}

function calcularResumenIVA(facturas: FacturaFinanzas[]): ResumenIVA {
  const IVA = 0.19;

  // IVA Débito: facturas de venta pagadas del mes actual
  const ivaDebito = facturas
    .filter(
      (f) =>
        f.tipo === "Emitida (Venta)" &&
        f.estado === "Pagada" &&
        esMesActual(f.fechaEmision),
    )
    .reduce((sum, f) => sum + f.monto * IVA, 0);

  // IVA Crédito: facturas de compra pagadas del mes actual
  const ivaCredito = facturas
    .filter(
      (f) =>
        f.tipo === "Recibida (Compra)" &&
        f.estado === "Pagada" &&
        esMesActual(f.fechaEmision),
    )
    .reduce((sum, f) => sum + f.monto * IVA, 0);

  const diferencia = ivaDebito - ivaCredito;

  return {
    ivaDebito,
    ivaCredito,
    ivaPagar: Math.max(0, diferencia),
    creditoFavor: Math.max(0, -diferencia),
  };
}

// ──────────────────────────────────────────────
// Card de resumen IVA
// ──────────────────────────────────────────────
function IVACard({
  label,
  value,
  sub,
  icon: Icon,
  colorVar,
  bgVar,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ElementType;
  colorVar: string;
  bgVar: string;
}) {
  return (
    <div
      className="rounded-xl p-5 flex flex-col gap-3"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
      }}
    >
      <div className="flex items-center justify-between">
        <span
          className="text-xs font-bold uppercase tracking-widest"
          style={{ color: "var(--text-muted)" }}
        >
          {label}
        </span>
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ background: bgVar, color: colorVar }}
        >
          <Icon size={18} />
        </div>
      </div>
      <div
        className="text-2xl font-black font-mono tabular-nums"
        style={{ color: colorVar }}
      >
        {formatCLP(value)}
      </div>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
        {sub}
      </p>
    </div>
  );
}

// ──────────────────────────────────────────────
// Módulo principal
// ──────────────────────────────────────────────
function TributarioModule() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [resumen, setResumen] = useState<ResumenIVA>({
    ivaDebito: 0,
    ivaCredito: 0,
    ivaPagar: 0,
    creditoFavor: 0,
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        setLoading(true);
        const facturas = await FinanzasRepository.getFacturas(
          sesion.organizationId,
        );
        setResumen(calcularResumenIVA(facturas as FacturaFinanzas[]));
      } catch {
        toast.error("Error al cargar datos de facturación");
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, [user, sesion?.organizationId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div
          className="h-10 rounded-lg w-64"
          style={{ background: "var(--bg-elevated)" }}
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl"
              style={{ background: "var(--bg-elevated)" }}
            />
          ))}
        </div>
        <div
          className="h-64 rounded-xl"
          style={{ background: "var(--bg-elevated)" }}
        />
      </div>
    );
  }

  const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
  const periodo = mesActualLabel();

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div className="flex items-start justify-between">
        <div>
          <h1
            className="text-2xl font-extrabold tracking-tight flex items-center gap-3"
            style={{ color: "var(--text-primary)" }}
          >
            <FileText className="w-7 h-7" style={{ color: "var(--primary)" }} />
            Gestión Tributaria
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            F29, IVA, PPM y retenciones
          </p>
        </div>
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold"
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <Clock size={13} />
          Período: {periodo}
        </div>
      </div>

      {/* ── Guest notice ── */}
      {isGuest && (
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold"
          style={{
            background: "rgba(45,107,228,0.06)",
            border: "1px solid rgba(45,107,228,0.2)",
            color: "var(--primary)",
          }}
        >
          <AlertTriangle size={16} />
          Modo demo — inicia sesión con tu cuenta para ver los datos reales de
          tu organización.
        </div>
      )}

      {/* ── Sección 1: Resumen IVA ── */}
      <section>
        <h2
          className="text-sm font-black uppercase tracking-widest mb-4"
          style={{ color: "var(--text-muted)" }}
        >
          Resumen IVA — {periodo}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <IVACard
            label="IVA Débito"
            value={resumen.ivaDebito}
            sub="IVA en ventas cobradas"
            icon={TrendingUp}
            colorVar="var(--primary)"
            bgVar="var(--primary-muted)"
          />
          <IVACard
            label="IVA Crédito"
            value={resumen.ivaCredito}
            sub="IVA en compras pagadas"
            icon={TrendingDown}
            colorVar="var(--status-success)"
            bgVar="rgba(22,163,74,0.08)"
          />
          <IVACard
            label="IVA a Pagar"
            value={resumen.ivaPagar}
            sub={
              resumen.ivaPagar > 0
                ? "Obligación tributaria del período"
                : "Sin obligación este período"
            }
            icon={Receipt}
            colorVar={
              resumen.ivaPagar > 0 ? "var(--status-error)" : "var(--text-muted)"
            }
            bgVar={
              resumen.ivaPagar > 0
                ? "rgba(220,38,38,0.08)"
                : "var(--bg-elevated)"
            }
          />
          <IVACard
            label="Crédito a Favor"
            value={resumen.creditoFavor}
            sub={
              resumen.creditoFavor > 0
                ? "Remanente de crédito fiscal"
                : "Sin crédito remanente"
            }
            icon={Scale}
            colorVar={
              resumen.creditoFavor > 0
                ? "var(--status-success)"
                : "var(--text-muted)"
            }
            bgVar={
              resumen.creditoFavor > 0
                ? "rgba(22,163,74,0.08)"
                : "var(--bg-elevated)"
            }
          />
        </div>
      </section>

      {/* ── Sección 2: F29 Estimado ── */}
      <section>
        <h2
          className="text-sm font-black uppercase tracking-widest mb-4"
          style={{ color: "var(--text-muted)" }}
        >
          F29 Estimado — {periodo}
        </h2>
        <div
          className="rounded-xl overflow-hidden"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
          }}
        >
          {/* Encabezado del formulario */}
          <div
            className="px-6 py-4"
            style={{ background: "var(--primary)", color: "#fff" }}
          >
            <p className="text-xs font-black uppercase tracking-widest opacity-80">
              Servicio de Impuestos Internos — SII Chile
            </p>
            <h3 className="text-lg font-black tracking-tight mt-0.5">
              FORMULARIO 29 — DECLARACIÓN IVA
            </h3>
            <p className="text-sm opacity-90">
              Período Tributario: <strong>{periodo.toUpperCase()}</strong>
            </p>
          </div>

          {/* Cuerpo del formulario */}
          <div
            className="divide-y"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {/* VENTAS */}
            <div className="px-6 py-4">
              <p
                className="text-[10px] font-black uppercase tracking-widest mb-3"
                style={{ color: "var(--text-muted)" }}
              >
                VENTAS
              </p>
              <div className="flex items-center justify-between">
                <span
                  className="text-sm"
                  style={{ color: "var(--text-secondary)" }}
                >
                  IVA Débito (ventas afectas 19%)
                </span>
                <span
                  className="font-mono font-bold text-base tabular-nums"
                  style={{ color: "var(--primary)" }}
                >
                  {formatCLP(resumen.ivaDebito)}
                </span>
              </div>
            </div>

            {/* COMPRAS */}
            <div className="px-6 py-4">
              <p
                className="text-[10px] font-black uppercase tracking-widest mb-3"
                style={{ color: "var(--text-muted)" }}
              >
                COMPRAS
              </p>
              <div className="flex items-center justify-between">
                <span
                  className="text-sm"
                  style={{ color: "var(--text-secondary)" }}
                >
                  IVA Crédito (compras afectas 19%)
                </span>
                <span
                  className="font-mono font-bold text-base tabular-nums"
                  style={{ color: "var(--status-success)" }}
                >
                  {formatCLP(resumen.ivaCredito)}
                </span>
              </div>
            </div>

            {/* RESULTADO */}
            <div
              className="px-6 py-5"
              style={{ background: "var(--bg-surface)" }}
            >
              <p
                className="text-[10px] font-black uppercase tracking-widest mb-4"
                style={{ color: "var(--text-muted)" }}
              >
                RESULTADO
              </p>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    IVA a Pagar
                  </span>
                  <span
                    className="font-mono font-black text-xl tabular-nums"
                    style={{
                      color:
                        resumen.ivaPagar > 0
                          ? "var(--status-error)"
                          : "var(--text-muted)",
                    }}
                  >
                    {formatCLP(resumen.ivaPagar)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Crédito a Favor
                  </span>
                  <span
                    className="font-mono font-black text-xl tabular-nums"
                    style={{
                      color:
                        resumen.creditoFavor > 0
                          ? "var(--status-success)"
                          : "var(--text-muted)",
                    }}
                  >
                    {formatCLP(resumen.creditoFavor)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Nota legal */}
          <div
            className="px-6 py-4 flex items-start gap-3 text-xs leading-relaxed"
            style={{
              background: "rgba(217,119,6,0.06)",
              borderTop: "1px solid rgba(217,119,6,0.2)",
              color: "var(--text-muted)",
            }}
          >
            <AlertTriangle
              size={14}
              className="flex-shrink-0 mt-0.5"
              style={{ color: "var(--status-warning)" }}
            />
            <span>
              <strong style={{ color: "var(--status-warning)" }}>
                Estimación orientativa.
              </strong>{" "}
              Para declaración oficial use el SII (
              <span style={{ color: "var(--primary)" }}>www.sii.cl</span>). Este
              cálculo asume todas las facturas afectas al 19% IVA según DL 825
              Art.14.
            </span>
          </div>
        </div>
      </section>

      {/* ── Sección 3: Historial de declaraciones ── */}
      <section>
        <h2
          className="text-sm font-black uppercase tracking-widest mb-4"
          style={{ color: "var(--text-muted)" }}
        >
          Historial de Declaraciones
        </h2>
        <div
          className="rounded-xl overflow-hidden"
          style={{ border: "1px solid var(--border-default)" }}
        >
          {/* Cabecera tabla */}
          <div
            className="grid grid-cols-5 gap-4 px-5 py-3 text-[10px] font-black uppercase tracking-widest"
            style={{
              background: "var(--bg-elevated)",
              color: "var(--text-muted)",
              borderBottom: "1px solid var(--border-default)",
            }}
          >
            <span>Período</span>
            <span className="text-right">IVA Débito</span>
            <span className="text-right">IVA Crédito</span>
            <span className="text-right">IVA Pagado</span>
            <span className="text-center">Estado</span>
          </div>

          {/* Cuerpo vacío */}
          <div
            className="px-5 py-12 text-center"
            style={{
              background: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            <Receipt size={32} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm font-semibold">
              Sin declaraciones registradas
            </p>
            <p className="text-xs mt-1 max-w-xs mx-auto">
              Las declaraciones aparecerán aquí una vez que registres facturas
              del mes en el módulo de Facturación.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

// ──────────────────────────────────────────────
// Page export
// ──────────────────────────────────────────────
export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <TributarioModule />
      </div>
    </LocalErrorBoundary>
  );
}

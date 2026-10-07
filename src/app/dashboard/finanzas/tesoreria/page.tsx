"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import { motion } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  FileText,
  AlertCircle,
  UploadCloud,
  CheckCircle2,
  X,
} from "lucide-react";
import Link from "next/link";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { parsearMontosCartola } from "@/lib/domain/finanzas/cartolaCsv";

// ─── Tipos ───────────────────────────────────────────────────────────────────

// FacturaFinanzas importada desde FinanzasRepository — no redeclarar

// ─── Helpers ──────────────────────────────────────────────────────────────────────────────────

const formatCLP = (val: number): string =>
  val.toLocaleString("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  });

const formatMillones = (val: number): string => {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return formatCLP(val);
};

const MESES_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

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
    <div
      style={{
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "8px",
        padding: "10px 14px",
        fontSize: "12px",
        color: "var(--text-primary)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p
        style={{
          fontWeight: 700,
          marginBottom: "6px",
          color: "var(--text-secondary)",
        }}
      >
        {label}
      </p>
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
      className="min-w-0"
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
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            background: color
              ? `${color}18`
              : "var(--primary-muted, color-mix(in srgb, var(--status-info) 10%, transparent))",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: color ?? "var(--primary)",
            flexShrink: 0,
          }}
        >
          {icon}
        </div>
        <span
          style={{
            fontSize: "10.5px",
            fontWeight: 700,
            color: "var(--text-secondary)",
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            minWidth: 0,
          }}
        >
          {label}
        </span>
      </div>
      <p
        style={{
          fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)",
          fontSize: "22px",
          fontWeight: 700,
          color: color ?? "var(--text-primary)",
          margin: 0,
          whiteSpace: "nowrap",
          fontVariantNumeric: "tabular-nums",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
        title={value}
      >
        {value}
      </p>
      {sub && (
        <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: 0 }}>
          {sub}
        </p>
      )}
    </motion.div>
  );
}

// ─── Modal Conciliación ───────────────────────────────────────────────────────
interface MatchResult {
  factura: FacturaFinanzas;
  montoBanco: number;
}

function ModalConciliacion({
  matches,
  onConfirm,
  onCancel,
}: {
  matches: MatchResult[];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        zIndex: 999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        style={{
          background: "var(--bg-surface)",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "600px",
          maxHeight: "90dvh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
        }}
      >
        <div
          className="px-4 sm:px-6"
          style={{
            paddingTop: "20px",
            paddingBottom: "20px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <h2
            style={{
              fontSize: "18px",
              fontWeight: 700,
              margin: 0,
              color: "var(--text-primary)",
              minWidth: 0,
            }}
          >
            Conciliación Bancaria Automática
          </h2>
          <button
            onClick={onCancel}
            className="h-9 w-9 shrink-0 flex items-center justify-center"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              color: "var(--text-muted)",
            }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:p-6" style={{ overflowY: "auto", flex: 1 }}>
          {matches.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <AlertCircle
                size={40}
                style={{
                  color: "var(--status-warning)",
                  margin: "0 auto 16px",
                }}
              />
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--text-secondary)",
                  fontWeight: 500,
                }}
              >
                No se encontraron coincidencias exactas de monto entre la
                cartola y tus facturas pendientes.
              </p>
            </div>
          ) : (
            <>
              <p
                style={{
                  fontSize: "13px",
                  color: "var(--text-secondary)",
                  marginBottom: "16px",
                }}
              >
                Se encontraron{" "}
                <strong>{matches.length} coincidencias exactas</strong>. ¿Deseas
                marcarlas como pagadas automáticamente?
              </p>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {matches.map((m, i) => {
                  const esIngreso = isEmitida(m.factura.tipo);
                  return (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        padding: "12px",
                        background: "var(--bg-base)",
                        borderRadius: "8px",
                        border: "1px solid var(--border-subtle)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {m.factura.entidad}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--text-muted)",
                            marginTop: "2px",
                            overflowWrap: "anywhere",
                          }}
                        >
                          Folio: {m.factura.numeroFactura} · {m.factura.tipo}
                        </div>
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: 700,
                            color: esIngreso
                              ? "var(--status-success)"
                              : "var(--status-error)",
                            fontFamily: "var(--font-mono)",
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatCLP(Math.abs(m.montoBanco))}
                        </div>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "10px",
                            fontWeight: 700,
                            color: "var(--status-success)",
                            marginTop: "4px",
                            background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                            padding: "2px 6px",
                            borderRadius: "4px",
                          }}
                        >
                          <CheckCircle2 size={12} /> MATCH
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div
          className="px-4 sm:px-6"
          style={{
            paddingTop: "16px",
            paddingBottom: "16px",
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: "12px",
          }}
        >
          <button
            onClick={onCancel}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              background: "transparent",
              border: "1px solid var(--border-default)",
              color: "var(--text-primary)",
              cursor: "pointer",
            }}
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={matches.length === 0}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "13px",
              fontWeight: 600,
              background: "var(--primary)",
              border: "none",
              color: "var(--text-inverse)",
              cursor: matches.length > 0 ? "pointer" : "not-allowed",
              opacity: matches.length > 0 ? 1 : 0.6,
            }}
          >
            Aprobar Conciliación
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Módulo principal ─────────────────────────────────────────────────────────

function TesoreriaModule() {
  const { user, sesion } = useAuth();
  const [facturas, setFacturas] = useState<FacturaFinanzas[]>([]);
  const [loading, setLoading] = useState(true);
  const [procesandoCSV, setProcesandoCSV] = useState(false);
  const [matchesConciliacion, setMatchesConciliacion] = useState<
    MatchResult[] | null
  >(null);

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
        const docs = await finanzasApplicationService.listarFacturas(
          sesion.organizationId,
        );
        setFacturas(docs);
      } catch (err) {
        console.error("[Tesoreria] Error Firestore:", err);
        setFacturas([]);
        toast.error(
          "No se pudieron cargar los movimientos de tesorería. Revisa tu conexión y recarga.",
        );
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  // ── Importar Cartola ────────────────────────────────────────────────────────
  const handleImportarCartola = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcesandoCSV(true);
    try {
      const text = await file.text();
      // Cada línea entrega TODOS sus montos candidatos (con signo): la cartola
      // trae también Nº de documento y saldo, y cuál es "el monto" lo decide
      // el calce contra una factura pendiente, no la posición de la columna.
      const lineas = parsearMontosCartola(text);

      // Conciliar contra facturas pendientes (por id: dos facturas distintas
      // del mismo monto deben poder conciliarse con dos líneas distintas).
      const pendientes = facturas.filter((f) => f.estado === "Pendiente");
      const matched: MatchResult[] = [];
      const facturasUsadas = new Set<string>();

      for (const candidatos of lineas) {
        let encontrado: MatchResult | null = null;
        for (const monto of candidatos) {
          const montoAbs = Math.abs(monto);
          // Dirección: abono (+) = Emitida (cobro); cargo (−) = Recibida (pago).
          const match = pendientes.find(
            (f) =>
              !facturasUsadas.has(f.id) &&
              f.monto === montoAbs &&
              ((monto > 0 && isEmitida(f.tipo)) || (monto < 0 && isRecibida(f.tipo))),
          );
          if (match) {
            encontrado = { factura: match, montoBanco: monto };
            break;
          }
        }
        if (encontrado) {
          matched.push(encontrado);
          facturasUsadas.add(encontrado.factura.id);
        }
      }

      setMatchesConciliacion(matched);
    } catch (error) {
      console.error("Error al procesar CSV", error);
      toast.error(
        "No se pudo leer la cartola bancaria. Asegúrate de que sea un archivo CSV válido.",
      );
    } finally {
      setProcesandoCSV(false);
      e.target.value = "";
    }
  };

  const confirmarConciliacion = async () => {
    if (!matchesConciliacion) return;

    setLoading(true);
    try {
      // El service recorre el lote SIN abortar al primer fallo y devuelve el
      // detalle. Antes esto era un `for` con `await` que cortaba en la primera
      // excepción: parte de las facturas quedaba pagada y el mensaje de error
      // afirmaba que NINGUNA se había marcado. El usuario reintentaba y volvía
      // a conciliar lo ya conciliado. En una mutación de dinero, el resultado
      // parcial real vale más que la ilusión de atomicidad.
      const resultado = await finanzasApplicationService.marcarFacturasPagadas(
        matchesConciliacion.map((m) => m.factura),
      );

      const pagadasIds = new Set(resultado.exitosas);
      setFacturas((prev) =>
        prev.map((f) =>
          pagadasIds.has(f.id) ? { ...f, estado: "Pagada" } : f,
        ),
      );

      if (resultado.fallidas.length === 0) {
        setMatchesConciliacion(null);
        toast.success("Conciliación guardada. Facturas marcadas como pagadas.");
      } else if (resultado.exitosas.length === 0) {
        toast.error(
          `No se concilió ninguna factura. Motivo: ${resultado.fallidas[0].motivo}`,
        );
      } else {
        // Se dejan los matches en pantalla para que el usuario vea cuáles
        // quedaron fuera en vez de tener que volver a cargar la cartola.
        toast.warning(
          `Conciliación parcial: ${resultado.exitosas.length} facturas marcadas como pagadas, ` +
            `${resultado.fallidas.length} no se pudieron actualizar. ` +
            `Primer motivo: ${resultado.fallidas[0].motivo}`,
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la conciliación. Vuelve a intentarlo.",
      );
    } finally {
      setLoading(false);
    }
  };

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const hoy = new Date();
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;

  const kpis = useMemo(() => {
    const saldoDisponible =
      facturas
        .filter((f) => isEmitida(f.tipo) && f.estado === "Pagada")
        .reduce((s, f) => s + f.monto, 0) -
      facturas
        .filter((f) => isRecibida(f.tipo) && f.estado === "Pagada")
        .reduce((s, f) => s + f.monto, 0);

    const ingresosMes = facturas
      .filter(
        (f) =>
          isEmitida(f.tipo) &&
          f.estado === "Pagada" &&
          f.fechaEmision.startsWith(mesActual),
      )
      .reduce((s, f) => s + f.monto, 0);

    const egresosMes = facturas
      .filter(
        (f) =>
          isRecibida(f.tipo) &&
          f.estado === "Pagada" &&
          f.fechaEmision.startsWith(mesActual),
      )
      .reduce((s, f) => s + f.monto, 0);

    const pendienteCobrar = facturas
      .filter((f) => isEmitida(f.tipo) && f.estado === "Pendiente")
      .reduce((s, f) => s + f.monto, 0);

    return { saldoDisponible, ingresosMes, egresosMes, pendienteCobrar };
  }, [facturas, mesActual]);

  // ── Datos gráfico (últimos 6 meses) ───────────────────────────────────────
  const meses6 = getUltimosNMeses(6);
  const chartData = useMemo(() => {
    return meses6.map(({ label, yearMonth }) => {
      const ingresos = facturas
        .filter(
          (f) =>
            isEmitida(f.tipo) &&
            f.estado === "Pagada" &&
            f.fechaEmision.startsWith(yearMonth),
        )
        .reduce((s, f) => s + f.monto, 0);
      const egresos = facturas
        .filter(
          (f) =>
            isRecibida(f.tipo) &&
            f.estado === "Pagada" &&
            f.fechaEmision.startsWith(yearMonth),
        )
        .reduce((s, f) => s + f.monto, 0);
      return { mes: label, Ingresos: ingresos, Egresos: egresos };
    });
  }, [facturas, meses6]);

  // ── Movimientos recientes (últimas 20, desc por fecha) ─────────────────────
  const movimientos = useMemo(() => {
    return [...facturas]
      .sort(
        (a, b) =>
          new Date(b.fechaEmision).getTime() -
          new Date(a.fechaEmision).getTime(),
      )
      .slice(0, 20);
  }, [facturas]);

  // ── Estado vacío ──────────────────────────────────────────────────────────
  const isEmpty = !loading && facturas.length === 0;

  // ── Loading skeleton ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-[1400px] mx-auto w-full" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div
          style={{
            height: "32px",
            width: "200px",
            background: "var(--bg-elevated)",
            borderRadius: "8px",
            animation: "pulse 1.5s infinite",
          }}
        />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
            gap: "16px",
          }}
        >
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                height: "100px",
                background: "var(--bg-elevated)",
                borderRadius: "12px",
                animation: "pulse 1.5s infinite",
              }}
            />
          ))}
        </div>
        <div
          style={{
            height: "280px",
            background: "var(--bg-elevated)",
            borderRadius: "12px",
            animation: "pulse 1.5s infinite",
          }}
        />
      </div>
    );
  }

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 max-w-[1400px] mx-auto w-full" style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="w-2 h-2 rounded-full bg-[var(--status-success)] shadow-[0_0_10px_color-mix(in srgb, var(--status-success) 80%, transparent)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Dirección de Finanzas
          </span>
        </div>
        <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-4xl @3xl:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none break-words">
              Control de{" "}
              <span className="text-[var(--status-success)] italic font-serif font-normal">
                Tesorería
              </span>
            </h1>
            <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-4">
              Saldo disponible, conciliación bancaria y registro de movimientos
              de caja en tiempo real.
            </p>
            <p className="text-[11px] text-[var(--text-muted)] max-w-2xl mt-2">
              Conciliar (CSV): sube la cartola con los montos en formato chileno (1.234.567). Los
              abonos se cruzan con facturas emitidas y los cargos —con signo negativo— con
              facturas recibidas, por monto exacto. Nada se marca sin tu confirmación.
            </p>
          </div>
          <label
            className="self-start shrink-0 whitespace-nowrap"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 20px",
              background: "var(--primary)",
              color: "var(--text-inverse)",
              borderRadius: "12px",
              fontSize: 13,
              fontWeight: 700,
              cursor: procesandoCSV ? "not-allowed" : "pointer",
              opacity: procesandoCSV ? 0.7 : 1,
              transition: "opacity 0.2s",
              boxShadow: "0 4px 12px color-mix(in srgb, var(--status-info) 20%, transparent)",
            }}
          >
            <UploadCloud size={18} />
            {procesandoCSV ? "Analizando..." : "Conciliar (CSV)"}
            <input
              type="file"
              accept=".csv"
              style={{ display: "none" }}
              disabled={procesandoCSV}
              onChange={handleImportarCartola}
            />
          </label>
        </div>
      </motion.div>

      {/* ── KPI Grid ────────────────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
          gap: "16px",
        }}
      >
        <KpiCard
          index={0}
          icon={<Wallet size={18} />}
          label="Saldo Disponible"
          value={formatCLP(kpis.saldoDisponible)}
          color={
            kpis.saldoDisponible >= 0
              ? "var(--status-success, #16A34A)"
              : "var(--status-error, var(--status-error))"
          }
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
          color="var(--status-error, var(--status-error))"
          sub={`Mes ${mesActual}`}
        />
        <KpiCard
          index={3}
          icon={<Clock size={18} />}
          label="Pendiente por Cobrar"
          value={formatCLP(kpis.pendienteCobrar)}
          color="var(--status-warning, var(--status-warning))"
          sub="Facturas emitidas sin pagar"
        />
      </div>

      {/* ── Gráfico flujo mensual ────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="min-w-0 p-4 @md:p-6"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2
          style={{
            fontSize: "13px",
            fontWeight: 700,
            color: "var(--text-primary)",
            margin: "0 0 20px 0",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          Flujo mensual — últimos 6 meses
        </h2>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart
            data={chartData}
            barGap={4}
            margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-subtle)"
              vertical={false}
            />
            <XAxis
              dataKey="mes"
              tick={{
                fontSize: 11,
                fill: "var(--text-secondary)",
                fontFamily: "var(--font-sans, Inter)",
              }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatMillones}
              tick={{
                fontSize: 10,
                fill: "var(--text-muted)",
                fontFamily: "var(--font-mono, 'JetBrains Mono')",
              }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<CustomBarTooltip />} />
            <Legend
              wrapperStyle={{
                fontSize: "11px",
                color: "var(--text-secondary)",
                paddingTop: "12px",
              }}
            />
            <Bar
              dataKey="Ingresos"
              fill="var(--primary, #2D6BE4)"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
            <Bar
              dataKey="Egresos"
              fill="var(--status-error, var(--status-error))"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
            />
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
        <div
          className="flex-wrap gap-x-4 gap-y-1 px-4 @md:px-6"
          style={{
            paddingTop: "18px",
            paddingBottom: "18px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <h2
            style={{
              fontSize: "13px",
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Movimientos recientes
          </h2>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            Últimas {Math.min(movimientos.length, 20)} facturas
          </span>
        </div>

        {isEmpty ? (
          /* Estado vacío */
          <div style={{ padding: "64px 24px", textAlign: "center" }}>
            <AlertCircle
              size={36}
              style={{ color: "var(--text-muted)", margin: "0 auto 12px" }}
            />
            <p
              style={{
                fontSize: "14px",
                fontWeight: 600,
                color: "var(--text-secondary)",
                marginBottom: "8px",
              }}
            >
              Sin movimientos registrados
            </p>
            <p
              style={{
                fontSize: "12px",
                color: "var(--text-muted)",
                marginBottom: "20px",
              }}
            >
              Registra facturas en el módulo de Facturación para ver el flujo de
              caja.
            </p>
            <Link
              href="/dashboard/finanzas/facturacion"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "var(--primary)",
                color: "var(--text-inverse)",
                padding: "8px 16px",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              <FileText size={14} />
              Registrar primera factura
            </Link>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <div className="overflow-x-auto">
              <table className="min-w-[680px]" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {["Fecha", "Entidad", "Tipo", "Folio", "Estado", "Monto"].map(
                      (h) => (
                        <th
                          key={h}
                          style={{
                            padding: "10px 16px",
                            textAlign: h === "Monto" ? "right" : "left",
                            fontSize: "9.5px",
                            fontWeight: 800,
                            color: "var(--text-muted)",
                            textTransform: "uppercase",
                            letterSpacing: "0.08em",
                            whiteSpace: "nowrap",
                            borderBottom: "1px solid var(--border-subtle)",
                          }}
                        >
                          {h}
                        </th>
                      ),
                    )}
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
                          background:
                            i % 2 === 0 ? "transparent" : "var(--bg-base)",
                        }}
                      >
                        {/* Fecha */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "12px",
                            color: "var(--text-secondary)",
                            whiteSpace: "nowrap",
                            fontFamily: "var(--font-mono, monospace)",
                          }}
                        >
                          {formatFechaCL(f.fechaEmision)}
                        </td>
                        {/* Entidad */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            fontWeight: 600,
                          }}
                        >
                          {f.entidad}
                        </td>
                        {/* Tipo badge */}
                        <td style={{ padding: "10px 16px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: 800,
                              letterSpacing: "0.05em",
                              textTransform: "uppercase",
                              background: esIngreso
                                ? "color-mix(in srgb, var(--status-success) 12%, transparent)"
                                : "color-mix(in srgb, var(--status-error) 12%, transparent)",
                              color: esIngreso
                                ? "var(--status-success, #16A34A)"
                                : "var(--status-error, var(--status-error))",
                            }}
                          >
                            {esIngreso ? "INGRESO" : "EGRESO"}
                          </span>
                        </td>
                        {/* Folio */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "11px",
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono, monospace)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {f.numeroFactura || "—"}
                        </td>
                        {/* Estado */}
                        <td style={{ padding: "10px 16px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              background:
                                f.estado === "Pagada"
                                  ? "color-mix(in srgb, var(--status-success) 10%, transparent)"
                                  : f.estado === "Pendiente"
                                    ? "color-mix(in srgb, var(--status-warning) 12%, transparent)"
                                    : "color-mix(in srgb, var(--text-muted) 12%, transparent)",
                              color:
                                f.estado === "Pagada"
                                  ? "var(--status-success, #16A34A)"
                                  : f.estado === "Pendiente"
                                    ? "var(--status-warning, var(--status-warning))"
                                    : "var(--text-muted)",
                            }}
                          >
                            {f.estado}
                          </span>
                        </td>
                        {/* Monto */}
                        <td
                          style={{
                            padding: "10px 16px",
                            textAlign: "right",
                            fontSize: "13px",
                            fontWeight: 700,
                            fontFamily: "var(--font-mono, monospace)",
                            color: esIngreso
                              ? "var(--status-success, #16A34A)"
                              : "var(--status-error, var(--status-error))",
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {esIngreso ? "+" : "-"}
                          {formatCLP(f.monto)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default TesoreriaModule;

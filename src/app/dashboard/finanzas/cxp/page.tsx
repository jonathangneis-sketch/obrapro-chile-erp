"use client";

import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Users,
  Search,
  X,
  ChevronRight,
  CreditCard,
  FileText,
  UploadCloud,
  Loader2,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

// FacturaFinanzas importada desde FinanzasRepository — no redeclarar

type FiltroActivo = "todas" | "vencidas" | "proximas7d" | "corrientes";
type TabActiva = "pendientes" | "historial";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hoy(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function diasHastaVencimiento(fechaVencimiento: string): number {
  const venc = new Date(fechaVencimiento);
  venc.setHours(0, 0, 0, 0);
  const diff = venc.getTime() - hoy().getTime();
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

function formatCLP(monto: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    minimumFractionDigits: 0,
  }).format(monto);
}

function formatFecha(fecha: string): string {
  if (!fecha) return "—";
  return new Date(fecha).toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function badgeEstado(dias: number) {
  if (dias < 0) {
    return {
      label: "Vencida",
      color: "var(--status-error)",
      bg: "rgba(220,38,38,0.10)",
    };
  }
  if (dias <= 7) {
    return {
      label: "Urgente",
      color: "var(--status-warning)",
      bg: "rgba(217,119,6,0.10)",
    };
  }
  if (dias <= 30) {
    return {
      label: "Próxima",
      color: "#D97706",
      bg: "rgba(217,119,6,0.07)",
    };
  }
  return {
    label: "Corriente",
    color: "var(--status-success)",
    bg: "rgba(22,163,74,0.09)",
  };
}

// ─── ErrorBoundary ────────────────────────────────────────────────────────────

interface EBProps {
  children: React.ReactNode;
}
interface EBState {
  hasError: boolean;
  error: Error | null;
}
class LocalErrorBoundary extends React.Component<EBProps, EBState> {
  constructor(props: EBProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): EBState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: 24,
            background: "rgba(220,38,38,0.08)",
            borderRadius: 8,
            border: "1px solid rgba(220,38,38,0.25)",
            color: "var(--status-error)",
          }}
        >
          <strong>Error en el módulo CxP</strong>
          <p style={{ fontSize: 13, marginTop: 4 }}>
            {this.state.error?.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Lector XML SII ───────────────────────────────────────────────────────────

async function procesarXMLDTE(
  file: File,
  organizationId: string,
): Promise<Omit<FacturaFinanzas, "id"> | null> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "application/xml");

  const errorNode = doc.querySelector("parsererror");
  if (errorNode) throw new Error("El archivo XML no es válido.");

  // Buscar DTE o Documento
  const tipoDTE = doc.querySelector("TipoDTE")?.textContent;
  if (!tipoDTE) {
    throw new Error("No es un documento tributario válido del SII.");
  }

  const folio = doc.querySelector("Folio")?.textContent || "S/N";
  const fechaEmision =
    doc.querySelector("FchEmis")?.textContent || new Date().toISOString();
  const entidad =
    doc.querySelector("Emisor > RznSoc")?.textContent ||
    doc.querySelector("RznSoc")?.textContent ||
    "Proveedor Desconocido";
  const montoText =
    doc.querySelector("Totales > MntTotal")?.textContent ||
    doc.querySelector("MntTotal")?.textContent ||
    "0";
  const monto = parseInt(montoText, 10);

  // Vencimiento por defecto: 30 días
  const f = new Date(fechaEmision);
  f.setDate(f.getDate() + 30);
  const fechaVencimiento = f.toISOString().split("T")[0];

  return {
    organizationId,
    numeroFactura: folio,
    entidad: entidad.trim(),
    tipo: "Recibida",
    monto,
    fechaEmision,
    fechaVencimiento,
    estado: "Pendiente",
  };
}

// ─── Modal de Pago ────────────────────────────────────────────────────────────

function ModalPago({
  factura,
  onConfirm,
  onCancel,
  procesando,
}: {
  factura: FacturaFinanzas;
  onConfirm: () => void;
  onCancel: () => void;
  procesando: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        backdropFilter: "blur(4px)",
      }}
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ duration: 0.18 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border-default)",
          borderRadius: 12,
          padding: "28px 32px",
          maxWidth: 420,
          width: "90vw",
          boxShadow: "0 24px 48px rgba(0,0,0,0.28)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              background: "rgba(45,107,228,0.10)",
              borderRadius: 8,
              padding: 8,
              flexShrink: 0,
            }}
          >
            <CreditCard size={20} style={{ color: "var(--primary)" }} />
          </div>
          <div>
            <h3
              style={{
                fontSize: 16,
                fontWeight: 700,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              Confirmar Pago
            </h3>
            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                marginTop: 4,
              }}
            >
              Esta acción marcará la obligación como pagada.
            </p>
          </div>
        </div>

        <div
          style={{
            background: "var(--bg-surface)",
            borderRadius: 8,
            padding: "14px 16px",
            marginBottom: 20,
            border: "1px solid var(--border-subtle)",
          }}
        >
          <p
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              marginBottom: 4,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              fontFamily: "var(--font-mono)",
            }}
          >
            Folio {factura.numeroFactura}
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: "var(--text-primary)",
              marginBottom: 2,
            }}
          >
            {factura.entidad}
          </p>
          <p
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "var(--primary)",
              fontFamily: "var(--font-mono)",
            }}
          >
            {formatCLP(factura.monto)}
          </p>
        </div>

        <p
          style={{
            fontSize: 13,
            color: "var(--text-secondary)",
            marginBottom: 20,
          }}
        >
          ¿Confirmas el pago de{" "}
          <strong style={{ color: "var(--text-primary)" }}>
            {formatCLP(factura.monto)}
          </strong>{" "}
          a{" "}
          <strong style={{ color: "var(--text-primary)" }}>
            {factura.entidad}
          </strong>
          ?
        </p>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button
            onClick={onCancel}
            disabled={procesando}
            style={{
              padding: "8px 16px",
              borderRadius: 7,
              border: "1px solid var(--border-default)",
              background: "transparent",
              color: "var(--text-secondary)",
              fontSize: 13,
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={procesando}
            style={{
              padding: "8px 20px",
              borderRadius: 7,
              border: "none",
              background: procesando
                ? "rgba(45,107,228,0.5)"
                : "var(--primary)",
              color: "#fff",
              fontSize: 13,
              cursor: procesando ? "not-allowed" : "pointer",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            {procesando ? "Procesando..." : "Confirmar Pago"}
            {!procesando && <CheckCircle2 size={14} />}
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({
  titulo,
  valor,
  subtitulo,
  icono,
  color,
  colorBg,
  delay,
}: {
  titulo: string;
  valor: string;
  subtitulo?: string;
  icono: React.ReactNode;
  color: string;
  colorBg: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.22 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 10,
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 10,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: "var(--text-muted)",
            textTransform: "uppercase",
            letterSpacing: "0.07em",
          }}
        >
          {titulo}
        </span>
        <div style={{ background: colorBg, borderRadius: 7, padding: 7 }}>
          <span style={{ color }}>{icono}</span>
        </div>
      </div>
      <div>
        <p
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
            lineHeight: 1.1,
          }}
        >
          {valor}
        </p>
        {subtitulo && (
          <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
            {subtitulo}
          </p>
        )}
      </div>
    </motion.div>
  );
}

// ─── Aging Bar ────────────────────────────────────────────────────────────────

function AgingRow({
  label,
  monto,
  porcentaje,
  color,
}: {
  label: string;
  monto: number;
  porcentaje: number;
  color: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "10px 0",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      <div style={{ width: 140, flexShrink: 0 }}>
        <span
          style={{
            fontSize: 12,
            color: "var(--text-secondary)",
            fontWeight: 500,
          }}
        >
          {label}
        </span>
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10 }}>
        <div
          style={{
            flex: 1,
            height: 6,
            background: "var(--bg-base)",
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(porcentaje, 100)}%` }}
            transition={{ duration: 0.6, delay: 0.2 }}
            style={{ height: "100%", background: color, borderRadius: 3 }}
          />
        </div>
        <span
          style={{
            fontSize: 11,
            color: "var(--text-muted)",
            fontFamily: "var(--font-mono)",
            width: 36,
            textAlign: "right",
          }}
        >
          {porcentaje.toFixed(0)}%
        </span>
      </div>
      <div style={{ width: 120, textAlign: "right" }}>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
          }}
        >
          {formatCLP(monto)}
        </span>
      </div>
    </div>
  );
}

// ─── CxP Module ───────────────────────────────────────────────────────────────

function CxpModule() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [facturas, setFacturas] = useState<FacturaFinanzas[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<FiltroActivo>("todas");
  const [tab, setTab] = useState<TabActiva>("pendientes");
  const [facturaAPagar, setFacturaAPagar] = useState<FacturaFinanzas | null>(
    null,
  );
  const [procesando, setProcesando] = useState(false);
  const [procesandoXML, setProcesandoXML] = useState(false);

  const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

  const cargarDatos = useCallback(async () => {
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await FinanzasRepository.getFacturasRecibidas(
        sesion.organizationId,
      );
      setFacturas(data);
    } catch (err) {
      // Permiso denegado (invitado/demo) → estado vacío legítimo, sin ruido.
      // Cualquier otro error sí se avisa: nunca dejar al usuario sin saber.
      const code = (err as { code?: string })?.code;
      if (code !== "permission-denied") {
        console.error(err);
        toast.error(
          "No se pudieron cargar las cuentas por pagar. Revisa tu conexión y recarga.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [sesion?.organizationId, isGuest]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // KPIs
  const pendientes = facturas.filter((f) => f.estado === "Pendiente");
  const totalPorPagar = pendientes.reduce((s, f) => s + f.monto, 0);
  const vencidas = pendientes.filter(
    (f) => diasHastaVencimiento(f.fechaVencimiento) < 0,
  );
  const proximas7d = pendientes.filter((f) => {
    const d = diasHastaVencimiento(f.fechaVencimiento);
    return d >= 0 && d <= 7;
  });
  const proveedoresUnicos = new Set(pendientes.map((f) => f.entidad)).size;

  // Aging
  const hoyDate = hoy();
  const agingTramos = [
    {
      label: "Corriente",
      items: pendientes.filter((f) => {
        const d = diasHastaVencimiento(f.fechaVencimiento);
        return d > 30;
      }),
      color: "var(--status-success)",
    },
    {
      label: "1–30 días vencida",
      items: pendientes.filter((f) => {
        const d = diasHastaVencimiento(f.fechaVencimiento);
        return d >= -30 && d <= 0;
      }),
      color: "#D97706",
    },
    {
      label: "31–60 días",
      items: pendientes.filter((f) => {
        const d = diasHastaVencimiento(f.fechaVencimiento);
        return d < -30 && d >= -60;
      }),
      color: "var(--status-warning)",
    },
    {
      label: "61–90 días",
      items: pendientes.filter((f) => {
        const d = diasHastaVencimiento(f.fechaVencimiento);
        return d < -60 && d >= -90;
      }),
      color: "var(--status-error)",
    },
    {
      label: "+90 días",
      items: pendientes.filter((f) => {
        const d = diasHastaVencimiento(f.fechaVencimiento);
        return d < -90;
      }),
      color: "var(--status-error)",
    },
  ];
  const totalAging = agingTramos.reduce(
    (s, t) => s + t.items.reduce((ss, f) => ss + f.monto, 0),
    0,
  );

  // Filtrado tabla
  const pendientesFiltrados = pendientes.filter((f) => {
    const busq = busqueda.toLowerCase();
    const matchBusqueda =
      !busqueda ||
      f.entidad.toLowerCase().includes(busq) ||
      f.numeroFactura.toLowerCase().includes(busq);
    const dias = diasHastaVencimiento(f.fechaVencimiento);
    const matchFiltro =
      filtro === "todas" ||
      (filtro === "vencidas" && dias < 0) ||
      (filtro === "proximas7d" && dias >= 0 && dias <= 7) ||
      (filtro === "corrientes" && dias > 7);
    return matchBusqueda && matchFiltro;
  });

  const historial = facturas
    .filter((f) => f.estado === "Pagada")
    .sort(
      (a, b) =>
        new Date(b.fechaVencimiento).getTime() -
        new Date(a.fechaVencimiento).getTime(),
    );

  // Pagar
  async function confirmarPago() {
    if (!facturaAPagar) return;
    setProcesando(true);
    try {
      await FinanzasRepository.actualizarFactura(facturaAPagar.id, {
        estado: "Pagada",
      });
      setFacturas((prev) =>
        prev.map((f) =>
          f.id === facturaAPagar.id ? { ...f, estado: "Pagada" } : f,
        ),
      );
      toast.success(`Pago registrado — ${facturaAPagar.entidad}`);
      setFacturaAPagar(null);
    } catch {
      toast.error(
        "No se pudo registrar el pago. La factura NO se marcó como pagada — vuelve a intentarlo.",
      );
    } finally {
      setProcesando(false);
    }
  }

  // ── Importar XML
  async function handleImportarXML(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !sesion?.organizationId) return;

    try {
      setProcesandoXML(true);
      const factura = await procesarXMLDTE(file, sesion.organizationId);
      if (!factura)
        throw new Error("No se pudo extraer la información del DTE.");

      // Check if already exists
      const yaExiste = facturas.some(
        (f) =>
          f.numeroFactura === factura.numeroFactura &&
          f.entidad === factura.entidad,
      );
      if (yaExiste) {
        toast.warning("Esta factura ya fue ingresada al sistema.");
        return;
      }

      const nueva = await FinanzasRepository.crearFactura(
        sesion.organizationId,
        {
          numeroFactura: factura.numeroFactura,
          entidad: factura.entidad,
          tipo: factura.tipo,
          monto: factura.monto,
          fechaEmision: factura.fechaEmision,
          fechaVencimiento: factura.fechaVencimiento,
          estado: factura.estado,
        },
      );
      setFacturas((prev) => [nueva, ...prev]);
      toast.success(
        `DTE importado: ${factura.entidad} por ${formatCLP(factura.monto)}`,
      );
    } catch (err: any) {
      toast.error(err.message || "Error al procesar el archivo XML.");
    } finally {
      setProcesandoXML(false);
      // Reset input file
      e.target.value = "";
    }
  }

  // ── Loading
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {[...Array(3)].map((_, i) => (
          <div
            key={i}
            style={{
              height: i === 0 ? 32 : 120,
              background: "var(--bg-surface)",
              borderRadius: 8,
              animation: "pulse 1.5s infinite",
              opacity: 0.6,
            }}
          />
        ))}
      </div>
    );
  }

  // ── Main render
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Cuentas por Pagar
          </h1>
          <p
            style={{
              fontSize: 13,
              color: "var(--text-secondary)",
              marginTop: 4,
            }}
          >
            Obligaciones con proveedores
          </p>
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            background: "var(--primary)",
            color: "#fff",
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            cursor: procesandoXML ? "not-allowed" : "pointer",
            opacity: procesandoXML ? 0.7 : 1,
            transition: "opacity 0.2s",
          }}
        >
          {procesandoXML ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <UploadCloud size={16} />
          )}
          {procesandoXML ? "Procesando..." : "Importar XML (SII)"}
          <input
            type="file"
            accept=".xml"
            style={{ display: "none" }}
            disabled={procesandoXML || isGuest}
            onChange={handleImportarXML}
          />
        </label>
      </motion.div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
        }}
      >
        <KpiCard
          titulo="Total por Pagar"
          valor={formatCLP(totalPorPagar)}
          subtitulo={`${pendientes.length} obligaciones activas`}
          icono={<FileText size={16} />}
          color="var(--primary)"
          colorBg="var(--primary-muted, rgba(45,107,228,0.08))"
          delay={0.04}
        />
        <KpiCard
          titulo="Vencidas"
          valor={String(vencidas.length)}
          subtitulo={
            vencidas.length > 0
              ? formatCLP(vencidas.reduce((s, f) => s + f.monto, 0))
              : "Sin vencidas"
          }
          icono={<AlertCircle size={16} />}
          color={
            vencidas.length > 0 ? "var(--status-error)" : "var(--text-muted)"
          }
          colorBg={
            vencidas.length > 0
              ? "rgba(220,38,38,0.09)"
              : "rgba(100,100,100,0.07)"
          }
          delay={0.08}
        />
        <KpiCard
          titulo="Próximas (7d)"
          valor={String(proximas7d.length)}
          subtitulo={
            proximas7d.length > 0
              ? formatCLP(proximas7d.reduce((s, f) => s + f.monto, 0))
              : "Sin urgentes"
          }
          icono={<Clock size={16} />}
          color={
            proximas7d.length > 0
              ? "var(--status-warning)"
              : "var(--text-muted)"
          }
          colorBg={
            proximas7d.length > 0
              ? "rgba(217,119,6,0.09)"
              : "rgba(100,100,100,0.07)"
          }
          delay={0.12}
        />
        <KpiCard
          titulo="Proveedores"
          valor={String(proveedoresUnicos)}
          subtitulo="con deuda pendiente"
          icono={<Users size={16} />}
          color="var(--accent)"
          colorBg="rgba(255,107,43,0.08)"
          delay={0.16}
        />
      </div>

      {/* Aging */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.22 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: 10,
          padding: "20px 24px",
        }}
      >
        <h2
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: "var(--text-primary)",
            marginBottom: 16,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
          }}
        >
          Aging de Obligaciones
        </h2>
        {agingTramos.map((t) => {
          const montoTramo = t.items.reduce((s, f) => s + f.monto, 0);
          const pct = totalAging > 0 ? (montoTramo / totalAging) * 100 : 0;
          return (
            <AgingRow
              key={t.label}
              label={t.label}
              monto={montoTramo}
              porcentaje={pct}
              color={t.color}
            />
          );
        })}
      </motion.div>

      {/* Tabs */}
      <div>
        <div
          style={{
            display: "flex",
            gap: 0,
            borderBottom: "1px solid var(--border-default)",
            marginBottom: 20,
          }}
        >
          {(["pendientes", "historial"] as TabActiva[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                padding: "10px 20px",
                fontSize: 13,
                fontWeight: 600,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: tab === t ? "var(--primary)" : "var(--text-muted)",
                borderBottom:
                  tab === t
                    ? "2px solid var(--primary)"
                    : "2px solid transparent",
                textTransform: "capitalize",
                transition: "color 0.15s",
              }}
            >
              {t === "pendientes"
                ? "Obligaciones Pendientes"
                : "Historial de Pagos"}
            </button>
          ))}
        </div>

        {/* ── Tab Pendientes */}
        {tab === "pendientes" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
          >
            {/* Filtros */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 16,
                alignItems: "center",
              }}
            >
              <div style={{ position: "relative", flex: "0 0 220px" }}>
                <Search
                  size={14}
                  style={{
                    position: "absolute",
                    left: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--text-muted)",
                  }}
                />
                <input
                  type="text"
                  placeholder="Buscar proveedor o folio…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{
                    width: "100%",
                    paddingLeft: 32,
                    paddingRight: busqueda ? 28 : 10,
                    paddingTop: 7,
                    paddingBottom: 7,
                    borderRadius: 7,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-surface)",
                    color: "var(--text-primary)",
                    fontSize: 12,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                {busqueda && (
                  <button
                    onClick={() => setBusqueda("")}
                    style={{
                      position: "absolute",
                      right: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "var(--text-muted)",
                      padding: 0,
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {(
                [
                  "todas",
                  "vencidas",
                  "proximas7d",
                  "corrientes",
                ] as FiltroActivo[]
              ).map((f) => (
                <button
                  key={f}
                  onClick={() => setFiltro(f)}
                  style={{
                    padding: "6px 14px",
                    fontSize: 12,
                    fontWeight: 500,
                    borderRadius: 6,
                    border: "1px solid",
                    borderColor:
                      filtro === f ? "var(--primary)" : "var(--border-default)",
                    background:
                      filtro === f
                        ? "var(--primary-muted, rgba(45,107,228,0.08))"
                        : "transparent",
                    color:
                      filtro === f ? "var(--primary)" : "var(--text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  {
                    {
                      todas: "Todas",
                      vencidas: "Vencidas",
                      proximas7d: "Próximas 7d",
                      corrientes: "Corrientes",
                    }[f]
                  }
                </button>
              ))}
            </div>

            {/* Tabla */}
            <div
              style={{
                overflowX: "auto",
                border: "1px solid var(--border-default)",
                borderRadius: 10,
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                  minWidth: 700,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "var(--bg-base)",
                      borderBottom: "1px solid var(--border-default)",
                    }}
                  >
                    {[
                      "Folio",
                      "Proveedor",
                      "Emisión",
                      "Vencimiento",
                      "Días",
                      "Monto",
                      "Estado",
                      "Acción",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: h === "Monto" ? "right" : "left",
                          fontSize: 10,
                          fontWeight: 700,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.07em",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pendientesFiltrados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          padding: "36px 0",
                          textAlign: "center",
                          color: "var(--text-muted)",
                          fontSize: 13,
                        }}
                      >
                        No hay obligaciones
                        {filtro !== "todas" ? " en este filtro" : ""}.
                      </td>
                    </tr>
                  ) : (
                    pendientesFiltrados.map((f, i) => {
                      const dias = diasHastaVencimiento(f.fechaVencimiento);
                      const badge = badgeEstado(dias);
                      return (
                        <motion.tr
                          key={f.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.03 }}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background:
                              i % 2 === 0
                                ? "var(--bg-surface)"
                                : "var(--bg-base)",
                          }}
                        >
                          <td
                            style={{
                              padding: "10px 14px",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11,
                              color: "var(--text-muted)",
                            }}
                          >
                            {f.numeroFactura}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontWeight: 600,
                              color: "var(--text-primary)",
                              maxWidth: 160,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.entidad}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              color: "var(--text-secondary)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatFecha(f.fechaEmision)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              color: "var(--text-secondary)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatFecha(f.fechaVencimiento)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontFamily: "var(--font-mono)",
                              color:
                                dias < 0
                                  ? "var(--status-error)"
                                  : "var(--text-secondary)",
                              fontWeight: dias < 0 ? 700 : 400,
                            }}
                          >
                            {dias > 0 ? `+${dias}d` : `${dias}d`}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              textAlign: "right",
                              fontFamily: "var(--font-mono)",
                              fontWeight: 700,
                              color: "var(--text-primary)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatCLP(f.monto)}
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: "3px 8px",
                                borderRadius: 4,
                                background: badge.bg,
                                color: badge.color,
                                letterSpacing: "0.04em",
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td style={{ padding: "10px 14px" }}>
                            <button
                              onClick={() => setFacturaAPagar(f)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                padding: "5px 12px",
                                borderRadius: 6,
                                border: "1px solid var(--primary)",
                                background:
                                  "var(--primary-muted, rgba(45,107,228,0.07))",
                                color: "var(--primary)",
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: "pointer",
                                whiteSpace: "nowrap",
                              }}
                            >
                              Pagar <ChevronRight size={11} />
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* ── Tab Historial */}
        {tab === "historial" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
          >
            <div
              style={{
                overflowX: "auto",
                border: "1px solid var(--border-default)",
                borderRadius: 10,
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 12,
                  minWidth: 560,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: "var(--bg-base)",
                      borderBottom: "1px solid var(--border-default)",
                    }}
                  >
                    {[
                      "Folio",
                      "Proveedor",
                      "Emisión",
                      "Vencimiento",
                      "Monto",
                      "Estado",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: h === "Monto" ? "right" : "left",
                          fontSize: 10,
                          fontWeight: 700,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.07em",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {historial.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          padding: "36px 0",
                          textAlign: "center",
                          color: "var(--text-muted)",
                          fontSize: 13,
                        }}
                      >
                        Sin pagos registrados aún.
                      </td>
                    </tr>
                  ) : (
                    historial.map((f, i) => (
                      <tr
                        key={f.id}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                          background:
                            i % 2 === 0
                              ? "var(--bg-surface)"
                              : "var(--bg-base)",
                        }}
                      >
                        <td
                          style={{
                            padding: "10px 14px",
                            fontFamily: "var(--font-mono)",
                            fontSize: 11,
                            color: "var(--text-muted)",
                          }}
                        >
                          {f.numeroFactura}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {f.entidad}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {formatFecha(f.fechaEmision)}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {formatFecha(f.fechaVencimiento)}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            textAlign: "right",
                            fontFamily: "var(--font-mono)",
                            fontWeight: 700,
                            color: "var(--text-primary)",
                          }}
                        >
                          {formatCLP(f.monto)}
                        </td>
                        <td style={{ padding: "10px 14px" }}>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "3px 8px",
                              borderRadius: 4,
                              background: "rgba(22,163,74,0.10)",
                              color: "var(--status-success)",
                              letterSpacing: "0.04em",
                            }}
                          >
                            Pagada
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </div>

      {/* Modal pago */}
      <AnimatePresence>
        {facturaAPagar && (
          <ModalPago
            factura={facturaAPagar}
            onConfirm={confirmarPago}
            onCancel={() => setFacturaAPagar(null)}
            procesando={procesando}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div style={{ padding: "24px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <CxpModule />
      </div>
    </LocalErrorBoundary>
  );
}

"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { onSnapshot } from "firebase/firestore";
import {
  FinanzasRepository,
  FacturaFinanzas,
} from "@/lib/repositories/FinanzasRepository";
import { UploadCloud, Loader2, ChevronLeft } from "lucide-react";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

// FacturaCxC importada desde FinanzasRepository (FacturaFinanzas con _fuente)
// addDias30 permanece local — es lógica de negocio de esta UI

function addDias30(isoDate: string): string {
  const d = new Date(isoDate);
  d.setDate(d.getDate() + 30);
  return d.toISOString().split("T")[0];
}

type FiltroTab = "todas" | "vencidas" | "por_vencer" | "corrientes";
type TabPrincipal = "pendientes" | "historial";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtCLP = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

const fmtFecha = (iso: string) => {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

const diasHastaVenc = (fechaVencimiento: string): number => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const venc = new Date(fechaVencimiento + "T00:00:00");
  return Math.ceil((venc.getTime() - hoy.getTime()) / 86400000);
};

// ─── Lector XML SII (Ventas) ──────────────────────────────────────────────────

// ─── Lector XML SII (Ventas) ──────────────────────────────────────────────────

async function procesarXMLDTE(
  file: File,
  organizationId: string,
): Promise<Omit<FacturaFinanzas, "id" | "_fuente"> | null> {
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
  // El receptor de mi venta es la entidad que me debe pagar
  const entidad =
    doc.querySelector("Receptor > RznSocRecep")?.textContent ||
    doc.querySelector("RznSocRecep")?.textContent ||
    "Cliente Desconocido";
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
    tipo: "Emitida",
    monto,
    fechaEmision,
    fechaVencimiento,
    estado: "Pendiente",
  };
}

// ─── Error Boundary ───────────────────────────────────────────────────────────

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
            color: "var(--status-error)",
            border: "1px solid var(--status-error)",
            borderRadius: 8,
          }}
        >
          <strong>Error en módulo CxC</strong>
          <p style={{ fontSize: 12, marginTop: 4 }}>
            {this.state.error?.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Modal de liquidación ─────────────────────────────────────────────────────

interface ModalLiquidarProps {
  factura: FacturaFinanzas | null;
  onConfirm: (id: string) => Promise<void>;
  onClose: () => void;
  confirmando: boolean;
}

function ModalLiquidar({
  factura,
  onConfirm,
  onClose,
  confirmando,
}: ModalLiquidarProps) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  if (!factura || !mounted || typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.55)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        onClick={onClose}
      >
        <motion.div
          key="modal"
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: 12,
            padding: "28px 32px",
            width: 420,
            maxWidth: "90vw",
          }}
        >
          <h3
            style={{
              color: "var(--text-primary)",
              fontSize: 16,
              fontWeight: 600,
              marginBottom: 8,
            }}
          >
            Confirmar Cobro
          </h3>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: 13.5,
              marginBottom: 24,
            }}
          >
            ¿Confirmas el cobro de{" "}
            <span
              style={{
                fontFamily: "var(--font-mono)",
                color: "var(--text-primary)",
                fontWeight: 600,
              }}
            >
              {fmtCLP(factura.monto)}
            </span>{" "}
            de{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {factura.entidad}
            </strong>
            ?
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button
              onClick={onClose}
              disabled={confirmando}
              style={{
                padding: "8px 18px",
                borderRadius: 6,
                border: "1px solid var(--border-default)",
                background: "transparent",
                color: "var(--text-secondary)",
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
            <button
              onClick={() => onConfirm(factura.id)}
              disabled={confirmando}
              style={{
                padding: "8px 18px",
                borderRadius: 6,
                border: "none",
                background: "var(--primary)",
                color: "#fff",
                fontSize: 13,
                fontWeight: 600,
                cursor: confirmando ? "not-allowed" : "pointer",
                opacity: confirmando ? 0.7 : 1,
              }}
            >
              {confirmando ? "Procesando…" : "Confirmar cobro"}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  );
}

// ─── Aging colors ─────────────────────────────────────────────────────────────

const AGING_TRAMOS = [
  { label: "Corriente (no vencida)", color: "var(--status-success)" },
  { label: "1–30 días vencida", color: "#84cc16" },
  { label: "31–60 días vencida", color: "var(--status-warning)" },
  { label: "61–90 días vencida", color: "#ea580c" },
  { label: "+90 días vencida", color: "var(--status-error)" },
];

function agingTramo(dias: number): number {
  if (dias > 0) return 0; // corriente
  const abs = Math.abs(dias);
  if (abs <= 30) return 1;
  if (abs <= 60) return 2;
  if (abs <= 90) return 3;
  return 4;
}

// ─── Badge de estado ──────────────────────────────────────────────────────────

function BadgeEstado({
  estado,
  dias,
}: {
  estado: FacturaFinanzas["estado"];
  dias: number;
}) {
  let label = "";
  let bg = "";
  let color = "";

  if (estado === "Anulada") {
    label = "ANULADA";
    bg = "rgba(161,161,170,0.18)";
    color = "var(--text-muted)";
  } else if (estado === "Pagada") {
    label = "PAGADA";
    bg = "rgba(22,163,74,0.12)";
    color = "var(--status-success)";
  } else if (dias < 0) {
    label = "VENCIDA";
    bg = "rgba(220,38,38,0.12)";
    color = "var(--status-error)";
  } else if (dias <= 7) {
    label = "POR VENCER";
    bg = "rgba(234,179,8,0.15)";
    color = "#b45309";
  } else {
    label = "PENDIENTE";
    bg = "rgba(217,119,6,0.12)";
    color = "var(--status-warning)";
  }

  return (
    <span
      style={{
        background: bg,
        color,
        padding: "2px 8px",
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: "0.06em",
        fontFamily: "var(--font-mono)",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  titulo: string;
  valor: string | number;
  subtitulo?: string;
  colorValor?: string;
  delay?: number;
}

function KpiCard({
  titulo,
  valor,
  subtitulo,
  colorValor,
  delay = 0,
}: KpiCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 10,
        padding: "16px 20px",
        flex: 1,
        minWidth: 0,
      }}
    >
      <p
        style={{
          fontSize: 11,
          color: "var(--text-muted)",
          fontWeight: 500,
          marginBottom: 6,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
        }}
      >
        {titulo}
      </p>
      <p
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: 22,
          fontWeight: 700,
          color: colorValor ?? "var(--text-primary)",
          lineHeight: 1,
        }}
      >
        {valor}
      </p>
      {subtitulo && (
        <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
          {subtitulo}
        </p>
      )}
    </motion.div>
  );
}

// ─── Módulo principal ─────────────────────────────────────────────────────────
function CxcModule() {
  const { user, sesion } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [facturas, setFacturas] = useState<FacturaFinanzas[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<FiltroTab>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [tab, setTab] = useState<TabPrincipal>("pendientes");
  const [liquidarId, setLiquidarId] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [procesandoXML, setProcesandoXML] = useState(false);

  const isGuest =
    user?.isAnonymous || (user?.uid?.startsWith("demo-") ?? false);

  // ── Load data — escucha en tiempo real ambas colecciones ──────────────────
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const orgId = sesion.organizationId;
    let facturasFF: FacturaFinanzas[] = [];
    let facturasCxC: FacturaFinanzas[] = [];
    let resolved = 0;

    function merge() {
      resolved++;
      if (resolved >= 2) {
        setFacturas([...facturasFF, ...facturasCxC]);
        setLoading(false);
      }
    }

    // Colección 1: facturas emitidas manuales
    const unsubFF = FinanzasRepository.subscribeFacturasEmitidas(
      orgId,
      (docs) => {
        facturasFF = docs.map((d) => ({
          id: d.id,
          _fuente: "finanzas_facturacion" as const,
          ...(d.data() as Omit<FacturaFinanzas, "id" | "_fuente">),
        }));
        setFacturas([...facturasFF, ...facturasCxC]);
        setLoading(false);
      },
    );

    // Colección 2: cuentas por cobrar generadas desde EDP
    const unsubCxC = FinanzasRepository.subscribeCuentasPorCobrar(
      orgId,
      (docs) => {
        facturasCxC = docs.map((d) => {
          const data = d.data();
          const fechaEmision =
            (data.fechaEmisionCxC as string | undefined)?.split("T")[0] ??
            new Date().toISOString().split("T")[0];
          return {
            id: d.id,
            _fuente: "cuentas_por_cobrar" as const,
            organizationId: data.organizationId as string,
            numeroFactura: `EDP-${(data.numeroEdp as number | undefined) ?? d.id.slice(-6)}`,
            entidad:
              (data.nombreCorto as string | undefined) ??
              `Proyecto ${(data.projectId as string | undefined)?.slice(-6) ?? ""}`,
            tipo: "Emitida" as const,
            monto: (data.montoTotal ?? data.montoNeto ?? 0) as number,
            fechaEmision,
            fechaVencimiento: addDias30(fechaEmision),
            estado:
              (data.estadoCobranza as string) === "pagada"
                ? ("Pagada" as const)
                : ("Pendiente" as const),
          };
        });
        setFacturas([...facturasFF, ...facturasCxC]);
        setLoading(false);
      },
    );

    return () => {
      unsubFF();
      unsubCxC();
    };
  }, [sesion?.organizationId, isGuest]);

  // ── Derived data ───────────────────────────────────────────────────────────
  const pendientes = useMemo(
    () => facturas.filter((f) => f.estado === "Pendiente"),
    [facturas],
  );
  const historial = useMemo(
    () =>
      facturas
        .filter((f) => f.estado === "Pagada")
        .sort(
          (a, b) =>
            new Date(b.fechaVencimiento).getTime() -
            new Date(a.fechaVencimiento).getTime(),
        ),
    [facturas],
  );

  // KPIs
  const totalPorCobrar = useMemo(
    () => pendientes.reduce((acc, f) => acc + f.monto, 0),
    [pendientes],
  );
  const vencidas = useMemo(
    () => pendientes.filter((f) => diasHastaVenc(f.fechaVencimiento) < 0),
    [pendientes],
  );
  const totalVencidas = useMemo(
    () => vencidas.reduce((acc, f) => acc + f.monto, 0),
    [vencidas],
  );
  const porVencer30 = useMemo(
    () =>
      pendientes.filter((f) => {
        const d = diasHastaVenc(f.fechaVencimiento);
        return d >= 0 && d <= 30;
      }),
    [pendientes],
  );
  const totalPorVencer30 = useMemo(
    () => porVencer30.reduce((acc, f) => acc + f.monto, 0),
    [porVencer30],
  );

  // Aging
  const agingData = useMemo(() => {
    const totales = [0, 0, 0, 0, 0];
    pendientes.forEach((f) => {
      const d = diasHastaVenc(f.fechaVencimiento);
      totales[agingTramo(d)] += f.monto;
    });
    return totales;
  }, [pendientes]);

  const agingTotal = agingData.reduce((a, b) => a + b, 0);

  // Tabla filtrada
  const facturasFiltradas = useMemo(() => {
    let base = facturas.filter(
      (f) => f.estado === "Pendiente" || f.estado === "Anulada",
    );

    if (filtro === "vencidas") {
      base = base.filter(
        (f) =>
          f.estado === "Pendiente" && diasHastaVenc(f.fechaVencimiento) < 0,
      );
    } else if (filtro === "por_vencer") {
      base = base.filter((f) => {
        const d = diasHastaVenc(f.fechaVencimiento);
        return f.estado === "Pendiente" && d >= 0 && d <= 30;
      });
    } else if (filtro === "corrientes") {
      base = base.filter(
        (f) =>
          f.estado === "Pendiente" && diasHastaVenc(f.fechaVencimiento) > 30,
      );
    }

    if (busqueda.trim()) {
      const term = busqueda.toLowerCase();
      base = base.filter(
        (f) =>
          f.entidad.toLowerCase().includes(term) ||
          f.numeroFactura.toLowerCase().includes(term),
      );
    }

    return base.sort(
      (a, b) =>
        new Date(a.fechaVencimiento).getTime() -
        new Date(b.fechaVencimiento).getTime(),
    );
  }, [facturas, filtro, busqueda]);

  // ── Liquidar ───────────────────────────────────────────────────────────────
  const facturaParaLiquidar = useMemo(
    () => facturas.find((f) => f.id === liquidarId) ?? null,
    [facturas, liquidarId],
  );

  const handleConfirmarLiquidacion = async (id: string) => {
    setConfirmando(true);
    try {
      const factura = facturas.find((f) => f.id === id);
      const fuente = factura?._fuente ?? "finanzas_facturacion";

      if (fuente === "cuentas_por_cobrar") {
        await FinanzasRepository.actualizarCuentaPorCobrar(id, {
          estadoCobranza: "pagada",
          fechaCobro: new Date().toISOString(),
        });
      } else {
        await FinanzasRepository.actualizarFactura(id, {
          estado: "Pagada",
        });
      }
      // onSnapshot actualizará el estado automáticamente.
      toast.success("Cobro registrado correctamente");
      setLiquidarId(null);
    } catch {
      toast.error(
        "No se pudo registrar el cobro. La factura NO se marcó como pagada — vuelve a intentarlo.",
      );
    } finally {
      setConfirmando(false);
    }
  };

  // ── Importar XML (Venta) ──────────────────────────────────────────────────
  async function handleImportarXML(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !sesion?.organizationId) return;

    try {
      setProcesandoXML(true);
      const factura = await procesarXMLDTE(file, sesion.organizationId);
      if (!factura)
        throw new Error("No se pudo extraer la información del DTE.");

      // Check if already exists in local state
      const yaExiste = facturas.some(
        (f) =>
          f.numeroFactura === factura.numeroFactura &&
          f.entidad === factura.entidad &&
          f.tipo === "Emitida",
      );
      if (yaExiste) {
        toast.warning("Esta factura ya fue ingresada al sistema.");
        return;
      }

      await FinanzasRepository.crearFactura(sesion.organizationId, {
        numeroFactura: factura.numeroFactura,
        entidad: factura.entidad,
        tipo: factura.tipo,
        monto: factura.monto,
        fechaEmision: factura.fechaEmision,
        fechaVencimiento: factura.fechaVencimiento,
        estado: factura.estado,
      });
      toast.success(
        `DTE importado: ${factura.entidad} por ${fmtCLP(factura.monto)}`,
      );
    } catch (err: any) {
      toast.error(err.message || "Error al procesar el archivo XML.");
    } finally {
      setProcesandoXML(false);
      e.target.value = "";
    }
  }

  // ── Skeleton ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            height: 32,
            background: "var(--bg-elevated)",
            borderRadius: 6,
            width: "30%",
            opacity: 0.5,
          }}
        />
        <div style={{ display: "flex", gap: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: 88,
                background: "var(--bg-elevated)",
                borderRadius: 10,
                opacity: 0.4,
              }}
            />
          ))}
        </div>
        <div
          style={{
            height: 220,
            background: "var(--bg-elevated)",
            borderRadius: 10,
            opacity: 0.35,
          }}
        />
      </div>
    );
  }

  // ── Guest state ────────────────────────────────────────────────────────────
  if (isGuest) {
    return (
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: 10,
          padding: 32,
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: 14,
        }}
      >
        Inicia sesión para ver tus Cuentas por Cobrar.
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <Link href="/dashboard/finanzas" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 'bold', color: 'var(--text-secondary)', textDecoration: 'none', marginBottom: '16px' }} className="hover:text-[var(--text-primary)] transition-colors">
            <ChevronLeft size={16} />
            Volver a Finanzas
          </Link>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "var(--text-primary)",
              letterSpacing: "-0.02em",
              marginBottom: 2,
            }}
          >
            Cuentas por Cobrar
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Facturas emitidas — montos que clientes deben pagar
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
          {procesandoXML ? "Procesando..." : "Importar DTE Venta"}
          <input
            type="file"
            accept=".xml"
            style={{ display: "none" }}
            disabled={procesandoXML || isGuest}
            onChange={handleImportarXML}
          />
        </label>
      </motion.div>

      {/* KPI Cards */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <KpiCard
          titulo="Total por Cobrar"
          valor={fmtCLP(totalPorCobrar)}
          subtitulo={`${pendientes.length} factura${pendientes.length !== 1 ? "s" : ""} pendiente${pendientes.length !== 1 ? "s" : ""}`}
          delay={0.04}
        />
        <KpiCard
          titulo="Vencidas"
          valor={fmtCLP(totalVencidas)}
          subtitulo={`${vencidas.length} factura${vencidas.length !== 1 ? "s" : ""}`}
          colorValor={totalVencidas > 0 ? "var(--status-error)" : undefined}
          delay={0.08}
        />
        <KpiCard
          titulo="Por Vencer (30d)"
          valor={fmtCLP(totalPorVencer30)}
          subtitulo={`${porVencer30.length} factura${porVencer30.length !== 1 ? "s" : ""}`}
          colorValor={
            totalPorVencer30 > 0 ? "var(--status-warning)" : undefined
          }
          delay={0.12}
        />
        <KpiCard
          titulo="Facturas Pendientes"
          valor={pendientes.length}
          subtitulo="en estado Pendiente"
          delay={0.16}
        />
      </div>

      {/* Aging Table */}
      {pendientes.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.2 }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 10,
            padding: "18px 20px",
          }}
        >
          <p
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              marginBottom: 14,
            }}
          >
            Distribución por antigüedad (Aging)
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {AGING_TRAMOS.map((tramo, i) => {
              const monto = agingData[i] ?? 0;
              const pct = agingTotal > 0 ? (monto / agingTotal) * 100 : 0;
              return (
                <div
                  key={i}
                  style={{ display: "flex", alignItems: "center", gap: 12 }}
                >
                  <div style={{ width: 180, flexShrink: 0 }}>
                    <span
                      style={{ fontSize: 12, color: "var(--text-secondary)" }}
                    >
                      {tramo.label}
                    </span>
                  </div>
                  <div
                    style={{
                      flex: 1,
                      height: 6,
                      background: "var(--bg-elevated)",
                      borderRadius: 99,
                      overflow: "hidden",
                    }}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.5, delay: 0.25 + i * 0.06 }}
                      style={{
                        height: "100%",
                        background: tramo.color,
                        borderRadius: 99,
                      }}
                    />
                  </div>
                  <div
                    style={{ width: 110, textAlign: "right", flexShrink: 0 }}
                  >
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 11.5,
                        color: "var(--text-primary)",
                        fontWeight: 600,
                      }}
                    >
                      {fmtCLP(monto)}
                    </span>
                  </div>
                  <div style={{ width: 44, textAlign: "right", flexShrink: 0 }}>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 11,
                        color: "var(--text-muted)",
                      }}
                    >
                      {pct.toFixed(0)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.24 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: 10,
          overflow: "hidden",
        }}
      >
        {/* Tab switcher */}
        <div
          style={{
            display: "flex",
            borderBottom: "1px solid var(--border-subtle)",
            padding: "0 20px",
          }}
        >
          {(
            [
              { key: "pendientes", label: "Pendientes / Activas" },
              { key: "historial", label: "Historial de Cobros" },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              style={{
                padding: "12px 16px",
                fontSize: 13,
                fontWeight: tab === t.key ? 600 : 400,
                color: tab === t.key ? "var(--primary)" : "var(--text-muted)",
                background: "none",
                border: "none",
                borderBottom:
                  tab === t.key
                    ? "2px solid var(--primary)"
                    : "2px solid transparent",
                cursor: "pointer",
                marginBottom: -1,
                transition: "color 0.15s",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab: Pendientes */}
        {tab === "pendientes" && (
          <div>
            {/* Filters */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "14px 20px",
                borderBottom: "1px solid var(--border-subtle)",
                flexWrap: "wrap",
              }}
            >
              {(
                [
                  { key: "todas", label: "Todas" },
                  { key: "vencidas", label: "Vencidas" },
                  { key: "por_vencer", label: "Por vencer" },
                  { key: "corrientes", label: "Corrientes" },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFiltro(f.key)}
                  style={{
                    padding: "5px 13px",
                    fontSize: 12,
                    fontWeight: filtro === f.key ? 600 : 400,
                    color:
                      filtro === f.key
                        ? "var(--primary)"
                        : "var(--text-secondary)",
                    background:
                      filtro === f.key
                        ? "rgba(45,107,228,0.1)"
                        : "var(--bg-elevated)",
                    border:
                      filtro === f.key
                        ? "1px solid rgba(45,107,228,0.3)"
                        : "1px solid var(--border-subtle)",
                    borderRadius: 6,
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  {f.label}
                </button>
              ))}

              <div style={{ flex: 1, minWidth: 200 }}>
                <input
                  type="text"
                  placeholder="Buscar por cliente o folio…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "6px 12px",
                    fontSize: 12.5,
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 6,
                    color: "var(--text-primary)",
                    outline: "none",
                  }}
                />
              </div>
            </div>

            {/* Table */}
            {facturasFiltradas.length === 0 ? (
              <div
                style={{
                  padding: 40,
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: 13.5,
                }}
              >
                No hay facturas en este filtro.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 12.5,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: "var(--bg-elevated)",
                      }}
                    >
                      {[
                        "Folio",
                        "Cliente",
                        "Emisión",
                        "Vencimiento",
                        "Días",
                        "Monto",
                        "Estado",
                        "Acciones",
                      ].map((col) => (
                        <th
                          key={col}
                          style={{
                            padding: "9px 14px",
                            textAlign: "left",
                            color: "var(--text-muted)",
                            fontWeight: 500,
                            fontSize: 11,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {facturasFiltradas.map((f, idx) => {
                      const dias = diasHastaVenc(f.fechaVencimiento);
                      const diasLabel =
                        f.estado === "Anulada"
                          ? "—"
                          : dias < 0
                            ? `${Math.abs(dias)}d vencida`
                            : `Vence en ${dias}d`;
                      const diasColor =
                        f.estado === "Anulada"
                          ? "var(--text-muted)"
                          : dias < 0
                            ? "var(--status-error)"
                            : dias <= 7
                              ? "var(--status-warning)"
                              : "var(--status-success)";

                      return (
                        <motion.tr
                          key={f.id}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.15, delay: idx * 0.03 }}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                          }}
                        >
                          <td
                            style={{
                              padding: "10px 14px",
                              color: "var(--text-primary)",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11.5,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.numeroFactura}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              color: "var(--text-primary)",
                              fontWeight: 500,
                              maxWidth: 180,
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
                              fontFamily: "var(--font-mono)",
                              fontSize: 11.5,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {fmtFecha(f.fechaEmision)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              color: "var(--text-secondary)",
                              fontFamily: "var(--font-mono)",
                              fontSize: 11.5,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {fmtFecha(f.fechaVencimiento)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              color: diasColor,
                              fontFamily: "var(--font-mono)",
                              fontSize: 11,
                              whiteSpace: "nowrap",
                              fontWeight: 600,
                            }}
                          >
                            {diasLabel}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              fontFamily: "var(--font-mono)",
                              fontSize: 12,
                              fontWeight: 600,
                              color: "var(--text-primary)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {fmtCLP(f.monto)}
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <BadgeEstado estado={f.estado} dias={dias} />
                          </td>
                          <td
                            style={{
                              padding: "10px 14px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.estado === "Pendiente" && (
                              <button
                                onClick={() => setLiquidarId(f.id)}
                                style={{
                                  padding: "5px 12px",
                                  fontSize: 11.5,
                                  fontWeight: 600,
                                  background: "rgba(45,107,228,0.1)",
                                  color: "var(--primary)",
                                  border: "1px solid rgba(45,107,228,0.25)",
                                  borderRadius: 5,
                                  cursor: "pointer",
                                  transition: "all 0.15s",
                                }}
                              >
                                Liquidar
                              </button>
                            )}
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab: Historial */}
        {tab === "historial" && (
          <div>
            {historial.length === 0 ? (
              <div
                style={{
                  padding: 40,
                  textAlign: "center",
                  color: "var(--text-muted)",
                  fontSize: 13.5,
                }}
              >
                No hay facturas cobradas aún.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 12.5,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        background: "var(--bg-elevated)",
                      }}
                    >
                      {[
                        "Folio",
                        "Cliente",
                        "Monto",
                        "Fecha Emisión",
                        "Fecha Cobro",
                        "Estado",
                      ].map((col) => (
                        <th
                          key={col}
                          style={{
                            padding: "9px 14px",
                            textAlign: "left",
                            color: "var(--text-muted)",
                            fontWeight: 500,
                            fontSize: 11,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {historial.map((f, idx) => (
                      <motion.tr
                        key={f.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15, delay: idx * 0.03 }}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-primary)",
                            fontFamily: "var(--font-mono)",
                            fontSize: 11.5,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {f.numeroFactura}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-primary)",
                            fontWeight: 500,
                            maxWidth: 200,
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
                            fontFamily: "var(--font-mono)",
                            fontSize: 12,
                            fontWeight: 600,
                            color: "var(--status-success)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtCLP(f.monto)}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-secondary)",
                            fontFamily: "var(--font-mono)",
                            fontSize: 11.5,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtFecha(f.fechaEmision)}
                        </td>
                        <td
                          style={{
                            padding: "10px 14px",
                            color: "var(--text-secondary)",
                            fontFamily: "var(--font-mono)",
                            fontSize: 11.5,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtFecha(f.fechaVencimiento)}
                        </td>
                        <td
                          style={{ padding: "10px 14px", whiteSpace: "nowrap" }}
                        >
                          <BadgeEstado estado={f.estado} dias={1} />
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Modal liquidar */}
      {liquidarId && (
        <ModalLiquidar
          factura={facturaParaLiquidar}
          onConfirm={handleConfirmarLiquidacion}
          onClose={() => setLiquidarId(null)}
          confirmando={confirmando}
        />
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div style={{ padding: "24px 32px", maxWidth: 1280, margin: "0 auto" }}>
        <CxcModule />
      </div>
    </LocalErrorBoundary>
  );
}

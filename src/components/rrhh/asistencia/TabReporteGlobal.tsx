"use client";
import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { urlImagenQR } from "@/lib/utils/qrImagen";
import { listarFichasCompletas } from "@/lib/services/dotacionClient";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { formatFechaConOpciones } from "@/lib/formato";

/**
 * RRHH — ASISTENCIA GLOBAL (Centro de control premium)
 *
 * Cuatro tabs:
 *  1. Dashboard  — Vista live marcajes de hoy, KPIs, anomalías
 *  2. QR Manager — Genera y gestiona QR tokens por proyecto
 *  3. Capataz    — Marcaje masivo de cuadrilla sin QR
 *  4. Exportar   — CSV formato Resolución Exenta N°38
 *
 * Cumplimiento: Res. Exenta N°38 · Ley 21.561 (40H) · CT Art. 33
 */

import React, { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList,
  QrCode,
  Users,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
  Shield,
  LogIn,
  LogOut,
  Coffee,
  Loader2,
  Copy,
  TrendingUp,
  FileText,
  Zap,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { asistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { RRHHRepository } from "@/lib/repositories/RRHHRepo";
import type {
  MarcajeAsistencia,
  TipoMarcaje,
  Geocerca,
} from "@/types/asistencia";
import {
  TIPO_MARCAJE_LABELS,
  METODO_LABELS,
  GEOCERCA_RADIO_DEFAULT,
} from "@/types/asistencia";
import type { Trabajador } from "@/types/rrhh";

// ─── Tipos ────────────────────────────────────────────────────────────────────

type Tab = "dashboard" | "qr" | "capataz" | "exportar";

interface ProyectoOption {
  id: string;
  nombre: string;
  /**
   * RUT de la obra ante la DT (Proyecto.rutObra), cuando la obra lo declara
   * con RUT propio en vez de bajo el RUT de la empresa. Agregado 2026-08-21
   * — antes el export de fiscalización DT solo conocía el `id` interno del
   * proyecto, que la Dirección del Trabajo no reconoce como identificador.
   */
  rutObra?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatHora(ts: unknown): string {
  try {
    if (!ts) return "—";
    if (typeof (ts as { toDate?: () => Date }).toDate === "function")
      return (ts as { toDate: () => Date })
        .toDate()
        .toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
    return "—";
  } catch {
    return "—";
  }
}

function hoyISO() {
  return fechaISOChile();
}

function buildQRUrl(token: string) {
  const base =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://obrapro.cl";
  return `${base}/marca-asistencia/${token}`;
}

function buildQRImageUrl(token: string) {
  return urlImagenQR(buildQRUrl(token), { tamano: 280, margen: 16 });
}

function tipoColor(tipo: TipoMarcaje): string {
  if (tipo === "entrada") return "var(--status-success)";
  if (tipo === "salida") return "var(--status-error)";
  if (tipo === "inicio_colacion") return "var(--status-warning)";
  return "var(--primary)";
}

function arrayToCSV(rows: Record<string, string>[]): string {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.join(";"),
    ...rows.map((r) =>
      headers.map((h) => `"${String(neutralizarFormula(r[h] ?? "")).replace(/"/g, '""')}"`).join(";"),
    ),
  ].join("\n");
}

function downloadCSV(data: string, filename: string) {
  const blob = new Blob(["﻿" + data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  sub,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  sub?: string;
}) {
  return (
    <div data-kpi
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 16,
        padding: "16px 24px",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 16,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase" as const,
            letterSpacing: "0.1em",
            color: "var(--text-muted)",
          }}
        >
          {label}
        </span>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            background: `color-mix(in srgb, ${color} 12%, transparent)`,
            border: `1px solid color-mix(in srgb, ${color} 28%, transparent)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={15} color={color} />
        </div>
      </div>
      <div
        style={{
          fontSize: 28,
          fontWeight: 900,
          color: "var(--text-primary)",
          letterSpacing: "-0.03em",
          fontFamily: "monospace",
        }}
      >
        {value}
      </div>
      {sub && (
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4.0 }}>
          {sub}
        </div>
      )}
    </div>
  );
}

// ─── Página ───────────────────────────────────────────────────────────────────

export default function TabReporteGlobal() {
  const { user, sesion } = useAuth();
  const orgId = sesion?.organizationId ?? "";

  const [tab, setTab] = useState<Tab>("dashboard");
  const [fecha, setFecha] = useState(hoyISO());
  const [marcajes, setMarcajes] = useState<MarcajeAsistencia[]>([]);
  const [proyectos, setProyectos] = useState<ProyectoOption[]>([]);
  const [proyectoFiltro, setProyectoFiltro] = useState("");
  const [loadingMarcajes, setLoadingMarcajes] = useState(false);

  // QR state
  const [proyectoQR, setProyectoQR] = useState("");
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrGeocerca, setQrGeocerca] = useState<Geocerca>({
    lat: -33.4489,
    lng: -70.6693,
    radioMetros: GEOCERCA_RADIO_DEFAULT,
  });
  const [qrCopiado, setQrCopiado] = useState(false);

  // Capataz state
  const [proyectoCapataz, setProyectoCapataz] = useState("");
  const [trabajadoresCapataz, setTrabajadoresCapataz] = useState<Trabajador[]>(
    [],
  );
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [tipoCapataz, setTipoCapataz] = useState<TipoMarcaje>("entrada");
  const [motivoCapataz, setMotivoCapataz] = useState("");
  const [marcandoCapataz, setMarcandoCapataz] = useState(false);
  const [resultadoCapataz, setResultadoCapataz] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);

  // ── Proyectos ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!orgId || user?.isAnonymous) return;
    const projectRepo = projectApplicationService;
    projectRepo
      .listByOrganization(orgId)
      .then((proyectos) =>
        setProyectos(
          proyectos.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            rutObra:
              typeof (p as { rutObra?: unknown }).rutObra === "string"
                ? (p as { rutObra?: string }).rutObra
                : undefined,
          })),
        ),
      )
      .catch((e) => {
        console.error("[Asistencia] No se pudieron cargar las obras:", e);
        toast.error("No se pudieron cargar las obras. Recarga la página para reintentar.");
      });
  }, [orgId, user]);

  // ── Marcajes ────────────────────────────────────────────────────────────────
  const cargarMarcajes = useCallback(async () => {
    if (!orgId) return;
    setLoadingMarcajes(true);
    try {
      const data = await asistenciaRepository.getMarcajesPorFecha(
        orgId,
        fecha,
        proyectoFiltro || undefined,
      );
      setMarcajes(data);
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudieron cargar los marcajes de asistencia. Revisa tu conexión y recarga.",
      );
    } finally {
      setLoadingMarcajes(false);
    }
  }, [orgId, fecha, proyectoFiltro]);

  useEffect(() => {
    if (tab === "dashboard") void cargarMarcajes();
  }, [tab, cargarMarcajes]);

  const entradas = marcajes.filter((m) => m.tipo === "entrada").length;
  const salidas = marcajes.filter((m) => m.tipo === "salida").length;
  const alertas = marcajes.filter((m) => m.dentroGeocerca === false).length;
  const manuales = marcajes.filter(
    (m) => m.metodo === "manual_supervisor",
  ).length;

  // ── QR Manager ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!proyectoQR || !orgId) return;
    setQrLoading(true);
    setQrToken(null);
    asistenciaRepository
      .getQRTokenByProyecto(orgId, proyectoQR)
      .then((qr) => {
        setQrToken(qr?.token ?? null);
        if (qr?.geocerca) setQrGeocerca(qr.geocerca);
      })
      .catch((e) => {
        console.error("[Asistencia] No se pudo leer el QR de la obra:", e);
        toast.error(
          "No se pudo leer el QR de la obra. No generes uno nuevo hasta reintentar: el actual dejaría de servir.",
        );
      })
      .finally(() => setQrLoading(false));
  }, [proyectoQR, orgId]);

  const generarQR = async () => {
    if (!orgId || !proyectoQR) return;
    setQrLoading(true);
    try {
      const qr = await asistenciaRepository.crearQRToken({
        organizationId: orgId,
        proyectoId: proyectoQR,
        proyectoNombre:
          proyectos.find((p) => p.id === proyectoQR)?.nombre ?? proyectoQR,
        geocerca: qrGeocerca,
        creadoPor: user?.uid ?? "admin",
      });
      setQrToken(qr.token);
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudo generar el código QR de asistencia. Inténtalo de nuevo.",
      );
    } finally {
      setQrLoading(false);
    }
  };

  const copiarQR = () => {
    if (!qrToken) return;
    navigator.clipboard.writeText(buildQRUrl(qrToken)).then(() => {
      setQrCopiado(true);
      setTimeout(() => setQrCopiado(false), 2000);
    });
  };

  // ── Capataz ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!proyectoCapataz || !orgId) return;
    const repo = new RRHHRepository();
    repo
      .listTrabajadores(orgId, proyectoCapataz)
      .then((res) => {
        const lista = res.filter((t: Trabajador) => t.estado === "activo");
        setTrabajadoresCapataz(lista);
        setSeleccionados(new Set(lista.map((t) => t.id)));
      })
      .catch((e) => {
        console.error("[Asistencia] No se pudo cargar la cuadrilla:", e);
        toast.error("No se pudo cargar la cuadrilla de la obra. La lista vacía no significa que no haya trabajadores: reintenta.");
      });
  }, [proyectoCapataz, orgId]);

  const marcarCuadrilla = async () => {
    if (!proyectoCapataz || seleccionados.size === 0 || !user) return;
    setMarcandoCapataz(true);
    setResultadoCapataz(null);
    let ok = 0;
    let idToken = "";
    // Escritura server-side (fix de seguridad, jul-2026): ver comentario de
    // cabecera en /api/asistencia/marcar/route.ts. El timestamp de la cadena
    // de hashes ahora lo pone el reloj del servidor, no el del navegador.
    try {
      idToken = await user.getIdToken();
    } catch {
      setMarcandoCapataz(false);
      setResultadoCapataz(
        "No se pudo verificar tu sesión. Vuelve a iniciar sesión e inténtalo de nuevo.",
      );
      return;
    }
    for (const tId of seleccionados) {
      const t = trabajadoresCapataz.find((w) => w.id === tId);
      if (!t) continue;
      try {
        const res = await fetch("/api/asistencia/marcar", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            metodo: "capataz",
            proyectoId: proyectoCapataz,
            trabajadorId: t.id,
            tipo: tipoCapataz,
            geolocalizacion: null,
            motivoManual: motivoCapataz || null,
          }),
        });
        if (!res.ok) throw new Error("marcaje falló");
        ok++;
      } catch {
        /* continuar */
      }
    }
    setMarcandoCapataz(false);
    const total = seleccionados.size;
    setResultadoCapataz(
      ok === total
        ? `✓ ${ok} de ${total} trabajadores marcados.`
        : `Se marcaron ${ok} de ${total} trabajadores; ${total - ok} no se pudieron marcar. Revisa e inténtalo de nuevo.`,
    );
    void cargarMarcajes();
  };

  // ── Export ──────────────────────────────────────────────────────────────────
  /**
   * Filtro de proyecto(s) a exportar — RUT de obra como alternativa al
   * `proyectoId` interno (auditoría 2026-08-21).
   *
   * La Dirección del Trabajo fiscaliza por OBRA (identificada por su RUT
   * propio, `Proyecto.rutObra`), no por el id interno del ERP. Cuando el
   * proyecto seleccionado tiene RUT de obra, se incluyen TODOS los proyectos
   * de la organización que comparten ese mismo RUT (una obra grande puede
   * estar modelada como varios proyectos internos — fases, contratos — bajo
   * el mismo RUT ante la DT), así el export cubre la obra completa y no solo
   * el proyecto interno elegido. Si el proyecto no tiene RUT de obra propio
   * (lo habitual: se declara bajo el RUT de la empresa), el filtro sigue
   * siendo exactamente el `proyectoId` interno, como antes.
   */
  const resolverProyectosFiltro = useCallback((): {
    proyectoIds: string[] | undefined;
    rutObra: string | undefined;
  } => {
    if (!proyectoFiltro) return { proyectoIds: undefined, rutObra: undefined };
    const seleccionado = proyectos.find((p) => p.id === proyectoFiltro);
    if (seleccionado?.rutObra) {
      const hermanos = proyectos
        .filter((p) => p.rutObra === seleccionado.rutObra)
        .map((p) => p.id);
      return { proyectoIds: hermanos, rutObra: seleccionado.rutObra };
    }
    return { proyectoIds: [proyectoFiltro], rutObra: undefined };
  }, [proyectoFiltro, proyectos]);

  const handleExport = async () => {
    if (!orgId) return;
    setExportando(true);
    try {
      const { proyectoIds, rutObra } = resolverProyectosFiltro();
      // Si no se pueden leer las fichas, el archivo sale igual y se avisa.
      const dotacion = await listarFichasCompletas().catch(() => []);
      const rows = await asistenciaRepository.generarExportDT(
        orgId,
        fecha,
        fecha,
        proyectoIds,
        rutObra,
        new Map(dotacion.map((t) => [t.id, t.rut ?? ""])),
      );
      downloadCSV(arrayToCSV(rows), `asistencia_DT_${fecha}.csv`);
      const sinRut = rows.filter((r) => !r.RUT).length;
      if (sinRut > 0) {
        toast.warning(
          `${sinRut} ${sinRut === 1 ? "marca salió" : "marcas salieron"} sin RUT. Revisa las fichas antes de presentar el archivo.`,
        );
      }
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudo generar el export para la Dirección del Trabajo. Inténtalo de nuevo.",
      );
    } finally {
      setExportando(false);
    }
  };

  // ─── Estilos reutilizables ──────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    padding: "8px 16px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 8,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
    width: "100%",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: "var(--text-muted)",
    display: "block",
    marginBottom: 8,
  };

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "dashboard", label: "Dashboard Live", icon: TrendingUp },
    { id: "qr", label: "QR Manager", icon: QrCode },
    { id: "capataz", label: "Capataz", icon: Users },
    { id: "exportar", label: "Export DT", icon: Download },
  ];

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="px-0 @5xl:px-12 pt-6 @3xl:pt-10 pb-20">
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: 24,
          marginBottom: 40,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            minWidth: 0,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              flexShrink: 0,
              borderRadius: 16,
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ClipboardList size={22} color="var(--primary)" />
          </div>
          <div style={{ minWidth: 0 }}>
            <h2
              style={{
                fontSize: 30,
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.03em",
                margin: 0,
              }}
            >
              Control de Asistencia
            </h2>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: 13,
                margin: "4.0px 0 0",
              }}
            >
              Registro interno · Hash SHA-256 · Ley 40 Horas
            </p>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Shield size={13} color="var(--status-success)" />
          <span style={{ fontSize: 11, color: "var(--status-success)", fontWeight: 700 }}>
            Registro inmutable activo
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: "flex",
          gap: 8,
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
          borderRadius: 12,
          padding: 4.0,
          marginBottom: 32,
          width: "fit-content",
          maxWidth: "100%",
          overflowX: "auto",
        }}
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              display: "flex",
              alignItems: "center",
              flexShrink: 0,
              whiteSpace: "nowrap",
              gap: 8,
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              background: tab === t.id ? "var(--bg-elevated)" : "transparent",
              color: tab === t.id ? "var(--text-primary)" : "var(--text-muted)",
              fontSize: 13,
              fontWeight: 700,
              transition: "all 0.15s",
            }}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ══ DASHBOARD ══ */}
        {tab === "dashboard" && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {/* Filtros */}
            <div
              style={{
                display: "flex",
                gap: 16,
                marginBottom: 24,
                flexWrap: "wrap",
                alignItems: "flex-end",
              }}
            >
              <div>
                <label htmlFor="tab-reporte-global-fecha" style={labelStyle}>Fecha</label>
                <input id="tab-reporte-global-fecha"
                  type="date"
                  value={fecha}
                  max={hoyISO()}
                  onChange={(e) => setFecha(e.target.value || hoyISO())}
                  style={{ ...inputStyle, width: 160 }}
                />
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <label htmlFor="tab-reporte-global-proyecto" style={labelStyle}>Proyecto</label>
                <select id="tab-reporte-global-proyecto"
                  value={proyectoFiltro}
                  onChange={(e) => setProyectoFiltro(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">Todos los proyectos</option>
                  {proyectos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={cargarMarcajes}
                disabled={loadingMarcajes}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 16px",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 8,
                  color: "var(--text-secondary)",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <RefreshCw
                  size={13}
                  style={{
                    animation: loadingMarcajes
                      ? "spin 1s linear infinite"
                      : "none",
                  }}
                />{" "}
                Actualizar
              </button>
            </div>

            {/* KPIs */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: 16,
                marginBottom: 32,
              }}
            >
              <KpiCard
                label="Entradas"
                value={entradas}
                icon={LogIn}
                color="var(--status-success)"
                sub="marcajes de entrada"
              />
              <KpiCard
                label="Salidas"
                value={salidas}
                icon={LogOut}
                color="var(--status-error)"
                sub="marcajes de salida"
              />
              <KpiCard
                label="Alertas GPS"
                value={alertas}
                icon={MapPin}
                color="var(--status-warning)"
                sub="fuera de geocerca"
              />
              <KpiCard
                label="Manuales"
                value={manuales}
                icon={Shield}
                color="var(--primary)"
                sub="requieren motivo"
              />
            </div>

            {/* Tabla */}
            <div
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: 20,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "16px 24px",
                  borderBottom: "1px solid var(--border-default)",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h2
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    margin: 0,
                  }}
                >
                  Marcajes del{" "}
                  {formatFechaConOpciones(new Date(fecha + "T12:00:00"), {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </h2>
                <span
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    fontWeight: 600,
                  }}
                >
                  {marcajes.length} registros
                </span>
              </div>
              {loadingMarcajes ? (
                <div style={{ padding: 48, textAlign: "center" }}>
                  <Loader2
                    size={24}
                    color="var(--primary)"
                    style={{
                      margin: "0 auto",
                      display: "block",
                      animation: "spin 1s linear infinite",
                    }}
                  />
                </div>
              ) : marcajes.length === 0 ? (
                <div style={{ padding: 64, textAlign: "center" }}>
                  <Clock
                    size={32}
                    color="var(--text-muted)"
                    style={{ margin: "0 auto 16px", display: "block" }}
                  />
                  <p
                    style={{
                      color: "var(--text-muted)",
                      fontSize: 13,
                      margin: 0,
                    }}
                  >
                    No hay marcajes para esta fecha.
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <div className="overflow-x-auto">
                    <table
                      style={{
                        width: "100%",
                        minWidth: 860,
                        borderCollapse: "collapse",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background: "var(--bg-elevated)",
                            borderBottom: "1px solid var(--border-default)",
                          }}
                        >
                          {[
                            "Trabajador",
                            "Hora",
                            "Tipo",
                            "Método",
                            "GPS",
                            "Estado",
                            "Hash",
                          ].map((h) => (
                            <th
                              key={h}
                              style={{
                                padding: "16px 16px",
                                fontSize: 10,
                                fontWeight: 900,
                                color: "var(--text-muted)",
                                textTransform: "uppercase" as const,
                                letterSpacing: "0.08em",
                                textAlign: "left" as const,
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {marcajes.map((m, i) => (
                          <motion.tr
                            key={m.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.02 }}
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: "transparent",
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.background =
                                "var(--bg-elevated)")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.background = "transparent")
                            }
                          >
                            <td style={{ padding: "16px 16px" }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 600,
                                  color: "var(--text-primary)",
                                }}
                              >
                                {m.trabajadorNombre}
                              </div>
                              <div
                                style={{
                                  fontSize: 10,
                                  color: "var(--text-muted)",
                                  fontFamily: "monospace",
                                }}
                              >
                                {m.trabajadorId}
                              </div>
                            </td>
                            <td
                              style={{
                                padding: "16px 16px",
                                fontFamily: "monospace",
                                fontSize: 13,
                                fontWeight: 700,
                                color: "var(--text-primary)",
                              }}
                            >
                              {formatHora(m.timestamp)}
                            </td>
                            <td style={{ padding: "16px 16px" }}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 8,
                                  padding: "3.0px 8px",
                                  borderRadius: 6,
                                  background: `color-mix(in srgb, ${tipoColor(m.tipo)} 12%, transparent)`,
                                  border: `1px solid color-mix(in srgb, ${tipoColor(m.tipo)} 30%, transparent)`,
                                  color: tipoColor(m.tipo),
                                  fontSize: 10,
                                  fontWeight: 800,
                                  textTransform: "uppercase" as const,
                                }}
                              >
                                {m.tipo === "entrada" ? (
                                  <LogIn size={10} />
                                ) : m.tipo === "salida" ? (
                                  <LogOut size={10} />
                                ) : (
                                  <Coffee size={10} />
                                )}
                                {TIPO_MARCAJE_LABELS[m.tipo]}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "16px 16px",
                                fontSize: 11,
                                color: "var(--text-secondary)",
                              }}
                            >
                              {METODO_LABELS[m.metodo]}
                            </td>
                            <td style={{ padding: "16px 16px" }}>
                              {m.dentroGeocerca === null ? (
                                <span
                                  style={{
                                    fontSize: 11,
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  —
                                </span>
                              ) : m.dentroGeocerca ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 8,
                                      fontSize: 11,
                                      color: "var(--status-success)",
                                      fontWeight: 600,
                                    }}
                                  >
                                    <CheckCircle2 size={11} /> En obra
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 8,
                                      fontSize: 11,
                                      color: "var(--status-warning)",
                                      fontWeight: 600,
                                    }}
                                  >
                                    <AlertTriangle size={11} />{" "}
                                    {m.distanciaMetros
                                      ? `${Math.round(m.distanciaMetros)}m`
                                      : "Fuera"}
                                  </span>
                                )}
                              </td>
                              <td style={{ padding: "16px 16px" }}>
                                <span
                                  style={{
                                    padding: "3.0px 8px",
                                    borderRadius: 4,
                                    background:
                                      m.estado === "valido"
                                        ? "color-mix(in srgb, var(--status-success) 12%, transparent)"
                                        : "color-mix(in srgb, var(--status-error) 12%, transparent)",
                                    color:
                                      m.estado === "valido"
                                        ? "var(--status-success)"
                                        : "var(--status-error)",
                                  fontSize: 9.5,
                                  fontWeight: 800,
                                  textTransform: "uppercase" as const,
                                }}
                              >
                                {m.estado}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "16px 16px",
                                fontFamily: "monospace",
                                fontSize: 10,
                                color: "var(--text-muted)",
                              }}
                            >
                              {m.hash.slice(0, 8)}…
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* ══ QR MANAGER ══ */}
        {tab === "qr" && (
          <motion.div
            key="qr"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="grid grid-cols-1 @3xl:grid-cols-2"
              style={{
                gap: 24,
              }}
            >
              {/* Config */}
              <div
                style={{ display: "flex", flexDirection: "column", gap: 24 }}
              >
                <div
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 20,
                    padding: 24,
                  }}
                >
                  <h3
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      margin: "0 0 24px",
                    }}
                  >
                    Configurar QR por Proyecto
                  </h3>
                  <div style={{ marginBottom: 16 }}>
                    <label htmlFor="tab-reporte-global-proyecto-2" style={labelStyle}>Proyecto</label>
                    <select id="tab-reporte-global-proyecto-2"
                      value={proyectoQR}
                      onChange={(e) => setProyectoQR(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Selecciona un proyecto...</option>
                      {proyectos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label htmlFor="tab-reporte-global-radio-de-geocerca-metros" style={labelStyle}>Radio de Geocerca (metros)</label>
                    <input id="tab-reporte-global-radio-de-geocerca-metros"
                      type="number"
                      min={50}
                      max={5000}
                      step={50}
                      value={qrGeocerca.radioMetros}
                      onChange={(e) =>
                        setQrGeocerca((g) => ({
                          ...g,
                          radioMetros: Number(e.target.value),
                        }))
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--text-muted)",
                        marginTop: 4.0,
                      }}
                    >
                      250m urbano · 500m faena remota
                    </p>
                  </div>
                  <div
                    className="grid grid-cols-1 @md:grid-cols-2"
                    style={{
                      gap: 16,
                      marginBottom: 24,
                    }}
                  >
                    <div>
                      <label htmlFor="tab-reporte-global-latitud" style={labelStyle}>Latitud</label>
                      <input id="tab-reporte-global-latitud"
                        type="number"
                        step={0.000001}
                        value={qrGeocerca.lat}
                        onChange={(e) =>
                          setQrGeocerca((g) => ({
                            ...g,
                            lat: Number(e.target.value),
                          }))
                        }
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="tab-reporte-global-longitud" style={labelStyle}>Longitud</label>
                      <input id="tab-reporte-global-longitud"
                        type="number"
                        step={0.000001}
                        value={qrGeocerca.lng}
                        onChange={(e) =>
                          setQrGeocerca((g) => ({
                            ...g,
                            lng: Number(e.target.value),
                          }))
                        }
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <button
                    onClick={generarQR}
                    disabled={!proyectoQR || qrLoading}
                    style={{
                      width: "100%",
                      padding: "8px",
                      borderRadius: "999px",
                      background: "var(--primary)",
                      color: "var(--text-inverse)",
                      border: "none",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: !proyectoQR ? "not-allowed" : "pointer",
                      opacity: !proyectoQR ? 0.5 : 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                    }}
                  >
                    {qrLoading ? (
                      <Loader2
                        size={14}
                        style={{ animation: "spin 1s linear infinite" }}
                      />
                    ) : (
                      <Zap size={14} />
                    )}
                    {qrToken ? "Regenerar QR" : "Generar QR"}
                  </button>
                  {qrToken && (
                    <div
                      style={{
                        marginTop: 16,
                        padding: "8px 16px",
                        background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
                        border: "1px solid color-mix(in srgb, var(--status-error) 25%, transparent)",
                        borderRadius: 8,
                        fontSize: 11,
                        color: "var(--status-error)",
                      }}
                    >
                      Regenerar invalida el QR anterior impreso en obra.
                    </div>
                  )}
                </div>
                {/* Guía */}
                <div
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 20,
                    padding: 24,
                  }}
                >
                  <h3
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      margin: "0 0 16px",
                    }}
                  >
                    Guía de instalación
                  </h3>
                  {[
                    "Imprime en papel plastificado A4 (resistente a la intemperie)",
                    "Instala en el acceso principal de la faena, a la altura de la vista",
                    "El trabajador escanea con la cámara — no requiere app instalada",
                    "Cada marcaje registra GPS + timestamp servidor + hash SHA-256",
                    "Sin señal: usa el tab Capataz para marcar la cuadrilla",
                  ].map((paso, i) => (
                    <div
                      key={i}
                      style={{ display: "flex", gap: 8, marginBottom: 8 }}
                    >
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 9.5,
                          fontWeight: 900,
                          color: "var(--primary)",
                          flexShrink: 0,
                          marginTop: 1.0,
                        }}
                      >
                        {i + 1}
                      </div>
                      <p
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          margin: 0,
                          lineHeight: 1.5,
                        }}
                      >
                        {paso}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              {/* QR Display */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 20,
                  padding: 24,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {!proyectoQR ? (
                  <div style={{ textAlign: "center" }}>
                    <QrCode
                      size={48}
                      color="var(--text-muted)"
                      style={{ marginBottom: 16 }}
                    />
                    <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                      Selecciona un proyecto para ver su QR
                    </p>
                  </div>
                ) : qrLoading ? (
                  <Loader2
                    size={32}
                    color="var(--primary)"
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                ) : qrToken ? (
                  <>
                    <div style={{ marginBottom: 16, textAlign: "center" }}>
                      <p
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          marginBottom: 4.0,
                        }}
                      >
                        QR Activo
                      </p>
                      <p
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                        }}
                      >
                        {proyectos.find((p) => p.id === proyectoQR)?.nombre}
                      </p>
                    </div>
                    <div
                      style={{
                        padding: 16,
                        background: "var(--ink)",
                        borderRadius: 16,
                        border: "1px solid var(--border-default)",
                        marginBottom: 16,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={buildQRImageUrl(qrToken)}
                        alt="QR de asistencia"
                        width={240}
                        height={240}
                        style={{
                          display: "block",
                          borderRadius: 8,
                          maxWidth: "100%",
                          height: "auto",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        width: "100%",
                        padding: "8px 16px",
                        background: "var(--bg-elevated)",
                        borderRadius: 10,
                        fontFamily: "monospace",
                        fontSize: 10,
                        color: "var(--text-muted)",
                        wordBreak: "break-all",
                        marginBottom: 16,
                        textAlign: "center",
                      }}
                    >
                      {buildQRUrl(qrToken)}
                    </div>
                    <div style={{ display: "flex", gap: 8, width: "100%" }}>
                      <button
                        onClick={copiarQR}
                        style={{
                          flex: 1,
                          padding: "8px",
                          borderRadius: 8,
                          cursor: "pointer",
                          background: qrCopiado
                            ? "color-mix(in srgb, var(--status-success) 12%, transparent)"
                            : "var(--bg-elevated)",
                          border: `1px solid ${qrCopiado ? "color-mix(in srgb, var(--status-success) 30%, transparent)" : "var(--border-default)"}`,
                          color: qrCopiado
                            ? "var(--status-success)"
                            : "var(--text-secondary)",
                          fontSize: 12,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                        }}
                      >
                        <Copy size={12} />
                        {qrCopiado ? "¡Copiado!" : "Copiar URL"}
                      </button>
                      <a
                        href={buildQRImageUrl(qrToken)}
                        download={`QR_${proyectoQR}.png`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          flex: 1,
                          padding: "8px",
                          borderRadius: 8,
                          background: "var(--primary)",
                          color: "var(--text-inverse)",
                          fontSize: 12,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                          textDecoration: "none",
                        }}
                      >
                        <Download size={12} />
                        Descargar PNG
                      </a>
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        textAlign: "center",
                        fontSize: 11,
                        color: "var(--text-muted)",
                      }}
                    >
                      Geocerca: {qrGeocerca.radioMetros}m ·{" "}
                      {qrGeocerca.lat.toFixed(4)}, {qrGeocerca.lng.toFixed(4)}
                    </div>
                  </>
                ) : (
                  <div style={{ textAlign: "center" }}>
                    <QrCode
                      size={48}
                      color="var(--text-muted)"
                      style={{ marginBottom: 16 }}
                    />
                    <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                      Sin QR activo — configura y genera uno
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ CAPATAZ ══ */}
        {tab === "capataz" && (
          <motion.div
            key="capataz"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div
              className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1fr)_340px]"
              style={{
                gap: 24,
              }}
            >
              {/* Lista */}
              <div>
                <div
                  style={{
                    display: "flex",
                    gap: 16,
                    marginBottom: 24,
                    flexWrap: "wrap",
                    alignItems: "flex-end",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <label htmlFor="tab-reporte-global-proyecto-cuadrilla" style={labelStyle}>Proyecto / Cuadrilla</label>
                    <select id="tab-reporte-global-proyecto-cuadrilla"
                      value={proyectoCapataz}
                      onChange={(e) => setProyectoCapataz(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Selecciona proyecto...</option>
                      {proyectos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  {trabajadoresCapataz.length > 0 && (
                    <>
                      <button
                        onClick={() =>
                          setSeleccionados(
                            new Set(trabajadoresCapataz.map((t) => t.id)),
                          )
                        }
                        style={{
                          padding: "8px 16px",
                          borderRadius: 8,
                          border: "1px solid var(--border-default)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Todos
                      </button>
                      <button
                        onClick={() => setSeleccionados(new Set())}
                        style={{
                          padding: "8px 16px",
                          borderRadius: 8,
                          border: "1px solid var(--border-default)",
                          background: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Ninguno
                      </button>
                    </>
                  )}
                </div>
                {!proyectoCapataz ? (
                  <div
                    style={{
                      padding: 48,
                      textAlign: "center",
                      border: "1px dashed var(--border-default)",
                      borderRadius: 16,
                    }}
                  >
                    <Users
                      size={32}
                      color="var(--text-muted)"
                      style={{ margin: "0 auto 16px", display: "block" }}
                    />
                    <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
                      Selecciona un proyecto
                    </p>
                  </div>
                ) : (
                  <div
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 16,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        padding: "16px 24px",
                        borderBottom: "1px solid var(--border-default)",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                        }}
                      >
                        {trabajadoresCapataz.length} trabajadores ·{" "}
                        {seleccionados.size} seleccionados
                      </span>
                    </div>
                    {trabajadoresCapataz.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => {
                          const n = new Set(seleccionados);
                          if (n.has(t.id)) {
                            n.delete(t.id);
                          } else {
                            n.add(t.id);
                          }
                          setSeleccionados(n);
                        }}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 16,
                          padding: "16px 24px",
                          cursor: "pointer",
                          borderBottom: "1px solid var(--border-subtle)",
                          background: seleccionados.has(t.id)
                            ? "var(--bg-elevated)"
                            : "transparent",
                          transition: "background 0.1s",
                        }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background =
                            "var(--bg-elevated)")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = seleccionados.has(
                            t.id,
                          )
                            ? "var(--bg-elevated)"
                            : "transparent")
                        }
                      >
                        <div
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 6,
                            background: seleccionados.has(t.id)
                              ? "var(--primary)"
                              : "var(--bg-elevated)",
                            border: `1px solid ${seleccionados.has(t.id) ? "var(--primary)" : "var(--border-default)"}`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                            transition: "all 0.15s",
                          }}
                        >
                          {seleccionados.has(t.id) && (
                            <CheckCircle2
                              size={12}
                              color="var(--text-inverse)"
                            />
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: "var(--text-primary)",
                              overflowWrap: "anywhere",
                            }}
                          >
                            {t.nombres} {t.apellidos}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              fontFamily: "monospace",
                            }}
                          >
                            {t.rut} · {t.cargoId || "Trabajador"}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Acción */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 20,
                  padding: 24,
                  height: "fit-content",
                }}
              >
                <h3
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                    margin: "0 0 24px",
                  }}
                >
                  Marcar cuadrilla
                </h3>
                <div style={{ marginBottom: 16 }}>
                  <label style={labelStyle}>Tipo de marcaje</label>
                  {(
                    [
                      "entrada",
                      "salida",
                      "inicio_colacion",
                      "fin_colacion",
                    ] as TipoMarcaje[]
                  ).map((tipo) => (
                    <button
                      key={tipo}
                      onClick={() => setTipoCapataz(tipo)}
                      style={{
                        width: "100%",
                        padding: "8px 16px",
                        borderRadius: 8,
                        textAlign: "left",
                        marginBottom: 8,
                        background:
                          tipoCapataz === tipo
                            ? `color-mix(in srgb, ${tipoColor(tipo)} 12%, transparent)`
                            : "var(--bg-elevated)",
                        border: `1px solid ${tipoCapataz === tipo ? `color-mix(in srgb, ${tipoColor(tipo)} 40%, transparent)` : "var(--border-default)"}`,
                        color:
                          tipoCapataz === tipo
                            ? tipoColor(tipo)
                            : "var(--text-secondary)",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.12s",
                      }}
                    >
                      {TIPO_MARCAJE_LABELS[tipo]}
                    </button>
                  ))}
                </div>
                <div style={{ marginBottom: 24 }}>
                  <label htmlFor="tab-reporte-global-motivo-observacion" style={labelStyle}>Motivo / Observación</label>
                  <textarea id="tab-reporte-global-motivo-observacion"
                    value={motivoCapataz}
                    onChange={(e) => setMotivoCapataz(e.target.value)}
                    placeholder="Ej: Sin señal en terreno, marcaje colectivo..."
                    rows={3}
                    style={{
                      ...inputStyle,
                      resize: "vertical" as const,
                      fontFamily: "inherit",
                    }}
                  />
                </div>
                {resultadoCapataz && (
                  <div
                    style={{
                      padding: "8px 16px",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      background: "color-mix(in srgb, var(--status-success) 10%, transparent)",
                      border: "1px solid color-mix(in srgb, var(--status-success) 25%, transparent)",
                      color: "var(--status-success)",
                      marginBottom: 16,
                    }}
                  >
                    {resultadoCapataz}
                  </div>
                )}
                <button
                  onClick={marcarCuadrilla}
                  disabled={
                    seleccionados.size === 0 ||
                    marcandoCapataz ||
                    !proyectoCapataz
                  }
                  style={{
                    width: "100%",
                    padding: "16px",
                    borderRadius: "999px",
                    background: "var(--primary)",
                    color: "var(--text-inverse)",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor:
                      seleccionados.size === 0 ? "not-allowed" : "pointer",
                    opacity: seleccionados.size === 0 ? 0.5 : 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  {marcandoCapataz ? (
                    <>
                      <Loader2
                        size={14}
                        style={{ animation: "spin 1s linear infinite" }}
                      />{" "}
                      Marcando...
                    </>
                  ) : (
                    <>
                      <Users size={14} /> Marcar {seleccionados.size} trabajador
                      {seleccionados.size !== 1 ? "es" : ""}
                    </>
                  )}
                </button>
                <p
                  style={{
                    textAlign: "center",
                    fontSize: 10,
                    color: "var(--text-muted)",
                    marginTop: 8,
                  }}
                >
                  Queda en audit log con tu usuario y timestamp servidor
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ EXPORT ══ */}
        {tab === "exportar" && (
          <motion.div
            key="exportar"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ maxWidth: 580 }}>
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 20,
                  padding: 32,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      flexShrink: 0,
                      borderRadius: 12,
                      background: "color-mix(in srgb, var(--status-success) 12%, transparent)",
                      border: "1px solid color-mix(in srgb, var(--status-success) 25%, transparent)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <FileText size={18} color="var(--status-success)" />
                  </div>
                  <div>
                    <h2
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      Exportar CSV (formato Res. Ex. N°38)
                    </h2>
                    <p
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        margin: "2.0px 0 0",
                      }}
                    >
                      CSV con todos los campos requeridos por la DT
                    </p>
                  </div>
                </div>
                <div
                  className="grid grid-cols-1 @md:grid-cols-2"
                  style={{
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  <div>
                    <label htmlFor="tab-reporte-global-fecha-2" style={labelStyle}>Fecha</label>
                    <input id="tab-reporte-global-fecha-2"
                      type="date"
                      value={fecha}
                      max={hoyISO()}
                      onChange={(e) => setFecha(e.target.value || hoyISO())}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="tab-reporte-global-proyecto-3" style={labelStyle}>Proyecto</label>
                    <select id="tab-reporte-global-proyecto-3"
                      value={proyectoFiltro}
                      onChange={(e) => setProyectoFiltro(e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">Todos</option>
                      {proyectos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                          {p.rutObra ? ` (RUT obra: ${p.rutObra})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {(() => {
                  const { proyectoIds, rutObra } = resolverProyectosFiltro();
                  if (!rutObra) return null;
                  return (
                    <p
                      style={{
                        fontSize: 11,
                        color: "var(--text-muted)",
                        marginTop: -16,
                        marginBottom: 24,
                      }}
                    >
                      Filtrando por RUT de obra {rutObra} — incluye{" "}
                      {proyectoIds?.length ?? 0} proyecto(s) interno(s) que
                      comparten ese RUT.
                    </p>
                  );
                })()}
                <div
                  style={{
                    background: "var(--bg-elevated)",
                    borderRadius: 12,
                    padding: "16px 24px",
                    marginBottom: 24,
                  }}
                >
                  <p
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: "var(--text-muted)",
                      textTransform: "uppercase" as const,
                      letterSpacing: "0.1em",
                      marginBottom: 8,
                    }}
                  >
                    Campos incluidos
                  </p>
                  {[
                    "Nombre · RUT",
                    "Fecha · Hora exacta",
                    "Tipo (ENTRADA/SALIDA/COLACION)",
                    "Método de marcaje",
                    "GPS Lat/Lng",
                    "Estado geocerca (SÍ/NO)",
                    "Hash SHA-256 (trazabilidad)",
                  ].map((f) => (
                    <div
                      key={f}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <CheckCircle2 size={11} color="var(--status-success)" />
                      <span
                        style={{ fontSize: 12, color: "var(--text-secondary)" }}
                      >
                        {f}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleExport}
                  disabled={exportando}
                  style={{
                    width: "100%",
                    padding: "16px",
                    borderRadius: "999px",
                    background: "var(--status-success)",
                    color: "var(--text-inverse)",
                    border: "none",
                    fontWeight: 700,
                    fontSize: 14,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                  }}
                >
                  {exportando ? (
                    <>
                      <Loader2
                        size={15}
                        style={{ animation: "spin 1s linear infinite" }}
                      />{" "}
                      Generando...
                    </>
                  ) : (
                    <>
                      <Download size={15} /> Descargar CSV —{" "}
                      {formatFechaConOpciones(new Date(fecha + "T12:00:00"))}
                    </>
                  )}
                </button>
                <p
                  style={{
                    textAlign: "center",
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginTop: 16,
                  }}
                >
                  UTF-8 con BOM · Separador ; · Compatible Excel Chile
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <style jsx global>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}

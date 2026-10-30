"use client";
import { formatFechaConOpciones } from "@/lib/formato";

/**
 * MÓDULO SSO — Seguridad, Salud Ocupacional y Prevención de Riesgos
 * Ley N°16.744 · DS N°594 · DS N°76/2006 · SUSESO OD N°585
 *
 * Tabs:
 *  1. Dashboard  — KPIs SUSESO (IF, IG, IIF) + configuración HH
 *  2. Matriz IPER — Identificación de peligros 5×5
 *  3. Accidentes  — Registro y seguimiento
 *  4. Memoria     — Documento SSO exportable
 *
 * ObraPro Chile v2.0 — Julio 2026
 */

import React, { useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldAlert,
  ChevronLeft,
  Activity,
  AlertTriangle,
  FileDown,
  Users,
  HardHat,
  ClipboardList,
  BarChart3,
  Calendar,
  Info,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  calcularTasasSUSESO,
  evaluarIPER,
  generarMatrizIPER,
  resumirAccidentes,
} from "@/lib/engines/sso";
import type {
  AccidenteRegistro,
  IPERItem,
  ResultadoSUSESO,
} from "@/lib/engines/sso";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import IperTab from "@/components/engineering/sso/IperTab";
import AccidentesTab from "@/components/engineering/sso/AccidentesTab";
import ChecklistDiarioTab from "@/components/engineering/sso/ChecklistDiarioTab";

// ── Tipos locales ──────────────────────────────────────────────────────────────

type SSOTab = "dashboard" | "checklist" | "iper" | "accidentes" | "memoria";

/** Estado persistido del módulo SSO por proyecto (Firestore vía useEstadoHerramienta). */
interface SSOEstado {
  accidentes: AccidenteRegistro[];
  iperItems: IPERItem[];
  horasHombre: number;
  trabajadores: number;
  periodoMeses: number;
}

const SSO_ESTADO_INICIAL: SSOEstado = {
  accidentes: [],
  iperItems: [],
  horasHombre: 0,
  trabajadores: 0,
  periodoMeses: 6,
};

// ── Helpers UI ────────────────────────────────────────────────────────────────

function KPICard({
  label,
  value,
  sub,
  color,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color: string;
  icon: React.ElementType;
}) {
  return (
    <div
      style={{
        background: "var(--bg-surface)",
        border: `1px solid var(--border-default)`,
        borderRadius: "10px",
        padding: "16px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Icon size={14} color={color} />
        <span
          style={{
            fontSize: "11px",
            color: "var(--text-secondary)",
            fontWeight: 600,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
          }}
        >
          {label}
        </span>
      </div>
      <div
        style={{
          fontSize: "28px",
          fontWeight: 800,
          color,
          fontFamily: "var(--font-mono, monospace)",
          lineHeight: 1,
        }}
      >
        {value}
      </div>
      {sub && (
        <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
          {sub}
        </div>
      )}
    </div>
  );
}

// ── Componente principal ───────────────────────────────────────────────────────

export default function SSOPage() {
  const params = useParams();
  const proyectoId = (params?.id as string) ?? "demo";

  // ── Tabs ────────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<SSOTab>("dashboard");

  // ── Estado datos + config (persistido por proyecto en Firestore) ─────────────
  // Antes eran useState con DEMO_ACCIDENTES / DEMO_IPER y HH hardcodeadas: datos
  // falsos que no se guardaban. Ahora el estado real vive en useEstadoHerramienta
  // (misma persistencia que las herramientas de ingeniería). Los setters de abajo
  // conservan los nombres originales, así que el resto de la página no cambia.
  const { estado: ssoEstado, setEstado: setSSOEstado } =
    useEstadoHerramienta<SSOEstado>(proyectoId, "sso", SSO_ESTADO_INICIAL);

  const { accidentes, iperItems, horasHombre, trabajadores, periodoMeses } =
    ssoEstado;

  const setAccidentes = useCallback(
    (v: React.SetStateAction<AccidenteRegistro[]>) =>
      setSSOEstado((p) => ({
        ...p,
        accidentes: typeof v === "function" ? v(p.accidentes) : v,
      })),
    [setSSOEstado],
  );
  const setIperItems = useCallback(
    (v: React.SetStateAction<IPERItem[]>) =>
      setSSOEstado((p) => ({
        ...p,
        iperItems: typeof v === "function" ? v(p.iperItems) : v,
      })),
    [setSSOEstado],
  );
  const setHorasHombre = useCallback(
    (v: React.SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        horasHombre: typeof v === "function" ? v(p.horasHombre) : v,
      })),
    [setSSOEstado],
  );
  const setTrabajadores = useCallback(
    (v: React.SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        trabajadores: typeof v === "function" ? v(p.trabajadores) : v,
      })),
    [setSSOEstado],
  );
  const setPeriodoMeses = useCallback(
    (v: React.SetStateAction<number>) =>
      setSSOEstado((p) => ({
        ...p,
        periodoMeses: typeof v === "function" ? v(p.periodoMeses) : v,
      })),
    [setSSOEstado],
  );

  // ── Nuevo accidente ──────────────────────────────────────────────────────────
  const [showFormAcc, setShowFormAcc] = useState(false);
  const [newAcc, setNewAcc] = useState<Omit<AccidenteRegistro, "id">>({
    fecha: new Date().toISOString().split("T")[0],
    tipo: "leve",
    diasPerdidos: 0,
    descripcion: "",
    area: "",
    resuelto: false,
  });

  // ── Nuevo IPER ───────────────────────────────────────────────────────────────
  const [showFormIPER, setShowFormIPER] = useState(false);
  const [newIPER, setNewIPER] = useState<Omit<IPERItem, "id">>({
    tarea: "",
    peligro: "",
    riesgo: "",
    probabilidad: 3,
    consecuencia: 3,
    medidasControl: "",
    responsable: "",
    plazo: new Date().toISOString().split("T")[0],
    estado: "pendiente",
  });

  // ── Cálculos ─────────────────────────────────────────────────────────────────
  const resumen = useMemo(() => resumirAccidentes(accidentes), [accidentes]);

  const tasas = useMemo(
    () =>
      calcularTasasSUSESO({
        accidentes: resumen.total,
        diasPerdidos: resumen.diasPerdidosTotal,
        horasHombre,
        trabajadoresPromedio: trabajadores,
        periodoMeses,
      }),
    [resumen, horasHombre, trabajadores, periodoMeses],
  );

  const matrizIPER = useMemo(() => generarMatrizIPER(), []);

  const iperConNivel = useMemo(
    () =>
      iperItems.map((item) => ({
        ...item,
        resultado: evaluarIPER({
          probabilidad: item.probabilidad,
          consecuencia: item.consecuencia,
        }),
      })),
    [iperItems],
  );

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const agregarAccidente = useCallback(() => {
    if (!newAcc.descripcion.trim()) return;
    setAccidentes((prev) => [...prev, { ...newAcc, id: `acc-${Date.now()}` }]);
    setNewAcc({
      fecha: new Date().toISOString().split("T")[0],
      tipo: "leve",
      diasPerdidos: 0,
      descripcion: "",
      area: "",
      resuelto: false,
    });
    setShowFormAcc(false);
  }, [newAcc, setAccidentes]);

  const resolverAccidente = useCallback(
    (id: string) => {
      setAccidentes((prev) =>
        prev.map((a) => (a.id === id ? { ...a, resuelto: true } : a)),
      );
    },
    [setAccidentes],
  );

  const eliminarAccidente = useCallback(
    (id: string) => {
      setAccidentes((prev) => prev.filter((a) => a.id !== id));
    },
    [setAccidentes],
  );

  const agregarIPER = useCallback(() => {
    if (!newIPER.tarea.trim()) return;
    setIperItems((prev) => [...prev, { ...newIPER, id: `iper-${Date.now()}` }]);
    setNewIPER({
      tarea: "",
      peligro: "",
      riesgo: "",
      probabilidad: 3,
      consecuencia: 3,
      medidasControl: "",
      responsable: "",
      plazo: new Date().toISOString().split("T")[0],
      estado: "pendiente",
    });
    setShowFormIPER(false);
  }, [newIPER, setIperItems]);

  const cambiarEstadoIPER = useCallback(
    (id: string, estado: IPERItem["estado"]) => {
      setIperItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, estado } : i)),
      );
    },
    [setIperItems],
  );

  const eliminarIPER = useCallback(
    (id: string) => {
      setIperItems((prev) => prev.filter((i) => i.id !== id));
    },
    [setIperItems],
  );

  // ── Colores IF ──────────────────────────────────────────────────────────────
  const colorIF: Record<ResultadoSUSESO["clasificacionIF"], string> = {
    bajo: "#22C55E",
    medio: "#EAB308",
    alto: "#F97316",
    critico: "#DC2626",
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      style={{
        minHeight: "100%",
        background: "var(--bg-base)",
        color: "var(--text-primary)",
        fontFamily: "var(--font-sans, Inter, sans-serif)",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          padding: "14px 24px",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            color: "var(--text-secondary)",
            textDecoration: "none",
            fontSize: "13px",
          }}
        >
          <ChevronLeft size={15} />
          Proyecto
        </Link>
        <div
          style={{ width: 1, height: 20, background: "var(--border-default)" }}
        />
        <ShieldAlert size={18} color="#EF4444" />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: "15px", fontWeight: 700 }}>
            SSO — Prevención de Riesgos
          </div>
          <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            Ley 16.744 · DS 594 · DS 76 · SUSESO OD 585
          </div>
        </div>

        {/* Alerta fatal */}
        {resumen.fatal && (
          <div
            style={{
              marginLeft: "auto",
              background: "#DC262622",
              border: "1px solid #DC2626",
              borderRadius: 8,
              padding: "6px 14px",
              fontSize: "12px",
              fontWeight: 700,
              color: "#DC2626",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <AlertTriangle size={13} />
            ACCIDENTE FATAL REGISTRADO — Notificar SEREMI Salud
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          padding: "0 24px",
          display: "flex",
          gap: 0,
          overflowX: "auto",
        }}
      >
        {(
          [
            { id: "dashboard", label: "📊 Dashboard", icon: BarChart3 },
            { id: "checklist", label: "✅ Checklist diario", icon: ClipboardList },
            { id: "iper", label: "⚠️ Matriz IPER", icon: ClipboardList },
            { id: "accidentes", label: "🚑 Accidentes", icon: AlertTriangle },
            { id: "memoria", label: "📄 Memoria SSO", icon: FileDown },
          ] as { id: SSOTab; label: string; icon: React.ElementType }[]
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: "12px 18px",
              fontSize: "12px",
              fontWeight: 600,
              color:
                activeTab === tab.id
                  ? "var(--primary)"
                  : "var(--text-secondary)",
              background: "transparent",
              border: "none",
              borderBottom:
                activeTab === tab.id
                  ? "2px solid var(--primary)"
                  : "2px solid transparent",
              cursor: "pointer",
              transition: "all 0.15s",
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginBottom: -1,
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: "24px", maxWidth: 1400, margin: "0 auto" }}>
        <AnimatePresence mode="wait">
          {activeTab === "checklist" && (
            <motion.div
              key="checklist"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <ChecklistDiarioTab proyectoId={proyectoId} />
            </motion.div>
          )}

          {/* ── TAB: DASHBOARD ───────────────────────────────────────────── */}
          {activeTab === "dashboard" && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {/* Config HH */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: "16px 20px",
                  marginBottom: 20,
                  display: "flex",
                  gap: 24,
                  alignItems: "flex-end",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "var(--text-secondary)",
                    marginBottom: 0,
                    alignSelf: "center",
                  }}
                >
                  PARÁMETROS PERÍODO
                </div>
                {[
                  {
                    label: "Horas-Hombre trabajadas",
                    value: horasHombre,
                    setter: setHorasHombre,
                    step: 1000,
                    min: 1,
                  },
                  {
                    label: "Trabajadores promedio",
                    value: trabajadores,
                    setter: setTrabajadores,
                    step: 1,
                    min: 1,
                  },
                  {
                    label: "Período (meses)",
                    value: periodoMeses,
                    setter: setPeriodoMeses,
                    step: 1,
                    min: 1,
                  },
                ].map((field) => (
                  <div
                    key={field.label}
                    style={{ display: "flex", flexDirection: "column", gap: 4 }}
                  >
                    <label
                      style={{
                        fontSize: "10px",
                        color: "var(--text-muted)",
                        fontWeight: 600,
                      }}
                    >
                      {field.label}
                    </label>
                    <input
                      type="number"
                      value={field.value}
                      min={field.min}
                      step={field.step}
                      onChange={(e) =>
                        field.setter(
                          Math.max(field.min, Number(e.target.value)),
                        )
                      }
                      style={{
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: "13px",
                        fontFamily: "var(--font-mono, monospace)",
                        color: "var(--text-primary)",
                        width: 140,
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* KPIs principales */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 14,
                  marginBottom: 20,
                }}
              >
                <KPICard
                  label="Tasa Frecuencia (IF)"
                  value={tasas.IF.toFixed(1)}
                  sub="accidentes / MM HH trabajadas"
                  color={colorIF[tasas.clasificacionIF]}
                  icon={Activity}
                />
                <KPICard
                  label="Tasa Gravedad (IG)"
                  value={tasas.IG.toFixed(1)}
                  sub="días perdidos / MM HH trabajadas"
                  color="#6366F1"
                  icon={Calendar}
                />
                <KPICard
                  label="Índice IIF"
                  value={tasas.IIF.toFixed(2)}
                  sub="IF × IG / 1.000"
                  color="#8B5CF6"
                  icon={BarChart3}
                />
                {tasas.TI !== undefined && (
                  <KPICard
                    label="Tasa Incidencia (TI)"
                    value={tasas.TI.toFixed(1)}
                    sub="accidentes / 100 trabajadores"
                    color="#0EA5E9"
                    icon={Users}
                  />
                )}
                <KPICard
                  label="Total Accidentes"
                  value={resumen.total}
                  sub={`${resumen.porGravedad.fatal} fatal · ${resumen.porGravedad.grave} grave · ${resumen.porGravedad.leve} leve`}
                  color={
                    resumen.fatal
                      ? "#DC2626"
                      : resumen.porGravedad.grave > 0
                        ? "#F97316"
                        : "#22C55E"
                  }
                  icon={HardHat}
                />
                <KPICard
                  label="Días Perdidos"
                  value={resumen.diasPerdidosTotal}
                  sub={`${tasas.resumen.diasPerdidosPorAccidente.toFixed(1)} días / accidente`}
                  color="#F59E0B"
                  icon={Calendar}
                />
              </div>

              {/* Observaciones normativas */}
              {tasas.observaciones.length > 0 && (
                <div
                  style={{
                    background: "#EF444411",
                    border: "1px solid #EF444444",
                    borderRadius: 10,
                    padding: "14px 18px",
                    marginBottom: 20,
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#EF4444",
                      marginBottom: 8,
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <AlertTriangle size={13} />
                    ALERTAS LEY 16.744 / SUSESO
                  </div>
                  {tasas.observaciones.map((obs, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: "12px",
                        color: "var(--text-primary)",
                        paddingBottom: 4,
                        paddingLeft: 20,
                      }}
                    >
                      • {obs}
                    </div>
                  ))}
                </div>
              )}

              {/* Resumen IPER */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: "16px 20px",
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "var(--text-secondary)",
                    marginBottom: 14,
                  }}
                >
                  RESUMEN MATRIZ IPER
                </div>
                <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
                  {[
                    {
                      label: "Intolerables",
                      count: iperConNivel.filter(
                        (i) => i.resultado.clasificacion === "intolerable",
                      ).length,
                      color: "#DC2626",
                    },
                    {
                      label: "Importantes",
                      count: iperConNivel.filter(
                        (i) => i.resultado.clasificacion === "importante",
                      ).length,
                      color: "#F97316",
                    },
                    {
                      label: "Moderados",
                      count: iperConNivel.filter(
                        (i) => i.resultado.clasificacion === "moderado",
                      ).length,
                      color: "#EAB308",
                    },
                    {
                      label: "Tolerables",
                      count: iperConNivel.filter((i) =>
                        ["tolerable", "trivial"].includes(
                          i.resultado.clasificacion,
                        ),
                      ).length,
                      color: "#22C55E",
                    },
                    {
                      label: "Cerrados",
                      count: iperItems.filter((i) => i.estado === "cerrado")
                        .length,
                      color: "var(--text-muted)",
                    },
                  ].map((item) => (
                    <div key={item.label} style={{ textAlign: "center" }}>
                      <div
                        style={{
                          fontSize: "24px",
                          fontWeight: 800,
                          color: item.color,
                          fontFamily: "var(--font-mono, monospace)",
                        }}
                      >
                        {item.count}
                      </div>
                      <div
                        style={{
                          fontSize: "10px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {item.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* ── TAB: MATRIZ IPER ─────────────────────────────────────────── */}
          {activeTab === "iper" && (
            <IperTab
              matrizIPER={matrizIPER}
              iperConNivel={iperConNivel}
              iperItems={iperItems}
              showFormIPER={showFormIPER}
              setShowFormIPER={setShowFormIPER}
              newIPER={newIPER}
              setNewIPER={setNewIPER}
              agregarIPER={agregarIPER}
              cambiarEstadoIPER={cambiarEstadoIPER}
              eliminarIPER={eliminarIPER}
            />
          )}

          {/* ── TAB: ACCIDENTES ──────────────────────────────────────────── */}
          {activeTab === "accidentes" && (
            <AccidentesTab
              accidentes={accidentes}
              resumen={resumen}
              showFormAcc={showFormAcc}
              setShowFormAcc={setShowFormAcc}
              newAcc={newAcc}
              setNewAcc={setNewAcc}
              agregarAccidente={agregarAccidente}
              resolverAccidente={resolverAccidente}
              eliminarAccidente={eliminarAccidente}
            />
          )}

          {/* ── TAB: MEMORIA SSO ─────────────────────────────────────────── */}
          {activeTab === "memoria" && (
            <motion.div
              key="memoria"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: 28,
                  maxWidth: 800,
                }}
              >
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: 700,
                    marginBottom: 20,
                    display: "flex",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <FileDown size={16} color="var(--primary)" />
                  Memoria de Prevención de Riesgos
                  <span
                    style={{
                      fontSize: "10px",
                      color: "var(--text-muted)",
                      fontWeight: 400,
                    }}
                  >
                    DS N°76/2006 Art. 5 · Ley 16.744
                  </span>
                </div>

                {/* Preview memoria */}
                <div
                  style={{
                    fontFamily: "var(--font-sans, Inter, sans-serif)",
                    fontSize: "12px",
                    lineHeight: 1.7,
                    color: "var(--text-primary)",
                    borderTop: "1px solid var(--border-default)",
                    paddingTop: 20,
                  }}
                >
                  <div style={{ textAlign: "center", marginBottom: 20 }}>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: "14px",
                        marginBottom: 4,
                      }}
                    >
                      MEMORIA DE PREVENCIÓN DE RIESGOS
                    </div>
                    <div
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "11px",
                      }}
                    >
                      Proyecto: {proyectoId} · Fecha:{" "}
                      {formatFechaConOpciones(new Date())}
                    </div>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <strong>1. Marco normativo aplicable</strong>
                    <p style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                      La presente memoria se elabora en cumplimiento de la Ley
                      N°16.744 sobre Accidentes del Trabajo y Enfermedades
                      Profesionales, el DS N°594/1999 sobre condiciones
                      sanitarias y ambientales básicas en los lugares de
                      trabajo, y el DS N°76/2006 sobre gestión de la seguridad y
                      salud en obras de construcción.
                    </p>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <strong>2. Estadísticas SUSESO — Período</strong>
                    <div
                      style={{
                        background: "var(--bg-elevated)",
                        borderRadius: 8,
                        padding: "12px 16px",
                        marginTop: 8,
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(min(110px, 100%), 1fr))",
                        gap: 12,
                      }}
                    >
                      {[
                        {
                          label: "IF (Tasa Frecuencia)",
                          value: tasas.IF.toFixed(1),
                        },
                        {
                          label: "IG (Tasa Gravedad)",
                          value: tasas.IG.toFixed(1),
                        },
                        {
                          label: "IIF (Índice Integrado)",
                          value: tasas.IIF.toFixed(2),
                        },
                        { label: "N° Accidentes", value: resumen.total },
                        {
                          label: "Días perdidos",
                          value: resumen.diasPerdidosTotal,
                        },
                        {
                          label: "Horas-hombre",
                          value: horasHombre.toLocaleString("es-CL"),
                        },
                      ].map((item) => (
                        <div key={item.label}>
                          <div
                            style={{
                              fontSize: "9.5px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                            }}
                          >
                            {item.label}
                          </div>
                          <div
                            style={{
                              fontSize: "15px",
                              fontWeight: 800,
                              fontFamily: "var(--font-mono, monospace)",
                            }}
                          >
                            {item.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <strong>3. Identificación de Peligros — Matriz IPER</strong>
                    <p style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                      Se identificaron {iperItems.length} peligros, de los
                      cuales{" "}
                      {
                        iperConNivel.filter(
                          (i) => i.resultado.clasificacion === "intolerable",
                        ).length
                      }{" "}
                      presentan riesgo intolerable y{" "}
                      {
                        iperConNivel.filter(
                          (i) => i.resultado.clasificacion === "importante",
                        ).length
                      }{" "}
                      presentan riesgo importante, requiriendo acción
                      prioritaria.
                    </p>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <strong>4. Accidentes del período</strong>
                    <p style={{ color: "var(--text-secondary)", marginTop: 4 }}>
                      Se registraron {resumen.total} accidentes:{" "}
                      {resumen.porGravedad.leve} leve(s),{" "}
                      {resumen.porGravedad.grave} grave(s),{" "}
                      {resumen.porGravedad.fatal} fatal(es). Total días
                      perdidos: {resumen.diasPerdidosTotal}.
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 20,
                    paddingTop: 16,
                    borderTop: "1px solid var(--border-subtle)",
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--text-muted)",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Info size={12} />
                    La exportación PDF completa estará disponible en Sprint 3C.
                    Incluirá firmas digitales y timbres SEREMI.
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

"use client";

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

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldAlert,
  ChevronLeft,
  Activity,
  AlertTriangle,
  Plus,
  Trash2,
  CheckCircle2,
  FileDown,
  Users,
  HardHat,
  ClipboardList,
  BarChart3,
  XCircle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Info,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  calcularTasasSUSESO,
  evaluarIPER,
  generarMatrizIPER,
  resumirAccidentes,
  labelGravedad,
  labelProbabilidad,
  labelConsecuencia,
  labelClasificacion,
} from "@/lib/engines/sso";
import type {
  AccidenteRegistro,
  IPERItem,
  GravedadAccidente,
  ProbabilidadIPER,
  ConsecuenciaIPER,
  ResultadoSUSESO,
} from "@/lib/engines/sso";

// ── Tipos locales ──────────────────────────────────────────────────────────────

type SSOTab = "dashboard" | "iper" | "accidentes" | "memoria";

// ── Datos demo ─────────────────────────────────────────────────────────────────

const DEMO_ACCIDENTES: AccidenteRegistro[] = [
  {
    id: "a1",
    fecha: "2026-06-15",
    tipo: "leve",
    diasPerdidos: 2,
    descripcion:
      "Corte superficial en mano derecha al manipular fierro corrugado sin guantes.",
    area: "Moldajes",
    resuelto: true,
  },
  {
    id: "a2",
    fecha: "2026-05-28",
    tipo: "grave",
    diasPerdidos: 14,
    descripcion: "Caída desde andamio a 2.1m de altura. Fractura de muñeca.",
    area: "Estructura",
    resuelto: false,
  },
  {
    id: "a3",
    fecha: "2026-04-10",
    tipo: "leve",
    diasPerdidos: 1,
    descripcion:
      "Proyección de partículas durante corte. Irritación ocular leve.",
    area: "Terminaciones",
    resuelto: true,
  },
];

const DEMO_IPER: IPERItem[] = [
  {
    id: "i1",
    tarea: "Trabajos en altura > 1.8m",
    peligro: "Caída de personas",
    riesgo: "Fractura, TEC, muerte",
    probabilidad: 3,
    consecuencia: 5,
    medidasControl:
      "Arnés certificado, línea de vida, red de seguridad. DS N°594 Art. 37.",
    responsable: "Jefe de Obra",
    plazo: "2026-07-15",
    estado: "en_proceso",
  },
  {
    id: "i2",
    tarea: "Excavaciones > 1.5m",
    peligro: "Derrumbe de taludes",
    riesgo: "Aplastamiento, muerte",
    probabilidad: 2,
    consecuencia: 5,
    medidasControl: "Entibado o talud 1:1, señalización perimetral. DS N°594.",
    responsable: "Jefe de Obra",
    plazo: "2026-07-20",
    estado: "pendiente",
  },
  {
    id: "i3",
    tarea: "Izaje con grúa torre",
    peligro: "Caída de carga suspendida",
    riesgo: "Golpe, aplastamiento, muerte",
    probabilidad: 2,
    consecuencia: 4,
    medidasControl:
      "Rigger certificado, señalización zona de izaje, radio de exclusión.",
    responsable: "Operador Grúa",
    plazo: "2026-07-10",
    estado: "cerrado",
  },
  {
    id: "i4",
    tarea: "Uso de amoladoras y esmeriles",
    peligro: "Proyección de fragmentos",
    riesgo: "Heridas oculares, cortes graves",
    probabilidad: 3,
    consecuencia: 3,
    medidasControl:
      "EPP obligatorio: careta facial + guantes. Disco certificado.",
    responsable: "Supervisor área",
    plazo: "2026-07-30",
    estado: "en_proceso",
  },
];

// ── Helpers UI ────────────────────────────────────────────────────────────────

function ClasifBadge({
  clasificacion,
  color,
}: {
  clasificacion: string;
  color: string;
}) {
  return (
    <span
      style={{
        background: color + "22",
        color,
        border: `1px solid ${color}55`,
        fontSize: "10px",
        fontWeight: 700,
        padding: "2px 8px",
        borderRadius: "4px",
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        fontFamily: "var(--font-mono, monospace)",
      }}
    >
      {clasificacion}
    </span>
  );
}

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

  // ── Estado datos ─────────────────────────────────────────────────────────────
  const [accidentes, setAccidentes] =
    useState<AccidenteRegistro[]>(DEMO_ACCIDENTES);
  const [iperItems, setIperItems] = useState<IPERItem[]>(DEMO_IPER);

  // ── Config SUSESO ────────────────────────────────────────────────────────────
  const [horasHombre, setHorasHombre] = useState(125000);
  const [trabajadores, setTrabajadores] = useState(45);
  const [periodoMeses, setPeriodoMeses] = useState(6);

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
  }, [newAcc]);

  const resolverAccidente = useCallback((id: string) => {
    setAccidentes((prev) =>
      prev.map((a) => (a.id === id ? { ...a, resuelto: true } : a)),
    );
  }, []);

  const eliminarAccidente = useCallback((id: string) => {
    setAccidentes((prev) => prev.filter((a) => a.id !== id));
  }, []);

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
  }, [newIPER]);

  const cambiarEstadoIPER = useCallback(
    (id: string, estado: IPERItem["estado"]) => {
      setIperItems((prev) =>
        prev.map((i) => (i.id === id ? { ...i, estado } : i)),
      );
    },
    [],
  );

  const eliminarIPER = useCallback((id: string) => {
    setIperItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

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
        minHeight: "100vh",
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
        <div>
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
        }}
      >
        {(
          [
            { id: "dashboard", label: "📊 Dashboard", icon: BarChart3 },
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
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: "24px", maxWidth: 1400, margin: "0 auto" }}>
        <AnimatePresence mode="wait">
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
            <motion.div
              key="iper"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              {/* Matriz visual 5×5 */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: 20,
                  marginBottom: 20,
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
                  MATRIZ DE RIESGO 5×5 — PROBABILIDAD × CONSECUENCIA
                </div>
                <div
                  style={{ display: "flex", gap: 12, alignItems: "flex-start" }}
                >
                  {/* Eje Y label */}
                  <div
                    style={{
                      fontSize: "10px",
                      color: "var(--text-muted)",
                      writingMode: "vertical-lr",
                      transform: "rotate(180deg)",
                      textAlign: "center",
                      letterSpacing: "0.1em",
                      fontWeight: 600,
                      textTransform: "uppercase",
                    }}
                  >
                    Probabilidad →
                  </div>
                  <div>
                    {/* Header consecuencias */}
                    <div
                      style={{
                        display: "flex",
                        gap: 3,
                        marginBottom: 3,
                        paddingLeft: 70,
                      }}
                    >
                      {[1, 2, 3, 4, 5].map((c) => (
                        <div
                          key={c}
                          style={{
                            width: 72,
                            textAlign: "center",
                            fontSize: "9px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                          }}
                        >
                          {
                            labelConsecuencia(c as ConsecuenciaIPER).split(
                              " ",
                            )[0]
                          }
                        </div>
                      ))}
                    </div>
                    {[1, 2, 3, 4, 5].map((p) => (
                      <div
                        key={p}
                        style={{
                          display: "flex",
                          gap: 3,
                          marginBottom: 3,
                          alignItems: "center",
                        }}
                      >
                        <div
                          style={{
                            width: 70,
                            fontSize: "9px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            textAlign: "right",
                            paddingRight: 8,
                          }}
                        >
                          {labelProbabilidad(p as ProbabilidadIPER)}
                        </div>
                        {[1, 2, 3, 4, 5].map((c) => {
                          const cell = matrizIPER.find(
                            (m) => m.probabilidad === p && m.consecuencia === c,
                          );
                          if (!cell) return null;
                          const nivel = cell.resultado.nivelRiesgo;
                          const color = cell.resultado.color;
                          // Count how many items land here
                          const count = iperConNivel.filter(
                            (i) => i.probabilidad === p && i.consecuencia === c,
                          ).length;
                          return (
                            <div
                              key={c}
                              style={{
                                width: 72,
                                height: 40,
                                background: color + "33",
                                border: `1px solid ${color}88`,
                                borderRadius: 4,
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                justifyContent: "center",
                                position: "relative",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "14px",
                                  fontWeight: 800,
                                  color,
                                  fontFamily: "var(--font-mono, monospace)",
                                }}
                              >
                                {nivel}
                              </span>
                              {count > 0 && (
                                <span
                                  style={{
                                    position: "absolute",
                                    top: 2,
                                    right: 2,
                                    background: color,
                                    color: "#fff",
                                    borderRadius: "50%",
                                    width: 16,
                                    height: 16,
                                    fontSize: "9px",
                                    fontWeight: 800,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                  }}
                                >
                                  {count}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                    <div
                      style={{
                        fontSize: "9px",
                        color: "var(--text-muted)",
                        marginTop: 6,
                        paddingLeft: 70,
                      }}
                    >
                      ← Consecuencia →
                    </div>
                  </div>

                  {/* Leyenda */}
                  <div
                    style={{
                      marginLeft: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {[
                      { max: 4, label: "Trivial", color: "#22C55E" },
                      { max: 8, label: "Tolerable", color: "#86EFAC" },
                      { max: 12, label: "Moderado", color: "#FCD34D" },
                      { max: 16, label: "Importante", color: "#F97316" },
                      { max: 25, label: "Intolerable", color: "#DC2626" },
                    ].map((r) => (
                      <div
                        key={r.label}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: "10px",
                        }}
                      >
                        <div
                          style={{
                            width: 14,
                            height: 14,
                            background: r.color + "55",
                            border: `1px solid ${r.color}`,
                            borderRadius: 3,
                          }}
                        />
                        <span
                          style={{
                            color: "var(--text-secondary)",
                            fontWeight: 600,
                          }}
                        >
                          {r.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Lista IPER */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 700 }}>
                  Ítems IPER ({iperItems.length})
                </div>
                <button
                  onClick={() => setShowFormIPER((v) => !v)}
                  style={{
                    background: "var(--primary)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Plus size={13} />
                  Agregar peligro
                </button>
              </div>

              {/* Formulario nuevo IPER */}
              <AnimatePresence>
                {showFormIPER && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--primary)",
                      borderRadius: 10,
                      padding: 18,
                      marginBottom: 14,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        marginBottom: 14,
                        color: "var(--primary)",
                      }}
                    >
                      NUEVO ÍTEM IPER
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 12,
                        marginBottom: 12,
                      }}
                    >
                      {[
                        { label: "Tarea/Actividad", key: "tarea" as const },
                        {
                          label: "Peligro identificado",
                          key: "peligro" as const,
                        },
                        {
                          label: "Riesgo (consecuencia)",
                          key: "riesgo" as const,
                        },
                        { label: "Responsable", key: "responsable" as const },
                      ].map((f) => (
                        <div key={f.key}>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4,
                            }}
                          >
                            {f.label}
                          </label>
                          <input
                            value={newIPER[f.key] as string}
                            onChange={(e) =>
                              setNewIPER((prev) => ({
                                ...prev,
                                [f.key]: e.target.value,
                              }))
                            }
                            style={{
                              width: "100%",
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              borderRadius: 6,
                              padding: "7px 10px",
                              fontSize: "12px",
                              color: "var(--text-primary)",
                              boxSizing: "border-box",
                            }}
                          />
                        </div>
                      ))}
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 12,
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Medidas de control
                        </label>
                        <textarea
                          value={newIPER.medidasControl}
                          onChange={(e) =>
                            setNewIPER((prev) => ({
                              ...prev,
                              medidasControl: e.target.value,
                            }))
                          }
                          rows={2}
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                            resize: "vertical",
                          }}
                        />
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                        }}
                      >
                        <div>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4,
                            }}
                          >
                            Probabilidad (1–5)
                          </label>
                          <div style={{ display: "flex", gap: 4 }}>
                            {[1, 2, 3, 4, 5].map((v) => (
                              <button
                                key={v}
                                onClick={() =>
                                  setNewIPER((prev) => ({
                                    ...prev,
                                    probabilidad: v as ProbabilidadIPER,
                                  }))
                                }
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  border:
                                    newIPER.probabilidad === v
                                      ? "2px solid var(--primary)"
                                      : "1px solid var(--border-default)",
                                  background:
                                    newIPER.probabilidad === v
                                      ? "var(--primary)"
                                      : "var(--bg-elevated)",
                                  color:
                                    newIPER.probabilidad === v
                                      ? "#fff"
                                      : "var(--text-primary)",
                                  fontSize: "13px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                              fontWeight: 600,
                              display: "block",
                              marginBottom: 4,
                            }}
                          >
                            Consecuencia (1–5)
                          </label>
                          <div style={{ display: "flex", gap: 4 }}>
                            {[1, 2, 3, 4, 5].map((v) => (
                              <button
                                key={v}
                                onClick={() =>
                                  setNewIPER((prev) => ({
                                    ...prev,
                                    consecuencia: v as ConsecuenciaIPER,
                                  }))
                                }
                                style={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: 6,
                                  border:
                                    newIPER.consecuencia === v
                                      ? "2px solid var(--primary)"
                                      : "1px solid var(--border-default)",
                                  background:
                                    newIPER.consecuencia === v
                                      ? "var(--primary)"
                                      : "var(--bg-elevated)",
                                  color:
                                    newIPER.consecuencia === v
                                      ? "#fff"
                                      : "var(--text-primary)",
                                  fontSize: "13px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                        {/* Preview nivel */}
                        {(() => {
                          const prev = evaluarIPER({
                            probabilidad: newIPER.probabilidad,
                            consecuencia: newIPER.consecuencia,
                          });
                          return (
                            <div
                              style={{
                                fontSize: "11px",
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                              }}
                            >
                              <span style={{ color: "var(--text-muted)" }}>
                                Nivel:
                              </span>
                              <strong
                                style={{
                                  color: prev.color,
                                  fontFamily: "var(--font-mono, monospace)",
                                }}
                              >
                                {prev.nivelRiesgo}
                              </strong>
                              <ClasifBadge
                                clasificacion={labelClasificacion(
                                  prev.clasificacion,
                                )}
                                color={prev.color}
                              />
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        onClick={() => setShowFormIPER(false)}
                        style={{
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          borderRadius: 7,
                          padding: "7px 14px",
                          fontSize: "12px",
                          cursor: "pointer",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={agregarIPER}
                        style={{
                          background: "var(--primary)",
                          color: "#fff",
                          border: "none",
                          borderRadius: 7,
                          padding: "7px 18px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Agregar ítem
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Tabla IPER */}
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {[
                        "Tarea / Peligro",
                        "Riesgo",
                        "P",
                        "C",
                        "NR",
                        "Clasificación",
                        "Control",
                        "Estado",
                        "",
                      ].map((h) => (
                        <th
                          key={h}
                          style={{
                            padding: "10px 12px",
                            textAlign: "left",
                            fontSize: "10px",
                            fontWeight: 700,
                            color: "var(--text-muted)",
                            textTransform: "uppercase",
                            letterSpacing: "0.05em",
                            borderBottom: "1px solid var(--border-default)",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {iperConNivel.map((item, idx) => (
                      <tr
                        key={item.id}
                        style={{
                          borderBottom:
                            idx < iperConNivel.length - 1
                              ? "1px solid var(--border-subtle)"
                              : "none",
                          opacity: item.estado === "cerrado" ? 0.55 : 1,
                        }}
                      >
                        <td style={{ padding: "10px 12px" }}>
                          <div style={{ fontSize: "12px", fontWeight: 600 }}>
                            {item.tarea}
                          </div>
                          <div
                            style={{
                              fontSize: "10px",
                              color: "var(--text-muted)",
                            }}
                          >
                            {item.peligro}
                          </div>
                        </td>
                        <td
                          style={{
                            padding: "10px 12px",
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                            maxWidth: 140,
                          }}
                        >
                          {item.riesgo}
                        </td>
                        <td
                          style={{ padding: "10px 12px", textAlign: "center" }}
                        >
                          <span
                            style={{
                              fontFamily: "var(--font-mono, monospace)",
                              fontWeight: 700,
                              fontSize: "13px",
                            }}
                          >
                            {item.probabilidad}
                          </span>
                        </td>
                        <td
                          style={{ padding: "10px 12px", textAlign: "center" }}
                        >
                          <span
                            style={{
                              fontFamily: "var(--font-mono, monospace)",
                              fontWeight: 700,
                              fontSize: "13px",
                            }}
                          >
                            {item.consecuencia}
                          </span>
                        </td>
                        <td
                          style={{ padding: "10px 12px", textAlign: "center" }}
                        >
                          <span
                            style={{
                              fontFamily: "var(--font-mono, monospace)",
                              fontWeight: 800,
                              fontSize: "16px",
                              color: item.resultado.color,
                            }}
                          >
                            {item.resultado.nivelRiesgo}
                          </span>
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <ClasifBadge
                            clasificacion={labelClasificacion(
                              item.resultado.clasificacion,
                            )}
                            color={item.resultado.color}
                          />
                        </td>
                        <td
                          style={{
                            padding: "10px 12px",
                            fontSize: "10px",
                            color: "var(--text-secondary)",
                            maxWidth: 180,
                          }}
                        >
                          {item.medidasControl}
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <select
                            value={item.estado}
                            onChange={(e) =>
                              cambiarEstadoIPER(
                                item.id,
                                e.target.value as IPERItem["estado"],
                              )
                            }
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-default)",
                              borderRadius: 5,
                              padding: "4px 8px",
                              fontSize: "11px",
                              color: "var(--text-primary)",
                              cursor: "pointer",
                            }}
                          >
                            <option value="pendiente">Pendiente</option>
                            <option value="en_proceso">En proceso</option>
                            <option value="cerrado">Cerrado</option>
                          </select>
                        </td>
                        <td style={{ padding: "10px 12px" }}>
                          <button
                            onClick={() => eliminarIPER(item.id)}
                            style={{
                              background: "transparent",
                              border: "none",
                              cursor: "pointer",
                              color: "var(--text-muted)",
                              padding: 4,
                              display: "flex",
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {iperItems.length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          style={{
                            padding: "32px",
                            textAlign: "center",
                            color: "var(--text-muted)",
                            fontSize: "13px",
                          }}
                        >
                          Sin ítems IPER registrados. Agrega el primer peligro
                          identificado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </motion.div>
          )}

          {/* ── TAB: ACCIDENTES ──────────────────────────────────────────── */}
          {activeTab === "accidentes" && (
            <motion.div
              key="accidentes"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 700 }}>
                  Registro de Accidentes ({accidentes.length})
                  {resumen.fatal && (
                    <span
                      style={{
                        color: "#DC2626",
                        fontSize: "11px",
                        marginLeft: 12,
                      }}
                    >
                      ⚠ Accidente fatal — notificar SEREMI e ISL inmediatamente
                      (Ley 16.744 Art. 76)
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setShowFormAcc((v) => !v)}
                  style={{
                    background: "#DC2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Plus size={13} />
                  Registrar accidente
                </button>
              </div>

              {/* Formulario nuevo accidente */}
              <AnimatePresence>
                {showFormAcc && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid #DC2626",
                      borderRadius: 10,
                      padding: 18,
                      marginBottom: 14,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        marginBottom: 14,
                        color: "#DC2626",
                      }}
                    >
                      NUEVO ACCIDENTE — LEY 16.744
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr 1fr",
                        gap: 12,
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Fecha
                        </label>
                        <input
                          type="date"
                          value={newAcc.fecha}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              fecha: e.target.value,
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Gravedad
                        </label>
                        <select
                          value={newAcc.tipo}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              tipo: e.target.value as GravedadAccidente,
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        >
                          <option value="leve">Leve</option>
                          <option value="grave">Grave</option>
                          <option value="fatal">Fatal</option>
                          <option value="enfermedad_profesional">
                            Enfermedad Profesional
                          </option>
                        </select>
                      </div>
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Días perdidos
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={newAcc.diasPerdidos}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              diasPerdidos: Number(e.target.value),
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 2fr",
                        gap: 12,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Área de obra
                        </label>
                        <input
                          value={newAcc.area ?? ""}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              area: e.target.value,
                            }))
                          }
                          placeholder="Ej: Moldajes, Estructura..."
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                      <div>
                        <label
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Descripción del accidente
                        </label>
                        <input
                          value={newAcc.descripcion}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              descripcion: e.target.value,
                            }))
                          }
                          placeholder="Describa brevemente el accidente y sus causas..."
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        onClick={() => setShowFormAcc(false)}
                        style={{
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          borderRadius: 7,
                          padding: "7px 14px",
                          fontSize: "12px",
                          cursor: "pointer",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={agregarAccidente}
                        style={{
                          background: "#DC2626",
                          color: "#fff",
                          border: "none",
                          borderRadius: 7,
                          padding: "7px 18px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Registrar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Lista accidentes */}
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {accidentes.map((acc) => {
                  const colorGravedad: Record<GravedadAccidente, string> = {
                    leve: "#22C55E",
                    grave: "#F97316",
                    fatal: "#DC2626",
                    enfermedad_profesional: "#8B5CF6",
                  };
                  const col = colorGravedad[acc.tipo];
                  return (
                    <div
                      key={acc.id}
                      style={{
                        background: "var(--bg-surface)",
                        border: `1px solid ${acc.resuelto ? "var(--border-subtle)" : col + "55"}`,
                        borderLeft: `4px solid ${col}`,
                        borderRadius: 10,
                        padding: "14px 18px",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 16,
                        opacity: acc.resuelto ? 0.6 : 1,
                      }}
                    >
                      <div style={{ minWidth: 90 }}>
                        <ClasifBadge
                          clasificacion={labelGravedad(acc.tipo)}
                          color={col}
                        />
                        <div
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            marginTop: 6,
                          }}
                        >
                          {acc.fecha}
                        </div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            marginBottom: 4,
                          }}
                        >
                          {acc.descripcion}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                            display: "flex",
                            gap: 16,
                          }}
                        >
                          {acc.area && <span>Área: {acc.area}</span>}
                          <span>
                            {acc.diasPerdidos} día
                            {acc.diasPerdidos !== 1 ? "s" : ""} perdido
                            {acc.diasPerdidos !== 1 ? "s" : ""}
                          </span>
                          {acc.resuelto && (
                            <span style={{ color: "#22C55E", fontWeight: 700 }}>
                              ✓ Resuelto
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        {!acc.resuelto && (
                          <button
                            onClick={() => resolverAccidente(acc.id)}
                            style={{
                              background: "#22C55E22",
                              border: "1px solid #22C55E",
                              borderRadius: 6,
                              padding: "5px 10px",
                              fontSize: "11px",
                              fontWeight: 700,
                              color: "#22C55E",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <CheckCircle2 size={12} />
                            Resolver
                          </button>
                        )}
                        <button
                          onClick={() => eliminarAccidente(acc.id)}
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--text-muted)",
                            padding: 4,
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {accidentes.length === 0 && (
                  <div
                    style={{
                      padding: "48px 32px",
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: "13px",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 12,
                    }}
                  >
                    Sin accidentes registrados. Mantén este registro actualizado
                    por obligación legal (Ley 16.744 Art. 68).
                  </div>
                )}
              </div>
            </motion.div>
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
                      {new Date().toLocaleDateString("es-CL")}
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
                        gridTemplateColumns: "1fr 1fr 1fr",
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
                              fontSize: "9px",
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

"use client";

/**
 * OBRAPRO CHILE — Página IA del Proyecto
 * /dashboard/proyectos/[id]/ia
 *
 * Funcionalidades:
 * ✅ Health Score animado (gauge SVG)
 * ✅ Alertas IA proactivas (auto-generadas al cargar)
 * ✅ Acciones rápidas (6 botones predefinidos)
 * ✅ Chat streaming tipo ChatGPT
 * ✅ Marca de agua Gemini 2.5 Flash
 * ✅ CSS variables — sin colores estáticos Tailwind
 */

import React, { useEffect, useRef, useState, use } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Send,
  Zap,
  TrendingUp,
  AlertTriangle,
  FileText,
  Users,
  BarChart3,
  X,
  RefreshCw,
  Sparkles,
  MessageSquare,
  Clock,
  CheckCircle2,
  Activity,
  ChevronRight,
  Loader2,
  StopCircle,
} from "lucide-react";
import { useProject } from "@/contexts/ProjectContext";
import { useAuth } from "@/contexts/AuthContext";
import { useProjectAI, QuickAction } from "@/hooks/useProjectAI";

// ── Gauge SVG animado ─────────────────────────────────────────────────────────

function HealthGauge({ score, nivel }: { score: number; nivel: string }) {
  const radius = 54;
  const circ = 2 * Math.PI * radius;
  const dashoffset = circ - (score / 100) * circ * 0.75; // 270° arc
  const color =
    score >= 85
      ? "#22c55e"
      : score >= 70
        ? "#3b82f6"
        : score >= 50
          ? "#f59e0b"
          : "#ef4444";

  const levelColor =
    nivel === "Excelente"
      ? "#22c55e"
      : nivel === "Bueno"
        ? "#3b82f6"
        : nivel === "Atención"
          ? "#f59e0b"
          : "#ef4444";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div style={{ position: "relative", width: 140, height: 140 }}>
        <svg
          viewBox="0 0 140 140"
          style={{ width: 140, height: 140, transform: "rotate(135deg)" }}
        >
          {/* Fondo */}
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="var(--border-default)"
            strokeWidth="10"
            strokeDasharray={`${circ * 0.75} ${circ}`}
            strokeLinecap="round"
          />
          {/* Progreso animado */}
          <motion.circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={`${circ * 0.75} ${circ}`}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 6px ${color}40)` }}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: dashoffset }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
        </svg>
        {/* Número central */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
          }}
        >
          <motion.span
            style={{
              fontSize: 32,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              color,
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5, duration: 0.4 }}
          >
            {score}
          </motion.span>
          <span
            style={{
              fontSize: 10,
              color: "var(--text-muted)",
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            / 100
          </span>
        </div>
      </div>
      <motion.span
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: levelColor,
          background: `${levelColor}18`,
          padding: "3px 12px",
          borderRadius: 20,
          border: `1px solid ${levelColor}40`,
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        {nivel}
      </motion.span>
    </div>
  );
}

// ── Breakdown del health score ────────────────────────────────────────────────

function BreakdownBar({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const pct = (value / max) * 100;
  const color =
    pct >= 75
      ? "#22c55e"
      : pct >= 50
        ? "#3b82f6"
        : pct >= 30
          ? "#f59e0b"
          : "#ef4444";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>
          {label}
        </span>
        <span
          style={{
            fontSize: 11,
            fontFamily: "var(--font-mono)",
            color: "var(--text-primary)",
          }}
        >
          {value}/{max}
        </span>
      </div>
      <div
        style={{
          height: 4,
          background: "var(--border-default)",
          borderRadius: 2,
        }}
      >
        <motion.div
          style={{ height: "100%", borderRadius: 2, background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

// ── Burbuja de mensaje ────────────────────────────────────────────────────────

function MessageBubble({
  role,
  content,
  isStreaming,
}: {
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
}) {
  const isUser = role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        display: "flex",
        flexDirection: isUser ? "row-reverse" : "row",
        gap: 10,
        alignItems: "flex-start",
      }}
    >
      {/* Avatar */}
      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: "50%",
          flexShrink: 0,
          background: isUser ? "var(--primary)" : "var(--bg-elevated)",
          border: isUser ? "none" : "1px solid var(--border-default)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {isUser ? (
          <span style={{ fontSize: 12, color: "#fff", fontWeight: 700 }}>
            T
          </span>
        ) : (
          <Bot size={14} style={{ color: "var(--primary)" }} />
        )}
      </div>

      {/* Texto */}
      <div
        style={{
          maxWidth: "78%",
          padding: "10px 14px",
          borderRadius: isUser ? "16px 4px 16px 16px" : "4px 16px 16px 16px",
          background: isUser ? "var(--primary)" : "var(--bg-elevated)",
          border: isUser ? "none" : "1px solid var(--border-default)",
          color: isUser ? "#fff" : "var(--text-primary)",
          fontSize: 13,
          lineHeight: 1.6,
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {content}
        {isStreaming && (
          <motion.span
            style={{
              display: "inline-block",
              width: 6,
              height: 14,
              background: "var(--primary)",
              borderRadius: 1,
              marginLeft: 2,
              verticalAlign: "middle",
            }}
            animate={{ opacity: [1, 0] }}
            transition={{ repeat: Infinity, duration: 0.6 }}
          />
        )}
      </div>
    </motion.div>
  );
}

// ── Acciones rápidas ──────────────────────────────────────────────────────────

const QUICK_ACTIONS: {
  action: QuickAction;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  color: string;
  desc: string;
}[] = [
  {
    action: "health",
    label: "Diagnóstico general",
    icon: Activity,
    color: "#3b82f6",
    desc: "Estado integral del proyecto",
  },
  {
    action: "costo",
    label: "Análisis de costos",
    icon: TrendingUp,
    color: "#22c55e",
    desc: "Presupuesto vs. real",
  },
  {
    action: "resumen",
    label: "Resumen semanal",
    icon: FileText,
    color: "#8b5cf6",
    desc: "Para el mandante",
  },
  {
    action: "alertas",
    label: "Alertas de riesgo",
    icon: AlertTriangle,
    color: "#f59e0b",
    desc: "Riesgos y desvíos",
  },
  {
    action: "informe",
    label: "Informe de avance",
    icon: BarChart3,
    color: "#06b6d4",
    desc: "Reporte profesional completo",
  },
  {
    action: "rdis",
    label: "Estado RDIs",
    icon: MessageSquare,
    color: "#ec4899",
    desc: "Solicitudes sin resolver",
  },
];

// ── Página principal ──────────────────────────────────────────────────────────

export default function ProyectoIAPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: proyectoId } = use(params);
  const { sesion, loading: authLoading } = useAuth();
  const { activeProject: proyecto } = useProject();
  const orgId = sesion?.organizationId ?? "";

  const {
    messages,
    health,
    isLoading,
    error,
    sendMessage,
    runQuickAction,
    clearMessages,
    cancel,
  } = useProjectAI({ proyectoId, orgId });

  const [input, setInput] = useState("");
  const [autoRanDiag, setAutoRanDiag] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll al último mensaje
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Diagnóstico automático al abrir (1 vez)
  useEffect(() => {
    if (!autoRanDiag && orgId && proyectoId) {
      setAutoRanDiag(true);
      setTimeout(() => {
        runQuickAction(
          "health",
          "Dame un diagnóstico completo del proyecto con los puntos críticos.",
        );
      }, 600);
    }
  }, [autoRanDiag, orgId, proyectoId, runQuickAction]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    sendMessage(text);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    // Alto fijo de "app de chat" solo cuando hay ancho para los dos paneles;
    // en angosto la página fluye (panel de salud arriba, chat abajo).
    <div
      className="h-auto @3xl:h-[calc(100dvh-64px)]"
      style={{
        display: "flex",
        flexDirection: "column",
        background: "var(--bg-base)",
        overflow: "hidden",
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          padding: "14px 24px",
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Sparkles size={18} color="#fff" />
          </div>
          <div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 700,
                color: "var(--text-primary)",
                fontFamily: "var(--font-display)",
              }}
            >
              Copiloto IA
            </div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
              {proyecto?.nombre ?? "Proyecto"} · Gemini 2.5 Flash
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {messages.length > 0 && (
            <button
              onClick={clearMessages}
              style={{
                padding: "5px 12px",
                borderRadius: 8,
                fontSize: 12,
                background: "var(--bg-elevated)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-default)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <RefreshCw size={12} /> Nueva sesión
            </button>
          )}
          {/* Badge Gemini */}
          <div
            style={{
              padding: "4px 10px",
              borderRadius: 20,
              background: "linear-gradient(90deg, #4285f430, #34a85330)",
              border: "1px solid #4285f440",
              fontSize: 10,
              color: "#4285f4",
              fontWeight: 600,
              letterSpacing: 0.5,
            }}
          >
            ⚡ GEMINI 2.5 FLASH
          </div>
        </div>
      </div>

      {/* ── Layout principal ── */}
      <div
        className="flex-col @3xl:flex-row"
        style={{
          display: "flex",
          flex: 1,
          overflow: "hidden",
        }}
      >
        {/* ── Panel izquierdo: Health + Acciones ── */}
        <div
          className="w-full @3xl:w-[280px] border-b @3xl:border-b-0 border-[var(--border-subtle)]"
          style={{
            flexShrink: 0,
            borderRight: "1px solid var(--border-subtle)",
            background: "var(--bg-surface)",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 0,
          }}
        >
          {/* Health Score */}
          <div
            style={{
              padding: "20px 16px 16px",
              borderBottom: "1px solid var(--border-subtle)",
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                marginBottom: 14,
                textTransform: "uppercase",
                letterSpacing: 1,
                fontWeight: 600,
              }}
            >
              Salud del Proyecto
            </div>
            {health ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                <HealthGauge score={health.score} nivel={health.nivel} />
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <BreakdownBar
                    label="Desempeño de costo"
                    value={health.breakdown.costo}
                    max={40}
                  />
                  <BreakdownBar
                    label="RDIs resueltos"
                    value={health.breakdown.rdis}
                    max={20}
                  />
                  <BreakdownBar
                    label="Regularidad partes"
                    value={health.breakdown.partes}
                    max={20}
                  />
                  <BreakdownBar
                    label="Cobro / Flujo"
                    value={health.breakdown.cobro}
                    max={20}
                  />
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 12,
                  padding: "20px 0",
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: "50%",
                    background: "var(--bg-elevated)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Activity size={24} style={{ color: "var(--text-muted)" }} />
                </div>
                <span
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    textAlign: "center",
                  }}
                >
                  {isLoading
                    ? "Calculando…"
                    : "Lanza el diagnóstico para ver el score"}
                </span>
              </div>
            )}
          </div>

          {/* Acciones rápidas */}
          <div
            style={{
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                marginBottom: 6,
                textTransform: "uppercase",
                letterSpacing: 1,
                fontWeight: 600,
              }}
            >
              Acciones rápidas
            </div>
            {QUICK_ACTIONS.map((qa) => (
              <button
                key={qa.action}
                onClick={() => runQuickAction(qa.action, qa.label)}
                disabled={isLoading}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: 8,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  cursor: isLoading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  opacity: isLoading ? 0.5 : 1,
                  transition: "all 0.15s",
                  textAlign: "left",
                }}
                onMouseEnter={(e) => {
                  if (!isLoading) {
                    (e.currentTarget as HTMLButtonElement).style.borderColor =
                      qa.color + "60";
                    (e.currentTarget as HTMLButtonElement).style.background =
                      qa.color + "0C";
                  }
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.borderColor =
                    "var(--border-default)";
                  (e.currentTarget as HTMLButtonElement).style.background =
                    "var(--bg-elevated)";
                }}
              >
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 7,
                    background: qa.color + "20",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <span style={{ color: qa.color, display: "contents" }}>
                    <qa.icon size={13} />
                  </span>
                </div>
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--text-primary)",
                    }}
                  >
                    {qa.label}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                    {qa.desc}
                  </div>
                </div>
                <ChevronRight
                  size={12}
                  style={{ color: "var(--text-muted)", marginLeft: "auto" }}
                />
              </button>
            ))}
          </div>

          {/* Info footer */}
          <div
            style={{
              marginTop: "auto",
              padding: "12px 16px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#22c55e",
                }}
              />
              <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                Gemini 2.5 Flash · Free tier
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Clock size={10} style={{ color: "var(--text-muted)" }} />
              <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                60 consultas / hora
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={10} style={{ color: "var(--text-muted)" }} />
              <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
                Datos en tiempo real
              </span>
            </div>
          </div>
        </div>

        {/* ── Panel derecho: Chat ── */}
        <div
          className="min-h-[70dvh] @3xl:min-h-0"
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            background: "var(--bg-base)",
          }}
        >
          {/* Mensajes */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "20px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {/* Welcome state */}
            {messages.length === 0 && !isLoading && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 300,
                  gap: 16,
                }}
              >
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 20,
                    background:
                      "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 8px 32px #667eea40",
                  }}
                >
                  <Bot size={36} color="#fff" />
                </div>
                <div style={{ textAlign: "center", maxWidth: 400 }}>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-display)",
                      marginBottom: 8,
                    }}
                  >
                    Copiloto IA · ObraPro Chile
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: "var(--text-secondary)",
                      lineHeight: 1.6,
                    }}
                  >
                    Analizo los datos reales de tu proyecto — presupuesto,
                    partes diarios, RDIs y estados de pago — para darte
                    respuestas precisas.
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    justifyContent: "center",
                    maxWidth: 480,
                  }}
                >
                  {[
                    "¿Estamos dentro del presupuesto?",
                    "¿Qué pasó en obra esta semana?",
                    "¿Hay algún riesgo que deba atender?",
                  ].map((s) => (
                    <button
                      key={s}
                      onClick={() => sendMessage(s)}
                      style={{
                        padding: "7px 14px",
                        borderRadius: 20,
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                        color: "var(--text-secondary)",
                        fontSize: 12,
                        cursor: "pointer",
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Loading inicial */}
            {messages.length === 0 && isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 300,
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <Loader2
                  size={28}
                  style={{
                    color: "var(--primary)",
                    animation: "spin 1s linear infinite",
                  }}
                />
                <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                  Leyendo datos del proyecto…
                </span>
              </motion.div>
            )}

            {/* Mensajes */}
            <AnimatePresence>
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  role={msg.role}
                  content={msg.content}
                  isStreaming={msg.isStreaming}
                />
              ))}
            </AnimatePresence>

            {/* Error */}
            {error && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  background: "#ef444410",
                  border: "1px solid #ef444430",
                  color: "#ef4444",
                  fontSize: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <AlertTriangle size={14} />
                {error}
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* ── Input area ── */}
          <div
            style={{
              padding: "12px 20px 16px",
              borderTop: "1px solid var(--border-subtle)",
              background: "var(--bg-surface)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            {/* Indicador streaming */}
            {isLoading && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "6px 12px",
                  borderRadius: 8,
                  background: "var(--primary)10",
                  border: "1px solid var(--primary)30",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <motion.div
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ repeat: Infinity, duration: 1 }}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "var(--primary)",
                    }}
                  />
                  <span style={{ fontSize: 12, color: "var(--primary)" }}>
                    Gemini está respondiendo…
                  </span>
                </div>
                <button
                  onClick={cancel}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "3px 10px",
                    borderRadius: 6,
                    background: "transparent",
                    border: "1px solid var(--primary)40",
                    color: "var(--primary)",
                    fontSize: 11,
                    cursor: "pointer",
                  }}
                >
                  <StopCircle size={11} /> Detener
                </button>
              </div>
            )}

            {/* Input + botón */}
            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Pregunta sobre el proyecto… (Enter para enviar)"
                disabled={isLoading}
                rows={2}
                style={{
                  flex: 1,
                  minWidth: 0,
                  resize: "none",
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  color: "var(--text-primary)",
                  fontSize: 13,
                  lineHeight: 1.5,
                  outline: "none",
                  fontFamily: "var(--font-sans)",
                  transition: "border-color 0.15s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                onBlur={(e) =>
                  (e.target.style.borderColor = "var(--border-default)")
                }
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 10,
                  background:
                    !input.trim() || isLoading
                      ? "var(--bg-elevated)"
                      : "var(--primary)",
                  border: "none",
                  cursor:
                    !input.trim() || isLoading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.15s",
                  flexShrink: 0,
                }}
              >
                <Send
                  size={16}
                  color={
                    !input.trim() || isLoading ? "var(--text-muted)" : "#fff"
                  }
                />
              </button>
            </div>

            <div
              style={{
                fontSize: 10,
                color: "var(--text-muted)",
                textAlign: "center",
              }}
            >
              Los análisis se basan en los datos reales del proyecto en
              Firestore · Shift+Enter para nueva línea
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        textarea::placeholder { color: var(--text-muted); }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--border-default); border-radius: 3px; }
      `}</style>
    </div>
  );
}

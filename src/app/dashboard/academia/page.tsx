/* eslint-disable @next/next/no-html-link-for-pages */
"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import {
  Bot,
  Cpu,
  ShieldCheck,
  BookOpen,
  FileText,
  BarChart2,
  GraduationCap,
  Upload,
  Search,
  Send,
  Loader2,
  CheckCircle,
  AlertTriangle,
  ChevronRight,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Shared styles
// ─────────────────────────────────────────────────────────────────────────────

const glass: React.CSSProperties = {
  background: "rgba(255,255,255,0.92)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(226,232,240,0.8)",
  borderRadius: "12px",
  boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
};

// ─────────────────────────────────────────────────────────────────────────────
// System prompts por tipo de chat
// ─────────────────────────────────────────────────────────────────────────────

const CONTEXTS = {
  tutor:
    "Eres un Asistente Técnico de ObraPro Chile especializado en Ingeniería Civil en Construcción. " +
    "Tu rol es explicar conceptos de manera didáctica, responder dudas de asignaturas como " +
    "Instalaciones Sanitarias, Instalaciones Eléctricas, Presupuesto y Programación de Obras. " +
    "Usa lenguaje claro, ejemplos prácticos y cita normativas chilenas cuando corresponda.",

  tecnico:
    "Eres un Ingeniero Calculista experto en normativas técnicas chilenas. " +
    "Asistes con cálculos reales: RIC N°4 (circuitos eléctricos), DS N°66 (gas Renouard), " +
    "NCh 2485 (agua potable Hazen-Williams), NCh 853 (térmica OGUC), NCh 1156 (APU). " +
    "Entrega fórmulas, valores y resultados numéricos verificables.",

  normativo:
    "Eres un Especialista en Normativa de Construcción Chilena. " +
    "Conoces en profundidad: RIC N°1–N°19 SEC, DS N°66 gas, RIDDA agua/alcantarillado, " +
    "OGUC habitabilidad, NCh 353 cubicaciones, Ley 20.422 accesibilidad, " +
    "DS N°47 OGUC general y normativa MINVU. " +
    "Cita artículos específicos, tablas y exigencias numéricas exactas.",

  corrector:
    "Eres un Corrector Académico que revisa trabajos, memorias e informes de Ingeniería. " +
    "Evalúa coherencia técnica, uso correcto de normativas chilenas, redacción profesional " +
    "y estructura del documento. Entrega observaciones concretas numeradas y sugerencias de mejora.",
};

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type Msg = { role: "user" | "ai"; text: string };

// ─────────────────────────────────────────────────────────────────────────────
// ChatCard — componente reutilizable para los 3 chats de la fila 1
// ─────────────────────────────────────────────────────────────────────────────

function ChatCard({
  title,
  subtitle,
  icon: Icon,
  color,
  contextKey,
  suggestions,
}: {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  contextKey: keyof typeof CONTEXTS;
  suggestions: string[];
}) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const send = async (prompt: string) => {
    if (!prompt.trim() || loading || !user) return;
    const text = prompt.trim();
    setMessages((p) => [...p, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ query: text, context: CONTEXTS[contextKey] }),
      });
      const data = await res.json();
      setMessages((p) => [
        ...p,
        { role: "ai", text: data.text || data.error || "Sin respuesta." },
      ]);
    } catch {
      setMessages((p) => [
        ...p,
        { role: "ai", text: "Error de conexión. Intenta de nuevo." },
      ]);
    } finally {
      setLoading(false);
      setTimeout(
        () => bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
        50,
      );
    }
  };

  return (
    <div className="relative flex flex-col p-6 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[var(--bg-base)] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1 h-[400px]">
      {/* Header */}
      <div className="flex items-center gap-3 mb-3 flex-shrink-0">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}15`, border: `1px solid ${color}30` }}
        >
          <Icon size={16} color={color} />
        </div>
        <div>
          <h3 className="text-[13px] font-bold leading-none text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-[10px] mt-0.5 text-[var(--text-secondary)]">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto mb-3 space-y-2 pr-1"
        style={{ scrollbarWidth: "none" }}
      >
        {messages.length === 0 ? (
          <div className="space-y-1.5 pt-1">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="w-full text-left px-3 py-2 rounded-lg text-[11px] font-medium transition-colors hover:opacity-80"
                style={{
                  background: `${color}08`,
                  border: `1px solid ${color}20`,
                  color: "#374151",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        ) : (
          <>
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className="max-w-[88%] px-3 py-2 rounded-xl text-[11px] leading-relaxed"
                  style={
                    m.role === "user"
                      ? {
                          background: color,
                          color: "white",
                          borderRadius: "12px 12px 2px 12px",
                        }
                      : {
                          background: "#F1F5F9",
                          color: "#374151",
                          borderRadius: "12px 12px 12px 2px",
                        }
                  }
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-xl flex items-center gap-2 bg-[var(--bg-base)] /[0.05]">
                  <Loader2
                    size={12}
                    className="animate-spin"
                    style={{ color }}
                  />
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    Procesando...
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0 bg-[var(--bg-base)] /[0.02] border border-[var(--border-default)] /[0.05]">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="Escribe tu consulta..."
          className="flex-1 bg-transparent text-[12px] outline-none text-[var(--text-primary)]"
        />
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-opacity disabled:opacity-40"
          style={{ background: color }}
        >
          {loading ? (
            <Loader2
              size={12}
              className="animate-spin text-[var(--text-primary)]"
            />
          ) : (
            <Send size={12} color="white" />
          )}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ComingSoonCard — badge "Próximamente"
// ─────────────────────────────────────────────────────────────────────────────

function ComingSoonCard({
  title,
  subtitle,
  icon: Icon,
  color,
  description,
}: {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  description: string;
}) {
  return (
    <div className="flex flex-col p-5 relative flex flex-col p-6 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[var(--bg-base)] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}15`, border: `1px solid ${color}30` }}
        >
          <Icon size={16} color={color} />
        </div>
        <div>
          <h3 className="text-[13px] font-bold leading-none text-[var(--text-primary)]">
            {title}
          </h3>
          <p className="text-[10px] mt-0.5 text-[var(--text-secondary)]">
            {subtitle}
          </p>
        </div>
        <span className="ml-auto text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0 bg-[var(--bg-base)] /[0.03] text-[var(--text-secondary)] border border-[var(--border-default)] /[0.05]">
          Próximamente
        </span>
      </div>
      <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
        {description}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CorrectorCard — textarea + single-shot send
// ─────────────────────────────────────────────────────────────────────────────

function CorrectorCard() {
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const correct = async () => {
    if (!text.trim() || loading || !user) return;
    setLoading(true);
    setResult("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          query: `Revisa y corrige el siguiente texto académico:\n\n${text}`,
          context: CONTEXTS.corrector,
        }),
      });
      const data = await res.json();
      setResult(data.text || data.error || "Sin respuesta.");
    } catch {
      setResult("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col p-5 relative flex flex-col p-6 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[var(--bg-base)] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#7C3AED15", border: "1px solid #7C3AED30" }}
        >
          <BookOpen size={16} color="#7C3AED" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold text-[var(--text-primary)]">
            Corrector Académico
          </h3>
          <p className="text-[10px] text-[var(--text-secondary)]">
            Revisa informes y memorias técnicas
          </p>
        </div>
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Pega aquí el texto o párrafo a corregir..."
        rows={4}
        className="w-full text-[12px] p-3 rounded-lg outline-none resize-none mb-3"
        style={{
          background: "#F8FAFC",
          border: "1px solid #E2E8F0",
          color: "#374151",
        }}
      />

      {result && (
        <div
          className="mb-3 p-3 rounded-lg text-[11px] leading-relaxed overflow-y-auto max-h-28"
          style={{
            background: "#F0F9FF",
            border: "1px solid #BAE6FD",
            color: "#0C4A6E",
          }}
        >
          {result}
        </div>
      )}

      <button
        onClick={correct}
        disabled={loading || !text.trim()}
        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold transition-opacity disabled:opacity-40"
        style={{ background: "#7C3AED", color: "white" }}
      >
        {loading ? (
          <>
            <Loader2 size={13} className="animate-spin" /> Analizando...
          </>
        ) : (
          <>
            <CheckCircle size={13} /> Corregir Texto
          </>
        )}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MemoriasCard — redirige a proyecto activo
// ─────────────────────────────────────────────────────────────────────────────

function MemoriasCard() {
  const activeProject =
    typeof window !== "undefined"
      ? (() => {
          try {
            return JSON.parse(
              localStorage.getItem("obraproActiveProject") || "null",
            );
          } catch {
            return null;
          }
        })()
      : null;

  return (
    <div className="flex flex-col p-5 relative flex flex-col p-6 rounded-[2rem] bg-[var(--bg-surface)] dark:bg-[var(--bg-base)] border border-[var(--border-default)] /[0.05] shadow-xl shadow-slate-200/50 dark:shadow-none overflow-hidden transition-all duration-500 hover:-translate-y-1">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#2D6BE415", border: "1px solid #2D6BE430" }}
        >
          <FileText size={16} color="#2D6BE4" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold text-[var(--text-primary)]">
            Generador de Memorias
          </h3>
          <p className="text-[10px] text-[var(--text-secondary)]">
            Genera memorias técnicas desde el proyecto
          </p>
        </div>
      </div>

      {activeProject ? (
        <>
          <div
            className="flex items-center gap-2 p-3 rounded-lg mb-4"
            style={{ background: "#EEF4FF", border: "1px solid #BFDBFE" }}
          >
            <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold truncate text-[var(--text-primary)]">
                {activeProject.nombre}
              </p>
              <p className="text-[9px] text-[var(--text-secondary)]">
                {activeProject.direccion || "Sin dirección"}
              </p>
            </div>
          </div>
          <a
            href={`/dashboard/proyectos/${activeProject.id}/especialidades/electrico`}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold"
            style={{ background: "#2D6BE4", color: "white" }}
          >
            <FileText size={13} /> Ir al Proyecto <ChevronRight size={12} />
          </a>
        </>
      ) : (
        <>
          <p className="text-[12px] mb-4 text-[var(--text-secondary)]">
            Selecciona un proyecto activo en el Sidebar para generar memorias
            técnicas desde las especialidades calculadas.
          </p>
          <a
            href="/dashboard/proyectos"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold border transition-colors hover:bg-[var(--bg-elevated)]"
            style={{ borderColor: "#2D6BE4", color: "#2D6BE4" }}
          >
            Seleccionar Proyecto <ChevronRight size={12} />
          </a>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AnalizadorPDF — próximamente (RAG requiere pipeline real)
// ─────────────────────────────────────────────────────────────────────────────

function AnalizadorCard() {
  return (
    <ComingSoonCard
      title="Analizador de PDF"
      subtitle="Consulta documentos técnicos con IA"
      icon={Upload}
      color="#D97706"
      description="Permite subir memorias técnicas, planos y especificaciones para consultarlas con IA. Requiere pipeline de embeddings real sobre documentos verificados. Disponible próximamente."
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BibliotecaCard — próximamente (RAG requiere indexación real de normas)
// ─────────────────────────────────────────────────────────────────────────────

function BibliotecaCard() {
  return (
    <ComingSoonCard
      title="Biblioteca Normativa IA"
      subtitle="Consulta RIC · DS66 · RIDDA · OGUC"
      icon={Search}
      color="#16A34A"
      description="Consulta semántica sobre normativas chilenas oficiales. Requiere indexación verificada de los textos RIC, DS N°66, RIDDA y OGUC con citas de artículo literal. Disponible próximamente."
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function AcademiaIAPage() {
  return (
    <div className="relative min-h-screen p-6 md:p-12 lg:p-16 max-w-7xl mx-auto">
      {/* Header */}
      <div className="relative z-10 mb-12 flex flex-col gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-2 h-2 rounded-full bg-fuchsia-500 shadow-[0_0_10px_rgba(217,70,239,0.8)]" />
          <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">
            Hub de Operaciones
          </span>
          <span className="ml-2 text-[10px] font-black px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-500 border border-amber-500/20">
            ⚠ Laboratorio Beta
          </span>
          <span className="text-[10px] font-semibold px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-500 border border-blue-500/20">
            Motor Groq · Llama 3 8B
          </span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black text-[var(--text-primary)] tracking-tighter leading-none">
          Academia{" "}
          <span className="text-fuchsia-500 italic font-serif font-normal">
            IA
          </span>
        </h1>
        <p className="text-sm md:text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed mt-2">
          Tu asistente inteligente de ingeniería y construcción. Las respuestas
          de IA son orientativas y no reemplazan el cálculo normativo
          verificado. Valida siempre contra las normativas oficiales (RIC, DS
          N°66, NCh, OGUC).
        </p>
      </div>

      {/* Content */}
      <div className="relative z-10 space-y-12">
        {/* Fila 1 — Chats especializados */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-[var(--text-secondary)]">
            Asistentes Especializados
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <ChatCard
              title="Tutor IA"
              subtitle="Asistente Técnico ObraPro"
              icon={GraduationCap}
              color="#4F46E5"
              contextKey="tutor"
              suggestions={[
                "Explícame el método Hunter para UEH",
                "¿Cómo se calcula caída de tensión?",
                "Diferencia entre RIDDA y NCh 2485",
              ]}
            />
            <ChatCard
              title="Chat Técnico"
              subtitle="Cálculos RIC / DS66 / NCh"
              icon={Cpu}
              color="#2D6BE4"
              contextKey="tecnico"
              suggestions={[
                "Calcula amperaje de circuito 2200W 220V",
                'Pérdida presión Renouard GLP 15m cañería 3/4"',
                "Transmitancia U muro ladrillo 14cm + lana vidrio 50mm",
              ]}
            />
            <ChatCard
              title="Chat Normativo"
              subtitle="Normativas chilenas RIC · OGUC · RIDDA"
              icon={ShieldCheck}
              color="#16A34A"
              contextKey="normativo"
              suggestions={[
                "Artículo RIC N°4 sección mínima conductores",
                "OGUC habitabilidad térmica zona 6",
                "Tabla UEH RIDDA para lavamanos",
              ]}
            />
          </div>
        </div>

        {/* Fila 2 — Herramientas de documentos */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-[var(--text-secondary)]">
            Generación de Documentos
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <MemoriasCard />
            <ComingSoonCard
              title="Generador de Informes"
              subtitle="Genera informes de avance automáticos"
              icon={BarChart2}
              color="#D97706"
              description="Generará informes de avance de obra, resúmenes ejecutivos y reportes de cumplimiento normativo directamente desde los datos del proyecto activo."
            />
            <CorrectorCard />
          </div>
        </div>

        {/* Fila 3 — Análisis e inteligencia */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-[var(--text-secondary)]">
            Análisis Inteligente
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <ComingSoonCard
              title="Simulador de Evaluaciones"
              subtitle="Evalúa tu comprensión con simulacros y casos prácticos"
              icon={GraduationCap}
              color="#3B82F6"
              description="Próximamente disponible."
            />
            <Link
              href="/dashboard/biblioteca"
              className="group relative flex flex-col p-6 rounded-[1.5rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--status-success)]/40 transition-all"
            >
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                style={{ background: "#10B98114", border: "1px solid #10B98130", color: "#10B981" }}
              >
                <BookOpen size={20} strokeWidth={1.5} />
              </div>
              <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">Biblioteca Técnica</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Ya disponible en el menú principal — normas, manuales y documentación técnica chilena.
              </p>
            </Link>
            <ComingSoonCard
              title="Comunidad de Aprendizaje"
              subtitle="Conecta con otros profesionales y comparte experiencias"
              icon={Bot}
              color="#8B5CF6"
              description="Próximamente disponible."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Bot, Send, Loader2, Sparkles } from "lucide-react";

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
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
        <div className="p-6 bg-red-50 text-red-700 rounded-md border border-red-200">
          <h2 className="font-bold text-lg">Error en el módulo</h2>
          <p className="text-sm">{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

type Msg = { role: "user" | "ai"; text: string };

const CONTEXTO_GENERAL =
  "Eres el Asistente Corporativo de ObraPro Chile. Ayudas con consultas generales de gestión " +
  "de proyectos de construcción: presupuestos, programación, RRHH, finanzas y normativa chilena " +
  "vigente (OGUC, RIC, RIDAA, NCh). Responde de forma breve, profesional y técnica.";

const SUGERENCIAS = [
  "¿Cómo calculo el avance físico ponderado de un proyecto?",
  "Resume las obligaciones de la Ley 20.123 de subcontratación",
  "¿Qué diferencia hay entre una boleta de garantía y una póliza de seguro?",
];

function AsistenteIAModule() {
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
        body: JSON.stringify({ query: text, context: CONTEXTO_GENERAL }),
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
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  };

  return (
    <div className="flex flex-col h-[70vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Bot size={28} />
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] max-w-sm">
              Pregunta lo que necesites sobre gestión de proyectos, normativa chilena o el uso del sistema.
            </p>
            <div className="flex flex-col gap-2 w-full max-w-md">
              {SUGERENCIAS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="text-left px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[12px] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-2"
                >
                  <Sparkles size={12} className="text-blue-500 flex-shrink-0" /> {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="px-4 py-2.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
              <Loader2 size={14} className="animate-spin text-[var(--text-muted)]" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-center gap-3 p-4 border-t border-[var(--border-subtle)]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escribe tu consulta…"
          className="flex-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-2.5 bg-[var(--primary)] text-white rounded-xl disabled:opacity-50"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="p-6 md:p-8 max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Asistente IA</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Consultas inmediatas a la base de conocimiento de la empresa.</p>
        </div>
        <AsistenteIAModule />
      </div>
    </LocalErrorBoundary>
  );
}

"use client";

import React, { useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Bot, Send, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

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
    <div className="p-1.5 bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/10 dark:border-blue-500/20 rounded-[2.5rem] shadow-sm flex flex-col h-[70vh] relative">
      <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl rounded-[calc(2.5rem-0.375rem)] overflow-hidden shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.05)] border border-blue-500/10 dark:border-blue-500/20 h-full flex flex-col relative z-10">
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center gap-6">
              <div className="w-16 h-16 rounded-3xl bg-blue-500/10 text-blue-500 flex items-center justify-center border border-blue-500/20 shadow-inner">
                <Bot size={32} />
              </div>
              <p className="text-[14px] font-medium text-[var(--text-secondary)] max-w-sm leading-relaxed">
                Pregunta lo que necesites sobre gestión de proyectos, normativa chilena o el uso del sistema.
              </p>
              <div className="flex flex-col gap-3 w-full max-w-md mt-4">
                {SUGERENCIAS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="text-left px-5 py-4 rounded-2xl border border-blue-500/20 bg-white/50 dark:bg-zinc-800/50 text-[13px] font-medium text-[var(--text-primary)] hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/20 transition-all duration-300 flex items-center gap-3 group shadow-sm hover:shadow-md hover:-translate-y-0.5"
                  >
                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
                      <Sparkles size={14} />
                    </div>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={cn(
                  "max-w-[85%] px-5 py-3.5 rounded-3xl text-[14px] leading-relaxed whitespace-pre-wrap shadow-sm",
                  m.role === "user"
                    ? "bg-blue-600 text-white rounded-br-sm"
                    : "bg-white dark:bg-zinc-800 text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-bl-sm"
                )}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="px-5 py-3.5 rounded-3xl rounded-bl-sm bg-white dark:bg-zinc-800 border border-[var(--border-subtle)] shadow-sm">
                <Loader2 size={16} className="animate-spin text-blue-500" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        
        {/* Glassmorphic Input Area */}
        <div className="p-4 bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md border-t border-[var(--border-subtle)]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-3 max-w-4xl mx-auto"
          >
            <div className="flex-1 relative flex items-center">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pregunta a la Inteligencia Artificial..."
                className="w-full bg-white dark:bg-zinc-800 border border-[var(--border-subtle)] rounded-2xl px-5 py-3.5 text-[14px] font-medium text-[var(--text-primary)] focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all shadow-sm placeholder:text-[var(--text-muted)] pr-12"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="absolute right-2 p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors shadow-sm"
              >
                <Send size={16} className={input.trim() && !loading ? "translate-x-0.5 -translate-y-0.5 transition-transform" : ""} />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] pb-24 pt-12">
      <LocalErrorBoundary>
        <div className="max-w-5xl mx-auto px-6 md:px-12">
          
          {/* Header Ethereal */}
          <div className="relative mb-8">
            <div className="absolute -top-20 -left-20 w-64 h-64 bg-blue-500/10 blur-[100px] pointer-events-none rounded-full" />
            
            <div className="flex items-center justify-between relative z-10">
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="relative flex items-center justify-center w-8 h-8 rounded-xl border bg-blue-500/10 border-blue-500/20">
                    <Sparkles size={16} className="text-blue-500 relative z-10" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
                    Inteligencia Artificial
                  </span>
                </div>
                <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-[1.1] text-[var(--text-primary)] mb-4 font-sora">
                  Asistente <span className="italic font-serif font-normal text-blue-500">Corporativo</span>
                </h1>
                <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium max-w-2xl leading-relaxed">
                  Consultas inmediatas a la base de conocimiento de la empresa. Basado en normativas chilenas vigentes.
                </p>
              </div>
            </div>
          </div>
          
          <AsistenteIAModule />
          
        </div>
      </LocalErrorBoundary>
    </div>
  );
}

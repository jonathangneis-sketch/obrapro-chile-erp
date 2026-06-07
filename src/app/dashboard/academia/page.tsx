"use client";

import React, { useState, useRef } from "react";
import {
  Bot, Cpu, ShieldCheck, BookOpen, FileText, BarChart2,
  GraduationCap, Upload, Search, Send, Loader2, CheckCircle,
  AlertTriangle, ChevronRight, Clock,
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
  title, subtitle, icon: Icon, color, contextKey, suggestions,
}: {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  color: string;
  contextKey: keyof typeof CONTEXTS;
  suggestions: string[];
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const send = async (prompt: string) => {
    if (!prompt.trim() || loading) return;
    const text = prompt.trim();
    setMessages((p) => [...p, { role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, contexto: CONTEXTS[contextKey] }),
      });
      const data = await res.json();
      setMessages((p) => [...p, { role: "ai", text: data.respuesta || data.error || "Sin respuesta." }]);
    } catch {
      setMessages((p) => [...p, { role: "ai", text: "Error de conexión. Intenta de nuevo." }]);
    } finally {
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  };

  return (
    <div className="flex flex-col p-5" style={{ ...glass, height: "400px" }}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-3 flex-shrink-0">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
          <Icon size={16} color={color} />
        </div>
        <div>
          <h3 className="text-[13px] font-bold leading-none" style={{ color: "#1E3A5F" }}>{title}</h3>
          <p className="text-[10px] mt-0.5" style={{ color: "#94A3B8" }}>{subtitle}</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto mb-3 space-y-2 pr-1" style={{ scrollbarWidth: "none" }}>
        {messages.length === 0 ? (
          <div className="space-y-1.5 pt-1">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)}
                className="w-full text-left px-3 py-2 rounded-lg text-[11px] font-medium transition-colors hover:opacity-80"
                style={{ background: `${color}08`, border: `1px solid ${color}20`, color: "#374151" }}>
                {s}
              </button>
            ))}
          </div>
        ) : (
          <>
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[88%] px-3 py-2 rounded-xl text-[11px] leading-relaxed"
                  style={m.role === "user"
                    ? { background: color, color: "white", borderRadius: "12px 12px 2px 12px" }
                    : { background: "#F1F5F9", color: "#374151", borderRadius: "12px 12px 12px 2px" }}>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-xl flex items-center gap-2" style={{ background: "#F1F5F9" }}>
                  <Loader2 size={12} className="animate-spin" style={{ color }} />
                  <span className="text-[10px]" style={{ color: "#94A3B8" }}>Procesando...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl flex-shrink-0"
        style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
        <input type="text" value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="Escribe tu consulta..."
          className="flex-1 bg-transparent text-[12px] outline-none"
          style={{ color: "#374151" }} />
        <button onClick={() => send(input)} disabled={loading || !input.trim()}
          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-opacity disabled:opacity-40"
          style={{ background: color }}>
          {loading ? <Loader2 size={12} className="animate-spin text-white" /> : <Send size={12} color="white" />}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ComingSoonCard — badge "Próximamente"
// ─────────────────────────────────────────────────────────────────────────────

function ComingSoonCard({ title, subtitle, icon: Icon, color, description }: {
  title: string; subtitle: string; icon: React.ElementType; color: string; description: string;
}) {
  return (
    <div className="flex flex-col p-5" style={glass}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
          <Icon size={16} color={color} />
        </div>
        <div>
          <h3 className="text-[13px] font-bold leading-none" style={{ color: "#1E3A5F" }}>{title}</h3>
          <p className="text-[10px] mt-0.5" style={{ color: "#94A3B8" }}>{subtitle}</p>
        </div>
        <span className="ml-auto text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0"
          style={{ background: "#F1F5F9", color: "#94A3B8", border: "1px solid #E2E8F0" }}>
          Próximamente
        </span>
      </div>
      <p className="text-[12px] leading-relaxed" style={{ color: "#64748B" }}>{description}</p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CorrectorCard — textarea + single-shot send
// ─────────────────────────────────────────────────────────────────────────────

function CorrectorCard() {
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const correct = async () => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Revisa y corrige el siguiente texto académico:\n\n${text}`,
          contexto: CONTEXTS.corrector,
        }),
      });
      const data = await res.json();
      setResult(data.respuesta || data.error || "Sin respuesta.");
    } catch {
      setResult("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col p-5" style={glass}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#7C3AED15", border: "1px solid #7C3AED30" }}>
          <BookOpen size={16} color="#7C3AED" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>Corrector Académico</h3>
          <p className="text-[10px]" style={{ color: "#94A3B8" }}>Revisa informes y memorias técnicas</p>
        </div>
      </div>

      <textarea
        value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Pega aquí el texto o párrafo a corregir..."
        rows={4}
        className="w-full text-[12px] p-3 rounded-lg outline-none resize-none mb-3"
        style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#374151" }}
      />

      {result && (
        <div className="mb-3 p-3 rounded-lg text-[11px] leading-relaxed overflow-y-auto max-h-28"
          style={{ background: "#F0F9FF", border: "1px solid #BAE6FD", color: "#0C4A6E" }}>
          {result}
        </div>
      )}

      <button onClick={correct} disabled={loading || !text.trim()}
        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold transition-opacity disabled:opacity-40"
        style={{ background: "#7C3AED", color: "white" }}>
        {loading ? <><Loader2 size={13} className="animate-spin" /> Analizando...</> : <><CheckCircle size={13} /> Corregir Texto</>}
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
          try { return JSON.parse(localStorage.getItem("obraproActiveProject") || "null"); }
          catch { return null; }
        })()
      : null;

  return (
    <div className="flex flex-col p-5" style={glass}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#2D6BE415", border: "1px solid #2D6BE430" }}>
          <FileText size={16} color="#2D6BE4" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>Generador de Memorias</h3>
          <p className="text-[10px]" style={{ color: "#94A3B8" }}>Genera memorias técnicas desde el proyecto</p>
        </div>
      </div>

      {activeProject ? (
        <>
          <div className="flex items-center gap-2 p-3 rounded-lg mb-4"
            style={{ background: "#EEF4FF", border: "1px solid #BFDBFE" }}>
            <div className="w-2 h-2 rounded-full bg-green-400 flex-shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold truncate" style={{ color: "#1E3A5F" }}>{activeProject.nombre}</p>
              <p className="text-[9px]" style={{ color: "#64748B" }}>{activeProject.direccion || "Sin dirección"}</p>
            </div>
          </div>
          <a href={`/dashboard/proyectos/${activeProject.id}/especialidades/electrico`}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold"
            style={{ background: "#2D6BE4", color: "white" }}>
            <FileText size={13} /> Ir al Proyecto <ChevronRight size={12} />
          </a>
        </>
      ) : (
        <>
          <p className="text-[12px] mb-4" style={{ color: "#64748B" }}>
            Selecciona un proyecto activo en el Sidebar para generar memorias técnicas desde las especialidades calculadas.
          </p>
          <a href="/dashboard/proyectos"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-[12px] font-semibold border transition-colors hover:bg-[#EEF4FF]"
            style={{ borderColor: "#2D6BE4", color: "#2D6BE4" }}>
            Seleccionar Proyecto <ChevronRight size={12} />
          </a>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// AnalizadorPDF — upload + llamada RAG
// ─────────────────────────────────────────────────────────────────────────────

type UploadState = { status: "idle" | "uploading" | "ready" | "error"; fileName?: string; documentId?: string; error?: string };
type RAGSource = { page: number; snippet: string; relevance: number };

function AnalizadorCard() {
  const [upload, setUpload] = useState<UploadState>({ status: "idle" });
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<{ text: string; sources: RAGSource[] } | null>(null);
  const [querying, setQuerying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpload({ status: "uploading" });
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/academia/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.success) {
        setUpload({ status: "ready", fileName: data.fileName, documentId: data.fileName });
      } else {
        setUpload({ status: "error", error: data.error });
      }
    } catch {
      setUpload({ status: "error", error: "Error al subir el archivo." });
    }
  };

  const askRAG = async () => {
    if (!query.trim() || !upload.documentId || querying) return;
    setQuerying(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/academia/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: upload.documentId, query }),
      });
      const data = await res.json();
      setAnswer({ text: data.answer, sources: data.sources ?? [] });
    } catch {
      setAnswer({ text: "Error al consultar el documento.", sources: [] });
    } finally {
      setQuerying(false);
    }
  };

  return (
    <div className="flex flex-col p-5" style={glass}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#D9770615", border: "1px solid #D9770630" }}>
          <Upload size={16} color="#D97706" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>Analizador de PDF</h3>
          <p className="text-[10px]" style={{ color: "#94A3B8" }}>Sube y consulta documentos técnicos</p>
        </div>
      </div>

      {/* Upload zone */}
      {upload.status === "idle" || upload.status === "error" ? (
        <button onClick={() => fileRef.current?.click()}
          className="w-full flex flex-col items-center justify-center gap-2 py-4 rounded-xl border-2 border-dashed mb-3 transition-colors hover:bg-amber-50"
          style={{ borderColor: "#FCD34D" }}>
          <Upload size={20} color="#D97706" />
          <span className="text-[11px] font-medium" style={{ color: "#92400E" }}>Seleccionar PDF o documento</span>
          <span className="text-[9px]" style={{ color: "#94A3B8" }}>PDF, DOCX, XLSX — máx. 10 MB</span>
        </button>
      ) : upload.status === "uploading" ? (
        <div className="flex items-center gap-2 p-3 rounded-xl mb-3" style={{ background: "#FEF3C7" }}>
          <Loader2 size={14} className="animate-spin" color="#D97706" />
          <span className="text-[11px]" style={{ color: "#92400E" }}>Subiendo documento...</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 p-3 rounded-xl mb-3" style={{ background: "#F0FDF4", border: "1px solid #BBF7D0" }}>
          <CheckCircle size={14} color="#16A34A" />
          <span className="text-[11px] font-medium truncate" style={{ color: "#14532D" }}>{upload.fileName}</span>
          <button onClick={() => { setUpload({ status: "idle" }); setAnswer(null); }}
            className="ml-auto text-[9px]" style={{ color: "#94A3B8" }}>Cambiar</button>
        </div>
      )}
      {upload.status === "error" && (
        <p className="text-[10px] mb-2" style={{ color: "#DC2626" }}>{upload.error}</p>
      )}

      <input ref={fileRef} type="file" accept=".pdf,.docx,.xlsx,.txt" className="hidden" onChange={handleFile} />

      {/* Query */}
      {upload.status === "ready" && (
        <>
          <div className="flex gap-2 mb-2">
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && askRAG()}
              placeholder="¿Qué quieres saber del documento?"
              className="flex-1 text-[11px] px-3 py-2 rounded-lg outline-none"
              style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#374151" }} />
            <button onClick={askRAG} disabled={querying || !query.trim()}
              className="px-3 rounded-lg transition-opacity disabled:opacity-40"
              style={{ background: "#D97706" }}>
              {querying ? <Loader2 size={13} className="animate-spin text-white" /> : <Search size={13} color="white" />}
            </button>
          </div>
          {answer && (
            <div className="rounded-lg p-3 text-[11px] leading-relaxed overflow-y-auto max-h-32"
              style={{ background: "#FFFBEB", border: "1px solid #FDE68A", color: "#713F12" }}>
              <p className="font-medium mb-1">{answer.text}</p>
              {answer.sources.map((s, i) => (
                <p key={i} className="text-[9px] mt-1" style={{ color: "#92400E" }}>
                  p.{s.page} — {s.snippet.slice(0, 80)}… ({Math.round(s.relevance * 100)}%)
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BibliotecaCard — RAG sobre biblioteca general
// ─────────────────────────────────────────────────────────────────────────────

const BIBLIOTECA_DOCS = [
  { id: "ric-n4", label: "RIC N°4 — Instalaciones Eléctricas" },
  { id: "ds-66", label: "DS N°66 — Instalaciones de Gas" },
  { id: "nch-2485", label: "NCh 2485 — Agua Potable" },
  { id: "nch-853", label: "NCh 853 — Habitabilidad Térmica" },
  { id: "oguc", label: "OGUC — Ord. General Urbanismo y Construcciones" },
];

function BibliotecaCard() {
  const [docId, setDocId] = useState(BIBLIOTECA_DOCS[0].id);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ text: string; sources: RAGSource[] } | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/academia/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId, query }),
      });
      const data = await res.json();
      setResult({ text: data.answer, sources: data.sources ?? [] });
    } catch {
      setResult({ text: "Error al consultar la biblioteca.", sources: [] });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col p-5" style={glass}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: "#16A34A15", border: "1px solid #16A34A30" }}>
          <Search size={16} color="#16A34A" />
        </div>
        <div>
          <h3 className="text-[13px] font-bold" style={{ color: "#1E3A5F" }}>Biblioteca Inteligente</h3>
          <p className="text-[10px]" style={{ color: "#94A3B8" }}>Consulta normativas con IA</p>
        </div>
      </div>

      <select value={docId} onChange={(e) => setDocId(e.target.value)}
        className="w-full text-[11px] px-3 py-2 rounded-lg mb-3 outline-none"
        style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#374151" }}>
        {BIBLIOTECA_DOCS.map((d) => (
          <option key={d.id} value={d.id}>{d.label}</option>
        ))}
      </select>

      <div className="flex gap-2 mb-3">
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Ej: Sección mínima conductor 2.5mm²..."
          className="flex-1 text-[11px] px-3 py-2 rounded-lg outline-none"
          style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", color: "#374151" }} />
        <button onClick={search} disabled={loading || !query.trim()}
          className="px-3 rounded-lg transition-opacity disabled:opacity-40"
          style={{ background: "#16A34A" }}>
          {loading ? <Loader2 size={13} className="animate-spin text-white" /> : <Search size={13} color="white" />}
        </button>
      </div>

      {result && (
        <div className="rounded-lg p-3 overflow-y-auto flex-1"
          style={{ background: "#F0FDF4", border: "1px solid #BBF7D0" }}>
          <p className="text-[11px] leading-relaxed font-medium mb-2" style={{ color: "#14532D" }}>{result.text}</p>
          {result.sources.map((s, i) => (
            <div key={i} className="flex items-start gap-1.5 mt-1.5">
              <Clock size={9} className="mt-0.5 flex-shrink-0" color="#16A34A" />
              <p className="text-[9px] leading-relaxed" style={{ color: "#166534" }}>
                Pág. {s.page} — {s.snippet.slice(0, 100)}…
                <span className="ml-1 font-bold">({Math.round(s.relevance * 100)}% relevancia)</span>
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function AcademiaIAPage() {
  return (
    <div className="flex flex-col min-h-full">

      {/* Page header */}
      <div className="flex items-center gap-4 px-6 py-5 flex-shrink-0 sticky top-0 z-10"
        style={{ background: "rgba(255,255,255,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid #E2E8F0" }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #7C3AED, #4F46E5)" }}>
          <Bot size={20} color="white" />
        </div>
        <div>
          <h1 className="text-[18px] font-bold leading-none" style={{ color: "#1E3A5F" }}>Academia IA</h1>
          <p className="text-[11px] mt-0.5" style={{ color: "#9CA3AF" }}>Tu asistente inteligente de ingeniería y construcción</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[10px] font-semibold px-3 py-1.5 rounded-full"
            style={{ background: "#EEF4FF", color: "#2D6BE4", border: "1px solid #BFDBFE" }}>
            Motor Groq · Llama 3 8B
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 space-y-5">

        {/* Fila 1 — Chats especializados */}
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#94A3B8" }}>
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
                "Pérdida presión Renouard GLP 15m cañería 3/4\"",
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
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#94A3B8" }}>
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
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#94A3B8" }}>
            Análisis Inteligente
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <ComingSoonCard
              title="Simulador de Evaluaciones"
              subtitle="Evalúa tu comprensión normativa"
              icon={GraduationCap}
              color="#7C3AED"
              description="Módulo de evaluaciones interactivas sobre RIC, OGUC, DS N°66 y NCh. Incluirá banco de preguntas con casos reales de ingeniería y retroalimentación normativa."
            />
            <AnalizadorCard />
            <BibliotecaCard />
          </div>
        </div>

        <div className="h-4" />
      </div>
    </div>
  );
}

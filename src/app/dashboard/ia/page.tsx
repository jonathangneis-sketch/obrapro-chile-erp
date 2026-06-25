"use client";

import React, { useState } from "react";
import {
  Sparkles, FileText, Zap, DollarSign, ShieldCheck, BookOpen,
  ChevronRight, Lock, Send, RotateCcw, Copy,
} from "lucide-react";

interface CopilotTool {
  id: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  title: string;
  desc: string;
  prompt: string;
  status: "available" | "beta" | "pronto";
  output?: string;
}

const TOOLS: CopilotTool[] = [
  {
    id: "memoria",
    icon: FileText,
    color: "#2D6BE4",
    bg: "rgba(45,107,228,0.08)",
    title: "Revisar Memoria de Cálculo",
    desc: "Analiza una memoria técnica de instalaciones y detecta inconsistencias, cálculos erróneos o incumplimientos normativos.",
    prompt: "Pega aquí la memoria de cálculo a revisar...",
    status: "available",
  },
  {
    id: "sec",
    icon: Zap,
    color: "#F59E0B",
    bg: "rgba(245,158,11,0.08)",
    title: "Detectar Infracciones SEC",
    desc: "Revisa un plano eléctrico o especificación y detecta potenciales infracciones al RIC / SEC antes de la inspección.",
    prompt: "Describe el sistema eléctrico o pega las especificaciones...",
    status: "available",
  },
  {
    id: "cubicaciones",
    icon: BookOpen,
    color: "#10B981",
    bg: "rgba(16,185,129,0.08)",
    title: "Generar Cubicaciones desde Plano",
    desc: "Genera una lista de cubicaciones preliminar a partir de la descripción de un plano arquitectónico o estructural.",
    prompt: "Describe el plano (dimensiones, distribución, materiales)...",
    status: "beta",
  },
  {
    id: "presupuesto",
    icon: DollarSign,
    color: "#8B5CF6",
    bg: "rgba(139,92,246,0.08)",
    title: "Auditar Presupuesto de Obra",
    desc: "Compara un presupuesto contra precios de mercado e identifica ítem sobrevaluados o faltantes típicos de proyectos similares.",
    prompt: "Pega o describe el presupuesto a auditar...",
    status: "beta",
  },
  {
    id: "ncr",
    icon: ShieldCheck,
    color: "#DC2626",
    bg: "rgba(239,68,68,0.08)",
    title: "Redactar Respuesta a NCR",
    desc: "Genera una respuesta técnica formal a una No Conformidad con acción correctiva, responsables y plazos sugeridos.",
    prompt: "Describe la no conformidad recibida...",
    status: "available",
  },
  {
    id: "dom",
    icon: FileText,
    color: "#475569",
    bg: "rgba(71,85,105,0.08)",
    title: "Checklist DOM",
    desc: "Genera un checklist de documentos requeridos para la presentación de un permiso de edificación ante la DOM.",
    prompt: "Describe el tipo de proyecto (uso, superficie, comuna)...",
    status: "pronto",
  },
];

const STATUS_LABEL: Record<CopilotTool["status"], string> = {
  available: "Disponible",
  beta: "Beta",
  pronto: "Próximamente",
};

const STATUS_BADGE: Record<CopilotTool["status"], { bg: string; color: string }> = {
  available: { bg: "rgba(16,185,129,0.1)", color: "#059669" },
  beta:      { bg: "rgba(245,158,11,0.1)", color: "#D97706" },
  pronto:    { bg: "rgba(100,116,139,0.1)", color: "#64748B" },
};

export default function IACopilotPage() {
  const [selected, setSelected] = useState<CopilotTool | null>(null);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRun = async () => {
    if (!input.trim() || !selected) return;
    setLoading(true);
    setOutput("");

    try {
      const res = await fetch("/api/ia/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolId: selected.id, input }),
      });

      if (!res.ok) throw new Error(await res.text());

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No stream");

      let result = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        result += decoder.decode(value, { stream: true });
        setOutput(result);
      }
    } catch {
      setOutput("Error al conectar con el copiloto. Verifica que el servidor de IA esté configurado.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
          <div style={{
            width: "38px", height: "38px", borderRadius: "11px",
            background: "linear-gradient(135deg, #2D6BE4 0%, #8B5CF6 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 16px rgba(45,107,228,0.28)",
          }}>
            <Sparkles size={18} color="#fff" />
          </div>
          <div>
            <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: 0, letterSpacing: "-0.02em" }}>
              IA ObraPro
            </h1>
            <p style={{ fontSize: "11px", fontWeight: 700, color: "#8B5CF6", margin: 0, letterSpacing: "0.06em", textTransform: "uppercase" }}>Copiloto de Ingeniería</p>
          </div>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "8px 0 0 50px", maxWidth: "600px", lineHeight: 1.6 }}>
          No es un chat genérico. Es un copiloto especializado en <strong style={{ color: "var(--text-primary)" }}>normativa chilena de construcción</strong> — RIC, RIDAA, OGUC, NCh433 — para asistir en revisión técnica, detección de errores y generación de documentos.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 1.3fr" : "1fr", gap: "24px", alignItems: "start" }}>
        {/* Grid de herramientas */}
        <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr" : "repeat(auto-fill, minmax(300px, 1fr))", gap: "14px" }}>
          {TOOLS.map(tool => {
            const isSelected = selected?.id === tool.id;
            return (
              <button
                key={tool.id}
                onClick={() => { if (tool.status !== "pronto") { setSelected(isSelected ? null : tool); setInput(""); setOutput(""); } }}
                style={{
                  textAlign: "left", cursor: tool.status === "pronto" ? "not-allowed" : "pointer",
                  background: isSelected ? `${tool.color}08` : "var(--bg-surface)",
                  border: `1px solid ${isSelected ? tool.color + "40" : "var(--border-subtle)"}`,
                  borderRadius: "13px", padding: "18px 20px",
                  transition: "all 0.15s", opacity: tool.status === "pronto" ? 0.55 : 1,
                  outline: "none",
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                  <div style={{ width: "38px", height: "38px", borderRadius: "10px", background: tool.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {tool.status === "pronto" ? <Lock size={17} color={tool.color} /> : <tool.icon size={17} color={tool.color} />}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                      <div style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>{tool.title}</div>
                      <span style={{ fontSize: "9px", fontWeight: 800, padding: "2px 7px", borderRadius: "4px", letterSpacing: "0.07em", ...STATUS_BADGE[tool.status] }}>
                        {STATUS_LABEL[tool.status]}
                      </span>
                    </div>
                    <p style={{ fontSize: "12px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>{tool.desc}</p>
                    {!selected && tool.status !== "pronto" && (
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "10px", color: tool.color, fontSize: "11.5px", fontWeight: 700 }}>
                        Usar herramienta <ChevronRight size={12} />
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Panel de trabajo */}
        {selected && (
          <div style={{ position: "sticky", top: "24px" }}>
            <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "14px", overflow: "hidden" }}>
              {/* Header tool */}
              <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--border-subtle)", background: selected.bg }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <selected.icon size={16} color={selected.color} />
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>{selected.title}</span>
                </div>
              </div>

              {/* Input */}
              <div style={{ padding: "18px 22px", borderBottom: "1px solid var(--border-subtle)" }}>
                <label style={{ display: "block", fontSize: "10.5px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "8px" }}>
                  Contexto / Información a analizar
                </label>
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder={selected.prompt}
                  style={{
                    width: "100%", minHeight: "140px", padding: "12px",
                    background: "var(--bg-base)", border: "1px solid var(--border-default)",
                    borderRadius: "8px", color: "var(--text-primary)", fontSize: "13px",
                    lineHeight: 1.6, resize: "vertical", outline: "none", boxSizing: "border-box",
                  }}
                />
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "12px" }}>
                  <button onClick={() => { setInput(""); setOutput(""); }}
                    style={{ display: "flex", alignItems: "center", gap: "6px", background: "transparent", color: "var(--text-muted)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "7px 14px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                    <RotateCcw size={13} /> Limpiar
                  </button>
                  <button onClick={handleRun} disabled={loading || !input.trim()}
                    style={{
                      display: "flex", alignItems: "center", gap: "7px",
                      background: loading ? "#94A3B8" : `linear-gradient(135deg, ${selected.color} 0%, #8B5CF6 100%)`,
                      color: "#fff", border: "none", borderRadius: "7px", padding: "8px 18px",
                      fontSize: "13px", fontWeight: 700, cursor: loading || !input.trim() ? "not-allowed" : "pointer",
                    }}>
                    {loading ? (
                      <>
                        <Sparkles size={14} style={{ animation: "spin 1s linear infinite" }} />
                        Analizando...
                      </>
                    ) : (
                      <>
                        <Send size={14} /> Analizar con IA
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Output */}
              {(output || loading) && (
                <div style={{ padding: "18px 22px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                      <Sparkles size={13} color="#8B5CF6" />
                      <span style={{ fontSize: "11px", fontWeight: 700, color: "#8B5CF6", textTransform: "uppercase", letterSpacing: "0.07em" }}>
                        {loading ? "Generando análisis..." : "Resultado IA ObraPro"}
                      </span>
                    </div>
                    {output && !loading && (
                      <button onClick={handleCopy}
                        style={{ display: "flex", alignItems: "center", gap: "5px", background: "transparent", border: "1px solid var(--border-default)", borderRadius: "5px", padding: "4px 10px", fontSize: "11px", fontWeight: 600, cursor: "pointer", color: "var(--text-secondary)" }}>
                        <Copy size={11} /> {copied ? "Copiado" : "Copiar"}
                      </button>
                    )}
                  </div>
                  <div style={{
                    background: "var(--bg-base)", border: "1px solid var(--border-subtle)",
                    borderRadius: "8px", padding: "16px", fontSize: "13px",
                    color: "var(--text-primary)", lineHeight: 1.7, minHeight: "100px",
                    whiteSpace: "pre-wrap", fontFamily: "inherit",
                  }}>
                    {loading && !output ? (
                      <span style={{ color: "var(--text-muted)" }}>Procesando con los modelos de IA...</span>
                    ) : output}
                  </div>
                  <p style={{ fontSize: "10.5px", color: "var(--text-muted)", margin: "10px 0 0", lineHeight: 1.5 }}>
                    <strong>Aviso:</strong> Este análisis es de apoyo técnico. Siempre verifica con la normativa vigente y un profesional habilitado antes de presentar a la DOM o la SEC.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!selected && (
        <div style={{ marginTop: "32px", padding: "20px 24px", background: "rgba(139,92,246,0.05)", border: "1px solid rgba(139,92,246,0.2)", borderRadius: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
            <Sparkles size={14} color="#8B5CF6" />
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#8B5CF6", textTransform: "uppercase", letterSpacing: "0.07em" }}>¿Qué es el Copiloto vs. un Chat IA?</span>
          </div>
          <p style={{ fontSize: "12.5px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
            Un chat genérico (ChatGPT, Claude) no conoce el RIC, RIDAA, OGUC ni las tablas de la SEC. El Copiloto de ObraPro tiene contexto normativo chileno preconfigurado — cada herramienta tiene un sistema de instrucciones especializado que garantiza respuestas relevantes para proyectos de construcción e ingeniería en Chile.
          </p>
        </div>
      )}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

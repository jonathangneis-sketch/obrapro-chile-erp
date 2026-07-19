"use client";

import React, { useState } from "react";
import { Send, Loader2 } from "lucide-react";

// Centro de Operaciones — card "Academia IA"

const TABS = ["Tutor IA", "Chat Técnico", "Chat Normativo"] as const;
type Tab = (typeof TABS)[number];

const SUGGESTIONS = [
  { icon: "📊", text: "Generar APU de Sobrecimiento" },
  { icon: "📖", text: "Revisar Normativa OGUC" },
  { icon: "📋", text: "Crear Informe de Avance" },
  { icon: "🔩", text: "Resolver Ejercicio de Hormigón" },
];

type Message = { role: "user" | "ai"; text: string };

export function AcademiaIA() {
  const [tab, setTab] = useState<Tab>("Tutor IA");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  const send = async (prompt: string) => {
    if (!prompt.trim() || loading) return;
    const userMsg = prompt.trim();
    setMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: userMsg,
          contexto:
            "Proyecto: Casa Social 56.97 m², SERVIU Metropolitano, San Bernardo Santiago.",
        }),
      });
      const data = await res.json();
      const reply = data.respuesta || data.error || "Sin respuesta.";
      setMessages((prev) => [...prev, { role: "ai", text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Error al conectar con la IA. Intenta de nuevo." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div
        className="flex mb-3 rounded-lg p-0.5"
        style={{ background: "#F1F5F9" }}
      >
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 py-1.5 rounded-md text-[10px] font-semibold transition-all"
            style={
              tab === t
                ? {
                    background: "white",
                    color: "#1E3A5F",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
                  }
                : { color: "#94A3B8" }
            }
          >
            {t}
          </button>
        ))}
      </div>

      {/* Chat area or suggestions */}
      <div className="flex-1 overflow-y-auto min-h-0 mb-3">
        {messages.length === 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s.text}
                onClick={() => send(s.text)}
                className="flex items-start gap-2 p-2.5 rounded-lg text-left transition-colors hover:bg-[#EEF4FF]"
                style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}
              >
                <span className="text-[14px] flex-shrink-0 mt-0.5">
                  {s.icon}
                </span>
                <span
                  className="text-[10px] font-medium leading-snug"
                  style={{ color: "#374151" }}
                >
                  {s.text}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5 pr-1">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className="max-w-[85%] px-3 py-2 rounded-xl text-[11px] leading-relaxed"
                  style={
                    msg.role === "user"
                      ? {
                          background: "#2D6BE4",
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
                  {msg.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div
                  className="px-3 py-2 rounded-xl flex items-center gap-2"
                  style={{ background: "#F1F5F9" }}
                >
                  <Loader2
                    size={12}
                    className="animate-spin"
                    style={{ color: "#2D6BE4" }}
                  />
                  <span className="text-[10px]" style={{ color: "#94A3B8" }}>
                    Procesando...
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Input */}
      <div
        className="flex items-center gap-2 rounded-xl px-3 py-2"
        style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder="Escribe tu consulta..."
          className="flex-1 bg-transparent text-[12px] outline-none"
          style={{ color: "#374151" }}
        />
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-opacity disabled:opacity-40"
          style={{ background: "#2D6BE4" }}
        >
          {loading ? (
            <Loader2 size={13} className="animate-spin text-white" />
          ) : (
            <Send size={13} color="white" />
          )}
        </button>
      </div>
    </div>
  );
}

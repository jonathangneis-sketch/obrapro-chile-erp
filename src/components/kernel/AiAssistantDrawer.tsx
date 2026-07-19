"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  X,
  ShieldAlert,
  Cpu,
  BookOpen,
  Send,
  Lock,
  Eye,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const CHIPS = [
  { label: "SEC - Eléctrico", code: "RIC" },
  { label: "RIDAA - Sanitario", code: "RIDAA" },
  { label: "OGUC", code: "OGUC" },
  { label: "NCh 853 - Térmico", code: "NCh" },
  { label: "Presupuestos", code: "BOM" },
  { label: "Cubicaciones", code: "QTO" },
];

export default function AiAssistantDrawer({
  isOpen,
  onClose,
}: AiAssistantDrawerProps) {
  const [query, setQuery] = useState("");

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[90]"
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="fixed top-0 right-0 bottom-0 w-full sm:w-[450px] z-[100] flex flex-col border-l shadow-2xl"
            style={{
              background: "var(--bg-base)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between p-5 border-b"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border"
                    style={{
                      background: "var(--bg-elevated)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <Bot size={20} className="text-indigo-500" />
                  </div>
                  <div
                    className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2"
                    style={{ borderColor: "var(--bg-base)" }}
                  />
                </div>
                <div>
                  <h3
                    className="text-sm font-black uppercase tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Academia IA
                  </h3>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">
                    Ingeniero Asistente
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg transition-all hover:bg-black/5"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar">
              {/* RAG & Security Disclaimer */}
              <div className="p-4 rounded-2xl border bg-indigo-500/5 border-indigo-500/20 space-y-3">
                <div className="flex items-center gap-2 text-indigo-500">
                  <Cpu size={14} />
                  <span className="text-[10px] font-black uppercase tracking-widest">
                    Motor RAG Activo
                  </span>
                </div>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Conectado a la base de conocimiento vectorial (Pinecone).
                  Respuestas fundamentadas en normativa chilena vigente y
                  documentos técnicos del portafolio.
                </p>
                <div className="flex gap-4 pt-2 border-t border-indigo-500/10">
                  <div
                    className="flex items-center gap-1.5"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Lock size={10} />{" "}
                    <span className="text-[8px] font-bold uppercase">
                      Cifrado E2E
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-orange-500">
                    <Eye size={10} />{" "}
                    <span className="text-[8px] font-bold uppercase">
                      Human-in-the-loop
                    </span>
                  </div>
                </div>
              </div>

              {/* Chat Placeholder (Empty State) */}
              <div className="text-center py-6 space-y-2">
                <h2
                  className="text-xl font-black tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  ¿En qué puedo ayudarte hoy?
                </h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Consulta proyectos, planos o alertas normativas.
                </p>
              </div>

              {/* Quick Action Chips */}
              <div className="grid grid-cols-2 gap-3">
                {CHIPS.map((chip, i) => (
                  <button
                    key={i}
                    className="flex justify-between items-center p-3 rounded-xl border transition-all hover:border-indigo-500 group text-left"
                    style={{
                      background: "var(--bg-elevated)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <BookOpen
                        size={12}
                        style={{ color: "var(--text-muted)" }}
                        className="flex-shrink-0"
                      />
                      <span
                        className="text-[10px] font-bold truncate"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {chip.label}
                      </span>
                    </div>
                    <ChevronRight
                      size={12}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-indigo-500 flex-shrink-0"
                    />
                  </button>
                ))}
              </div>

              {/* Human in the loop warning */}
              <div className="mt-8 p-3 rounded-xl flex items-start gap-3 bg-orange-500/10 border border-orange-500/20 text-orange-500">
                <ShieldAlert size={14} className="flex-shrink-0 mt-0.5" />
                <p className="text-[9px] font-bold uppercase tracking-wide leading-relaxed">
                  Aviso: La IA es una herramienta de apoyo. Los cálculos
                  críticos y validaciones normativas deben ser verificados por
                  un ingeniero responsable antes de su ejecución en terreno.
                </p>
              </div>
            </div>

            {/* Input Footer */}
            <div
              className="p-5 border-t"
              style={{
                borderColor: "var(--border-subtle)",
                background: "var(--bg-elevated)",
              }}
            >
              <div className="relative">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Escribe tu consulta técnica..."
                  className="w-full bg-transparent border rounded-2xl py-3.5 pl-4 pr-12 text-sm outline-none transition-all focus:border-indigo-500"
                  style={{
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  className={cn(
                    "absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center transition-all",
                    query.length > 0
                      ? "bg-indigo-500 text-white"
                      : "bg-black/5 text-[var(--text-muted)]",
                  )}
                  style={
                    query.length === 0
                      ? {
                          background: "var(--bg-subtle)",
                          color: "var(--text-muted)",
                        }
                      : {}
                  }
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Send,
  User,
  BrainCircuit,
  Bot,
  Sparkles,
  X,
  Minimize2,
  Maximize2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface CourseTutorProps {
  courseName: string;
  onClose?: () => void;
  className?: string; // Permite sobreescribir estilos desde el componente padre
}

export default function CourseTutor({
  courseName,
  onClose,
  className,
}: CourseTutorProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `¡Hola! Soy tu tutor especializado en **${courseName}**. ¿En qué puedo ayudarte hoy con la materia?`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg = input.trim();
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setInput("");
    setIsTyping(true);

    // Simulating AI response logic based on course context
    setTimeout(() => {
      let aiResponse = "";
      if (userMsg.toLowerCase().includes("ridda")) {
        aiResponse =
          "La norma RIDDA (Reglamento de Instalaciones Domiciliarias de Agua Potable y de Alcantarillado) es fundamental en este curso. Define diámetros mínimos, pendientes y materiales autorizados. ¿Te gustaría que revisemos un artículo específico?";
      } else if (
        userMsg.toLowerCase().includes("examen") ||
        userMsg.toLowerCase().includes("prueba")
      ) {
        aiResponse =
          "¡Entiendo el estrés! Respira profundo. Para el examen de **" +
          courseName +
          "**, te recomiendo enfocarte en los cálculos de la Unidad 1 y las normativas legales de la Unidad 2. ¿Quieres que hagamos un simulacro de 3 preguntas?";
      } else {
        aiResponse =
          "Excelente pregunta sobre **" +
          courseName +
          "**. Desde un punto de vista técnico, esto se relaciona directamente con los estándares de ingeniería chilena. ¿Necesitas que profundice en algún concepto técnico o que te muestre un ejemplo de cálculo?";
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: aiResponse },
      ]);
      setIsTyping(false);
    }, 1500);
  };

  return (
    <div
      className={`flex flex-col h-[600px] bg-[var(--bg-surface)] rounded-[2.5rem] border border-[var(--border-subtle)] shadow-premium overflow-auto${className ? ` ${className}` : ""}`}
    >
      {/* Tutor Header */}
      <div className="px-8 py-6 bg-gradient-to-r from-engineering-navy to-slate-900 text-white flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface)]/10 flex items-center justify-center backdrop-blur-md">
            <BrainCircuit size={20} className="text-white" />
          </div>
          <div>
            <h3 className="text-sm font-black uppercase tracking-tight">
              EstudiA IA Tutor
            </h3>
            <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">
              Especialista en {courseName}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-2 hover:bg-[var(--bg-surface)]/10 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Chat Area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-8 space-y-6 bg-[var(--bg-base)]/30 custom-scrollbar"
      >
        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "flex items-start gap-4 max-w-[85%]",
              msg.role === "user" ? "ml-auto flex-row-reverse" : "",
            )}
          >
            <div
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-sm",
                msg.role === "user"
                  ? "bg-engineering-navy text-white"
                  : "bg-[var(--bg-surface)] text-engineering-red border border-[var(--border-subtle)]",
              )}
            >
              {msg.role === "user" ? <User size={16} /> : <Bot size={16} />}
            </div>
            <div
              className={cn(
                "p-5 rounded-2xl text-[11px] font-bold leading-relaxed uppercase shadow-sm",
                msg.role === "user"
                  ? "bg-engineering-navy text-white rounded-tr-none"
                  : "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-tl-none",
              )}
            >
              {msg.content}
            </div>
          </motion.div>
        ))}
        {isTyping && (
          <div className="flex items-center gap-2 text-[var(--text-secondary)] ml-12">
            <span className="w-1 h-1 bg-[var(--bg-elevated)] rounded-full animate-bounce" />
            <span className="w-1 h-1 bg-[var(--bg-elevated)] rounded-full animate-bounce [animation-delay:0.2s]" />
            <span className="w-1 h-1 bg-[var(--bg-elevated)] rounded-full animate-bounce [animation-delay:0.4s]" />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)]">
        <div className="relative group">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Escribe tu duda técnica aquí..."
            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl py-4 pl-6 pr-14 text-xs font-bold text-engineering-navy outline-none focus:border-engineering-red focus:bg-[var(--bg-surface)] transition-all shadow-inner"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 bg-engineering-red text-white rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100"
          >
            <Send size={18} />
          </button>
        </div>
        <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest text-center mt-4">
          Potenciado por Gemini 1.5 Pro • Motor IA ObraPro Chile
        </p>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { Hammer, ArrowLeft, Clock } from "lucide-react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

export default function PlaceholderPage({
  title,
  description = "Este módulo está en proceso de construcción por nuestro equipo de ingeniería. Estará disponible muy pronto.",
}: PlaceholderPageProps) {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] w-full p-6 text-center animate-in fade-in zoom-in-95 duration-500">
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="w-20 h-20 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl flex items-center justify-center mb-6 shadow-sm"
      >
        <Hammer className="text-[var(--text-muted)] opacity-50" size={32} />
      </motion.div>
      
      <motion.h1 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-3"
      >
        {title}
      </motion.h1>
      
      <motion.p 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-[14px] text-[var(--text-secondary)] max-w-[400px] mb-8 leading-relaxed"
      >
        {description}
      </motion.p>
      
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="flex gap-4"
      >
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-medium transition-all"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
          }}
        >
          <ArrowLeft size={16} />
          Volver atrás
        </button>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-16 flex items-center gap-2 text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-widest"
      >
        <Clock size={12} />
        <span>Próxima Actualización</span>
      </motion.div>
    </div>
  );
}

"use client";

import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";

export function ImportProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Simulamos un progreso para dar feedback visual,
    // ya que Firestore no da un event emitter exacto para writeBatch.
    // Esto es puramente estético hasta que el import termine.
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return 95; // Se queda en 95% hasta que termine realmente
        return prev + 5;
      });
    }, 200);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center p-10 space-y-6">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
        className="flex items-center justify-center rounded-2xl"
        style={{ width: 64, height: 64, background: "rgba(45,107,228,0.1)" }}
      >
        <Loader2 size={28} style={{ color: "var(--primary)" }} />
      </motion.div>

      <div className="text-center space-y-1.5 w-full max-w-md">
        <h3
          className="font-semibold text-base"
          style={{ color: "var(--text-primary)" }}
        >
          Importando recursos al catálogo…
        </h3>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Validando y escribiendo en la base de datos de forma segura. Por favor
          no cierres esta ventana.
        </p>

        <div
          className="h-1.5 w-full rounded-full overflow-hidden mt-5"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <motion.div
            className="h-full rounded-full"
            style={{ background: "var(--primary)" }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          />
        </div>
        <p
          className="text-xs pt-1"
          style={{
            color: "var(--text-muted)",
            fontFamily: "JetBrains Mono, monospace",
          }}
        >
          {progress}%
        </p>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect } from "react";
import {
  useTheme,
  type ThemeId,
  type ThemeDefinition,
} from "@/contexts/ThemeContext";
import { Palette, Check, X, Monitor } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function ThemeSelector({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { themes, themeDefinition, setTheme } = useTheme();

  useEffect(() => {
    if (!isOpen) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tema de color"
      className="fixed inset-0 z-[200] flex items-center justify-center p-6"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_50%,transparent)]"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-xl overflow-hidden relative z-10 border"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-6 border-b"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-4">
            <div
              className="w-8 h-8 flex items-center justify-center border"
              style={{
                borderColor: "var(--border-default)",
                color: "var(--text-primary)",
              }}
            >
              <Palette size={16} />
            </div>
            <div>
              <h2
                className="text-cuerpo font-semibold"
                style={{ color: "var(--text-primary)" }}
              >
                Tema Visual
              </h2>
              <p
                className="text-caption mt-2"
                style={{ color: "var(--text-muted)" }}
              >
                Elige la apariencia de la plataforma
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 transition-colors"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.color = "var(--text-primary)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.color = "var(--text-muted)")
            }
          >
            <X size={16} />
          </button>
        </div>

        {/* Temas */}
        <div className="p-6">
          <p
            className="text-caption uppercase tracking-wider mb-4 flex items-center gap-2"
            style={{ color: "var(--text-muted)" }}
          >
            <Monitor size={12} /> Temas disponibles
          </p>
          <div className="grid grid-cols-2 gap-4">
            {themes.map((t: ThemeDefinition) => {
              const isActive = themeDefinition.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id as ThemeId)}
                  className={cn(
                    "flex items-center gap-4 p-4 border text-left transition-colors",
                    !isActive && "hover:border-[var(--border-strong)]",
                  )}
                  aria-pressed={isActive}
                  style={{
                    background: "var(--bg-elevated)",
                    borderColor: isActive
                      ? "var(--text-primary)"
                      : "var(--border-default)",
                  }}
                >
                  {/* Swatch */}
                  <div
                    className="w-10 h-10 shrink-0 border overflow-hidden"
                    style={{
                      borderColor: "var(--border-subtle)",
                      backgroundColor: t.preview.bg,
                    }}
                  >
                    <div
                      className="w-full h-1/2"
                      style={{ backgroundColor: t.preview.primary }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-caption font-medium leading-tight truncate"
                      style={{
                        color: isActive
                          ? "var(--text-primary)"
                          : "var(--text-secondary)",
                      }}
                    >
                      {t.name}
                    </p>
                    <div className="flex gap-2 mt-2">
                      <div
                        className="w-2.5 h-2.5"
                        style={{ backgroundColor: t.preview.primary }}
                      />
                      <div
                        className="w-2.5 h-2.5"
                        style={{ backgroundColor: t.preview.accent }}
                      />
                    </div>
                  </div>
                  {isActive && (
                    <Check
                      size={14}
                      style={{ color: "var(--text-primary)" }}
                      className="shrink-0"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-6 pb-6">
          <p
            className="text-caption text-center"
            style={{ color: "var(--text-muted)" }}
          >
            Preferencia guardada automáticamente · ObraPro Chile
          </p>
        </div>
      </motion.div>
    </div>
  );
}

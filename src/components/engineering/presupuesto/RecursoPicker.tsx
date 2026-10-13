"use client";

import React, { useState, useEffect } from "react";
import { Search, X, Package, Database, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import type { Resource, ResourceCategory } from "@/types/apu";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface RecursoPickerProps {
  categoria: ResourceCategory;
  onSelect: (recurso: Resource) => void;
  onClose: () => void;
}

function fmt(n: number): string {
  return "$ " + n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
}

export default function RecursoPicker({
  categoria,
  onSelect,
  onClose,
}: RecursoPickerProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchResources = async () => {
      if (!user) return;
      setLoading(true);
      try {
        const idToken = await user.getIdToken();
        const res = await fetch(`/api/resources?status=active`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (res.ok) {
          const data: Resource[] = await res.json();
          if (active) {
            setResources(data.filter((r) => r.categoria === categoria));
          }
        } else {
          toast.error("Error al cargar el catálogo de recursos.");
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchResources();
    return () => {
      active = false;
    };
  }, [user, categoria]);

  const resultados = resources
    .filter(
      (r) =>
        r.descripcion.toLowerCase().includes(query.toLowerCase()) ||
        r.codigo.toLowerCase().includes(query.toLowerCase()),
    )
    .slice(0, 30); // Limitar a 30 resultados para rendimiento visual

  const titulo =
    categoria === "MATERIAL"
      ? "Materiales"
      : categoria === "MANO_OBRA"
        ? "Mano de Obra"
        : "Equipos / Herramientas";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      style={{ background: "rgba(30,58,95,0.55)", backdropFilter: "blur(6px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        style={{
          background: "var(--bg-surface, #fff)",
          borderRadius: 16,
          border: "1px solid rgba(226,232,240,0.8)",
          boxShadow: "0 24px 64px rgba(30,58,95,0.18)",
          width: "100%",
          maxWidth: 600,
          maxHeight: "min(82vh, 90dvh)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "18px 24px",
            borderBottom: "1px solid rgba(226,232,240,0.8)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            background: "rgba(45,107,228,0.04)",
          }}
        >
          <div
            style={{
              padding: 8,
              background: "rgba(45,107,228,0.12)",
              borderRadius: 10,
              flexShrink: 0,
            }}
          >
            <Database size={16} color="#2D6BE4" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: "var(--text-primary, #111827)",
                margin: 0,
                letterSpacing: "-0.01em",
              }}
            >
              Importar {titulo} del Catálogo
            </p>
            <p
              style={{
                fontSize: 10,
                color: "#9CA3AF",
                margin: 0,
                marginTop: 1,
              }}
            >
              Selecciona un recurso desde tu base de datos centralizada
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              padding: 6,
              color: "#9CA3AF",
              background: "none",
              border: "none",
              cursor: "pointer",
              borderRadius: 8,
              flexShrink: 0,
              minWidth: 36,
              minHeight: 36,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            title="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Buscador */}
        <div
          style={{
            padding: "12px 24px",
            borderBottom: "1px solid rgba(226,232,240,0.5)",
          }}
        >
          <div style={{ position: "relative" }}>
            <Search
              size={13}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#9CA3AF",
                pointerEvents: "none",
              }}
            />
            <input
              autoFocus
              placeholder="Buscar por descripción o código..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 10px 9px 32px",
                fontSize: 13,
                border: "1px solid rgba(226,232,240,0.9)",
                borderRadius: 8,
                outline: "none",
                color: "var(--text-primary, #111827)",
                background: "#FAFAFA",
                boxSizing: "border-box",
                fontFamily: "DM Sans, sans-serif",
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = "#2D6BE4";
                e.currentTarget.style.background = "#fff";
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = "rgba(226,232,240,0.9)";
                e.currentTarget.style.background = "#FAFAFA";
              }}
            />
          </div>
          {!query && (
            <p
              style={{ fontSize: 10, color: "#9CA3AF", margin: "6px 0 0 2px" }}
            >
              Mostrando {Math.min(resultados.length, 30)} recursos de{" "}
              {resources.length}
            </p>
          )}
        </div>

        {/* Resultados */}
        <div style={{ flex: 1, overflowY: "auto", minHeight: 250 }}>
          {loading ? (
            <div
              style={{
                padding: 32,
                textAlign: "center",
                color: "#9CA3AF",
                fontSize: 13,
              }}
            >
              Cargando recursos...
            </div>
          ) : resultados.length === 0 ? (
            <div
              style={{
                padding: 32,
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Package size={24} color="#D1D5DB" />
              <p style={{ fontSize: 13, color: "#9CA3AF", margin: 0 }}>
                Sin resultados para &ldquo;{query}&rdquo;
              </p>
            </div>
          ) : (
            <ul style={{ margin: 0, padding: "4px 0", listStyle: "none" }}>
              {resultados.map((res) => {
                return (
                  <li key={res.id}>
                    <button
                      onClick={() => {
                        onSelect(res);
                        onClose();
                      }}
                      style={{
                        width: "100%",
                        padding: "10px 24px",
                        textAlign: "left",
                        background: "none",
                        border: "none",
                        borderBottom: "1px solid rgba(226,232,240,0.4)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        transition: "background 0.1s",
                      }}
                      onMouseEnter={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "rgba(45,107,228,0.05)";
                      }}
                      onMouseLeave={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "none";
                      }}
                    >
                      {/* Código */}
                      <div style={{ flexShrink: 0, width: 70 }}>
                        <span
                          style={{
                            fontSize: 9.5,
                            fontWeight: 800,
                            color: "#64748B",
                            background: "#F1F5F9",
                            padding: "3px 6px",
                            borderRadius: 4,
                            fontFamily: "JetBrains Mono, monospace",
                            display: "block",
                            textAlign: "center",
                            whiteSpace: "nowrap",
                            border: "1px solid #E2E8F0",
                          }}
                        >
                          {res.codigo}
                        </span>
                      </div>

                      {/* Descripción */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: "var(--text-primary, #111827)",
                            margin: 0,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {res.descripcion}
                        </p>
                      </div>

                      {/* Precio + unidad */}
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <p
                          style={{
                            fontSize: 13,
                            fontWeight: 800,
                            color: "#16A34A",
                            margin: 0,
                            fontFamily: "JetBrains Mono, monospace",
                          }}
                        >
                          {fmt(res.precioBase)}
                        </p>
                        <p
                          style={{ fontSize: 10, color: "#9CA3AF", margin: 0 }}
                        >
                          / {res.unidad}
                        </p>
                      </div>

                      <ChevronRight
                        size={14}
                        color="#D1D5DB"
                        style={{ flexShrink: 0 }}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "10px 24px",
            borderTop: "1px solid rgba(226,232,240,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            background: "#FAFAFA",
          }}
        >
          <button
            onClick={onClose}
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#6B7280",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 8px",
            }}
          >
            Cancelar
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

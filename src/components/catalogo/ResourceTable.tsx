"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Resource } from "@/types/apu";
import {
  Edit2,
  PackageOpen,
  ArchiveRestore,
  Trash2,
  AlertTriangle,
  X,
} from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";
import { toast } from "sonner";

interface ResourceTableProps {
  resources: Resource[];
  loading: boolean;
  onEdit: (resource: Resource) => void;
  onRefresh: () => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; color: string }> = {
  MATERIAL: { bg: "rgba(245,158,11,0.12)", color: "#d97706" },
  MANO_OBRA: { bg: "rgba(16,185,129,0.12)", color: "#059669" },
  EQUIPO: { bg: "rgba(45,107,228,0.12)", color: "var(--primary)" },
  SUBCONTRATO: { bg: "rgba(139,92,246,0.12)", color: "#7c3aed" },
};

export default function ResourceTable({
  resources,
  loading,
  onEdit,
  onRefresh,
}: ResourceTableProps) {
  const getAuthToken = useAuthToken();
  const [pending, setPending] = useState<Resource | null>(null);
  const [confirming, setConfirming] = useState(false);

  const requestToggleStatus = (resource: Resource) => setPending(resource);

  const confirmToggleStatus = async () => {
    if (!pending) return;
    setConfirming(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/resources/${pending.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: pending.activo ? "deactivate" : "activate",
        }),
      });
      if (res.ok) {
        toast.success(
          pending.activo ? "Recurso archivado" : "Recurso reactivado",
          {
            description: pending.descripcion,
          },
        );
        onRefresh();
      } else {
        toast.error("No se pudo actualizar el estado del recurso.");
      }
    } catch {
      toast.error("Error de red. Verifica tu conexión.");
    } finally {
      setConfirming(false);
      setPending(null);
    }
  };

  if (loading) {
    return (
      <div
        className="p-8 text-center animate-pulse"
        style={{ color: "var(--text-secondary)" }}
      >
        Cargando catálogo...
      </div>
    );
  }

  if (resources.length === 0) {
    return (
      <div
        className="p-12 text-center flex flex-col items-center justify-center"
        style={{ color: "var(--text-secondary)" }}
      >
        <PackageOpen
          className="w-12 h-12 mb-3"
          style={{ color: "var(--border-default)" }}
        />
        <p
          className="text-lg font-medium"
          style={{ color: "var(--text-primary)" }}
        >
          No hay recursos
        </p>
        <p className="text-sm">No se encontraron recursos en esta vista.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm text-left">
        <thead
          className="font-medium"
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-secondary)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <tr>
            <th className="px-4 py-3">Código</th>
            <th className="px-4 py-3">Descripción</th>
            <th className="px-4 py-3">Categoría</th>
            <th className="px-4 py-3 text-right">Precio Base</th>
            <th className="px-4 py-3 text-center">Unidad</th>
            <th className="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {resources.map((res, idx) => (
              <motion.tr
                key={res.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: 0.15,
                  delay: Math.min(idx, 20) * 0.012,
                }}
                className="transition-colors"
                style={{ borderBottom: "1px solid var(--border-subtle)" }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "var(--bg-elevated)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <td
                  className="px-4 py-3 font-mono text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  {res.codigo}
                </td>
                <td className="px-4 py-3">
                  <p
                    className="font-medium"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {res.descripcion}
                  </p>
                  {res.proveedor && (
                    <p
                      className="text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Prov: {res.proveedor}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className="px-2 py-1 rounded-full text-xs font-medium"
                    style={{
                      background:
                        CATEGORY_COLORS[res.categoria]?.bg ??
                        "var(--bg-elevated)",
                      color:
                        CATEGORY_COLORS[res.categoria]?.color ??
                        "var(--text-secondary)",
                    }}
                  >
                    {res.categoria.replace("_", " ")}
                  </span>
                </td>
                <td
                  className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums"
                  style={{ color: "var(--text-primary)" }}
                >
                  {res.moneda === "CLP" ? "$" : ""}
                  {res.precioBase.toLocaleString()}
                  {res.moneda === "UF" ? " UF" : ""}
                </td>
                <td
                  className="px-4 py-3 text-center"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {res.unidad}
                </td>
                <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  <button
                    onClick={() => onEdit(res)}
                    className="p-1.5 rounded transition-colors"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = "var(--primary)";
                      e.currentTarget.style.background = "rgba(45,107,228,0.1)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = "var(--text-muted)";
                      e.currentTarget.style.background = "transparent";
                    }}
                    title="Editar Recurso"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => requestToggleStatus(res)}
                    className="p-1.5 rounded transition-colors"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = res.activo
                        ? "#ef4444"
                        : "#10b981";
                      e.currentTarget.style.background = res.activo
                        ? "rgba(239,68,68,0.1)"
                        : "rgba(16,185,129,0.1)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = "var(--text-muted)";
                      e.currentTarget.style.background = "transparent";
                    }}
                    title={res.activo ? "Archivar (Soft Delete)" : "Reactivar"}
                  >
                    {res.activo ? (
                      <Trash2 className="w-4 h-4" />
                    ) : (
                      <ArchiveRestore className="w-4 h-4" />
                    )}
                  </button>
                </td>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>

      <AnimatePresence>
        {pending && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{
              background: "rgba(0,0,0,0.5)",
              backdropFilter: "blur(4px)",
            }}
            onClick={() => !confirming && setPending(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.175, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl overflow-hidden"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
              }}
            >
              <div className="p-5 flex items-start gap-3">
                <div
                  className="flex items-center justify-center rounded-xl shrink-0"
                  style={{
                    width: 40,
                    height: 40,
                    background: pending.activo
                      ? "rgba(239,68,68,0.1)"
                      : "rgba(16,185,129,0.1)",
                  }}
                >
                  <AlertTriangle
                    size={18}
                    style={{ color: pending.activo ? "#ef4444" : "#10b981" }}
                  />
                </div>
                <div className="flex-1 min-w-0 break-words">
                  <h3
                    className="font-semibold text-sm"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {pending.activo
                      ? "¿Archivar este recurso?"
                      : "¿Reactivar este recurso?"}
                  </h3>
                  <p
                    className="text-xs mt-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {pending.descripcion}{" "}
                    <span style={{ color: "var(--text-muted)" }}>
                      ({pending.codigo})
                    </span>
                  </p>
                  {pending.activo && (
                    <p
                      className="text-xs mt-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      No se borra: queda disponible para reactivar cuando
                      quieras.
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setPending(null)}
                  className="p-2 rounded-full shrink-0"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={16} />
                </button>
              </div>
              <div
                className="p-4 flex flex-wrap gap-2.5 justify-end"
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  background: "var(--bg-elevated)",
                }}
              >
                <button
                  onClick={() => setPending(null)}
                  disabled={confirming}
                  className="px-3.5 py-2 text-sm font-medium rounded-lg transition-colors"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmToggleStatus}
                  disabled={confirming}
                  className="px-3.5 py-2 text-sm font-semibold rounded-lg transition-opacity disabled:opacity-60"
                  style={{
                    background: pending.activo ? "#ef4444" : "#10b981",
                    color: "#fff",
                  }}
                >
                  {confirming
                    ? "Procesando..."
                    : pending.activo
                      ? "Archivar"
                      : "Reactivar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

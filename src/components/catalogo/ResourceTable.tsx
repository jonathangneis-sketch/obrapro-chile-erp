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
} from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";
import { toast } from "sonner";
import { formatPrecioRecurso } from "@/lib/formato";
import { B2BButton, B2BModal } from "@/components/b2b";

interface ResourceTableProps {
  resources: Resource[];
  loading: boolean;
  onEdit: (resource: Resource) => void;
  onRefresh: () => void;
  /** El rol no puede modificar el catálogo: acciones deshabilitadas. */
  soloLectura?: boolean;
}

// Las categorías se distinguen por su rótulo, no por color (diseño calmado,
// 30-dic-2026): el color queda para los estados que piden atención.
const CATEGORIA_NEUTRA = { bg: "var(--bg-elevated)", color: "var(--text-secondary)" };
const CATEGORY_COLORS: Record<string, { bg: string; color: string }> = {
  MATERIAL: CATEGORIA_NEUTRA,
  MANO_OBRA: CATEGORIA_NEUTRA,
  EQUIPO: CATEGORIA_NEUTRA,
  SUBCONTRATO: CATEGORIA_NEUTRA,
};

export default function ResourceTable({
  resources,
  loading,
  onEdit,
  onRefresh,
  soloLectura = false,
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
          className="w-12 h-12 mb-4"
          style={{ color: "var(--border-default)" }}
        />
        <p
          className="text-titulo font-medium"
          style={{ color: "var(--text-primary)" }}
        >
          No hay recursos
        </p>
        <p className="text-cuerpo">No se encontraron recursos en esta vista.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-cuerpo text-left">
        <thead
          className="font-medium"
          style={{
            background: "var(--bg-elevated)",
            color: "var(--text-secondary)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          <tr>
            <th className="px-4 py-4">Código</th>
            <th className="px-4 py-4">Descripción</th>
            <th className="px-4 py-4">Categoría</th>
            <th className="px-4 py-4 text-right">Precio Base</th>
            <th className="px-4 py-4 text-center">Unidad</th>
            <th className="px-4 py-4 text-right">Acciones</th>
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
                  className="px-4 py-4 font-mono text-caption"
                  style={{ color: "var(--text-muted)" }}
                >
                  {res.codigo}
                </td>
                <td className="px-4 py-4">
                  <p
                    className="font-medium"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {res.descripcion}
                  </p>
                  {res.proveedor && (
                    <p
                      className="text-caption"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Prov: {res.proveedor}
                    </p>
                  )}
                </td>
                <td className="px-4 py-4">
                  <span
                    className="px-2 py-1 rounded-full text-caption font-medium"
                    style={{
                      background:
                        CATEGORY_COLORS[res.categoria]?.bg ??
                        "var(--bg-elevated)",
                      color:
                        CATEGORY_COLORS[res.categoria]?.color ??
                        "var(--text-secondary)",
                    }}
                  >
                    {(res.categoria ?? "Sin categoría").replace("_", " ")}
                  </span>
                </td>
                <td
                  className="px-4 py-4 text-right font-medium whitespace-nowrap tabular-nums"
                  style={{ color: "var(--text-primary)" }}
                >
                  {formatPrecioRecurso(res.precioBase, res.moneda)}
                </td>
                <td
                  className="px-4 py-4 text-center"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {res.unidad}
                </td>
                <td className="px-4 py-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    onClick={() => onEdit(res)}
                    disabled={soloLectura}
                    className="p-2 rounded transition-colors disabled:opacity-40 disabled:pointer-events-none"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = "var(--primary)";
                      e.currentTarget.style.background = "var(--bg-elevated)";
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
                    disabled={soloLectura}
                    className="p-2 rounded transition-colors disabled:opacity-40 disabled:pointer-events-none"
                    style={{ color: "var(--text-muted)" }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = res.activo
                        ? "var(--status-error)"
                        : "var(--status-success)";
                      e.currentTarget.style.background = res.activo
                        ? "color-mix(in srgb, var(--status-error) 10%, transparent)"
                        : "color-mix(in srgb, var(--status-success) 10%, transparent)";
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

      <B2BModal
        abierto={pending !== null}
        onCerrar={() => {
          if (!confirming) setPending(null);
        }}
        icono={AlertTriangle}
        tamano="sm"
        titulo={
          pending?.activo
            ? "¿Archivar este recurso?"
            : "¿Reactivar este recurso?"
        }
        pie={
          <>
            <B2BButton
              type="button"
              variant="outline"
              onClick={() => setPending(null)}
              disabled={confirming}
            >
              Cancelar
            </B2BButton>
            <B2BButton
              type="button"
              variant={pending?.activo ? "peligro" : "primary"}
              onClick={confirmToggleStatus}
              cargando={confirming}
            >
              {confirming
                ? "Procesando..."
                : pending?.activo
                  ? "Archivar"
                  : "Reactivar"}
            </B2BButton>
          </>
        }
      >
        {pending && (
          <div className="break-words">
            <p className="text-caption" style={{ color: "var(--text-secondary)" }}>
              {pending.descripcion}{" "}
              <span style={{ color: "var(--text-muted)" }}>
                ({pending.codigo})
              </span>
            </p>
            {pending.activo && (
              <p
                className="text-caption mt-2"
                style={{ color: "var(--text-muted)" }}
              >
                No se borra: queda disponible para reactivar cuando quieras.
              </p>
            )}
          </div>
        )}
      </B2BModal>
    </div>
  );
}

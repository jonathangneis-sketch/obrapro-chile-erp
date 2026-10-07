"use client";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory } from "@/types/apu";
import { X, Save, AlertCircle } from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";

interface ResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  resource: Resource | null; // null si es creación
  onSaved: () => void;
}

export default function ResourceModal({
  isOpen,
  onClose,
  resource,
  onSaved,
}: ResourceModalProps) {
  const getAuthToken = useAuthToken();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState<ResourceCategory>("MATERIAL");
  const [unidad, setUnidad] = useState("un");
  const [precioBase, setPrecioBase] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [observaciones, setObservaciones] = useState("");

  const isEditing = !!resource;

  useEffect(() => {
    if (resource) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDescripcion(resource.descripcion);
      setCategoria(resource.categoria);
      setUnidad(resource.unidad);
      setPrecioBase(resource.precioBase.toString());
      setProveedor(resource.proveedor || "");
      setObservaciones(resource.observaciones || "");
    }
  }, [resource]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const payload = {
      descripcion,
      categoria,
      unidad,
      precioBase: Number(precioBase),
      moneda: "CLP",
      proveedor,
      observaciones,
    };

    try {
      const endpoint = isEditing
        ? `/api/resources/${resource.id}`
        : `/api/resources`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await getAuthToken()}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        onSaved();
      } else {
        const errData = await res.json();
        setError(errData.error || "Ocurrió un error al guardar.");
      }
    } catch (err) {
      setError("Error de red. Verifica tu conexión.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const inputCls =
    "w-full px-3 py-2 rounded-lg text-sm focus:outline-none transition-all";
  const inputStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };
  const labelStyle = {
    color: "var(--text-secondary)",
    fontSize: "0.8125rem",
    fontWeight: 500,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_50%,transparent)] backdrop-blur-sm p-4">
      <div
        className="rounded-xl shadow-2xl w-full max-w-lg max-h-[90dvh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="flex justify-between items-center gap-3 p-4 sm:p-5"
          style={{
            borderBottom: "1px solid var(--border-subtle)",
            background: "var(--bg-elevated)",
          }}
        >
          <h2
            className="text-xl font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            {isEditing
              ? `Editar Recurso (${resource.codigo})`
              : "Nuevo Recurso Maestro"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 shrink-0 rounded-full transition-colors"
            style={{ color: "var(--text-muted)" }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "var(--bg-base)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "transparent")
            }
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div
            className="p-4 mx-5 mt-5 text-sm rounded-lg flex gap-2"
            style={{
              background: "rgba(239,68,68,0.08)",
              color: "#dc2626",
              border: "1px solid rgba(239,68,68,0.2)",
            }}
          >
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block mb-1" style={labelStyle}>
              Descripción
            </label>
            <input
              required
              type="text"
              placeholder="Ej: Hormigón G25"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className={inputCls}
              style={inputStyle}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1" style={labelStyle}>
                Categoría
              </label>
              <select
                value={categoria}
                onChange={(e) =>
                  setCategoria(e.target.value as ResourceCategory)
                }
                className={inputCls}
                style={inputStyle}
              >
                <option value="MATERIAL">Material</option>
                <option value="MANO_OBRA">Mano de Obra</option>
                <option value="EQUIPO">Equipo</option>
                <option value="SUBCONTRATO">Subcontrato</option>
              </select>
            </div>
            <div>
              <label className="block mb-1" style={labelStyle}>
                Unidad
              </label>
              <input
                required
                type="text"
                placeholder="Ej: m3, hh, día"
                value={unidad}
                onChange={(e) => setUnidad(e.target.value)}
                className={inputCls}
                style={inputStyle}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1" style={labelStyle}>
                Precio Base (CLP)
              </label>
              <input
                required
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={precioBase}
                onChange={(e) => setPrecioBase(e.target.value)}
                className={inputCls}
                style={inputStyle}
              />
            </div>
            <div>
              <label className="block mb-1" style={labelStyle}>
                Proveedor (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ej: Melon, Sodimac"
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                className={inputCls}
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label className="block mb-1" style={labelStyle}>
              Observaciones
            </label>
            <textarea
              rows={2}
              placeholder="Notas internas..."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className={`${inputCls} resize-none`}
              style={inputStyle}
            />
          </div>

          <div
            className="pt-4 mt-2 flex flex-wrap justify-end gap-3"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
              style={{ color: "var(--text-secondary)" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "var(--bg-elevated)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "transparent")
              }
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium rounded-lg transition-opacity flex items-center gap-2 disabled:opacity-50"
              style={{ background: "var(--primary)", color: "#fff" }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Save className="w-4 h-4" />
              {loading ? "Guardando..." : "Guardar Recurso"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

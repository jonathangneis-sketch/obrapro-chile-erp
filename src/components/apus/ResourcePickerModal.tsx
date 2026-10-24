"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory, ResourceSnapshot } from "@/types/apu";
import { X, Search, Plus } from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";

interface ResourcePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (snapshot: ResourceSnapshot) => void;
}

export default function ResourcePickerModal({
  isOpen,
  onClose,
  onSelect,
}: ResourcePickerModalProps) {
  const getAuthToken = useAuthToken();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ResourceCategory | "ALL">("ALL");

  useEffect(() => {
    if (!isOpen) return;
    const fetchResources = async () => {
      setLoading(true);
      try {
        const token = await getAuthToken();
        const res = await fetch(`/api/resources?status=active`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setResources(data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchResources();
  }, [isOpen, getAuthToken]);

  if (!isOpen) return null;

  const filtered = resources.filter((r) => {
    const matchSearch =
      r.descripcion.toLowerCase().includes(search.toLowerCase()) ||
      r.codigo.toLowerCase().includes(search.toLowerCase());
    const matchCat = filter === "ALL" || r.categoria === filter;
    return matchSearch && matchCat;
  });

  const handleAdd = (r: Resource) => {
    const snapshot: ResourceSnapshot = {
      recursoId: r.id,
      codigo: r.codigo,
      descripcion: r.descripcion,
      categoria: r.categoria,
      unidad: r.unidad,
      precioSnapshot: r.precioBase,
    };
    onSelect(snapshot);
  };

  const fieldStyle = {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_50%,transparent)] backdrop-blur-sm p-4">
      <div
        className="rounded-xl shadow-2xl w-full max-w-3xl h-[80vh] max-h-[90dvh] flex flex-col animate-in fade-in zoom-in-95 duration-200"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="flex justify-between items-center gap-3 p-4"
          style={{
            borderBottom: "1px solid var(--border-subtle)",
            background: "var(--bg-elevated)",
          }}
        >
          <h2
            className="text-lg font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            Catálogo Maestro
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

        <div
          className="p-4 flex flex-col sm:flex-row gap-3"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              placeholder="Buscar insumo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg text-sm focus:outline-none"
              style={fieldStyle}
            />
          </div>
          <select
            value={filter}
            onChange={(e) =>
              setFilter(e.target.value as ResourceCategory | "ALL")
            }
            className="px-3 py-2 rounded-lg text-sm focus:outline-none"
            style={fieldStyle}
          >
            <option value="ALL">Todas las Categorías</option>
            <option value="MATERIAL">Materiales</option>
            <option value="MANO_OBRA">Mano de Obra</option>
            <option value="EQUIPO">Equipos</option>
            <option value="SUBCONTRATO">Subcontratos</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loading ? (
            <div
              className="p-8 text-center animate-pulse"
              style={{ color: "var(--text-secondary)" }}
            >
              Cargando catálogo...
            </div>
          ) : filtered.length === 0 ? (
            <div
              className="p-8 text-center"
              style={{ color: "var(--text-secondary)" }}
            >
              No se encontraron resultados.
            </div>
          ) : (
            <div className="space-y-1">
              {filtered.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg transition-colors group"
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = "rgba(45,107,228,0.06)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="font-mono text-xs px-1.5 py-0.5 rounded"
                        style={{
                          color: "var(--primary)",
                          background: "rgba(45,107,228,0.1)",
                        }}
                      >
                        {r.codigo}
                      </span>
                      <span
                        className="font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {r.descripcion}
                      </span>
                    </div>
                    <div
                      className="text-sm flex flex-wrap gap-x-4 mt-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <span>{r.categoria.replace("_", " ")}</span>
                      <span>Unidad: {r.unidad}</span>
                      <span>{formatCLPCanonical(r.precioBase)}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAdd(r)}
                    className="shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-2 rounded-lg transition-all"
                    style={{ background: "var(--primary)", color: "#fff" }}
                    title="Añadir al APU"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

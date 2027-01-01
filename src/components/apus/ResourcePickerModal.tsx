"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory, ResourceSnapshot } from "@/types/apu";
import { Search, Plus } from "lucide-react";
import { useAuthToken } from "@/hooks/useAuthToken";
import { B2BButton, B2BModal } from "@/components/b2b";
import { InsumoRadarBadge } from "./InsumoRadarBadge";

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
      contieneTexto(r.descripcion, search.toLowerCase()) ||
      contieneTexto(r.codigo, search.toLowerCase());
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
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      titulo="Catálogo Maestro"
      tamano="lg"
      claseCuerpo="p-0 flex flex-col"
    >
      <div
        className="sticky top-0 z-10 p-4 flex flex-col sm:flex-row gap-4"
        style={{
          borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)",
        }}
      >
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input aria-label="Buscar insumo..."
            type="text"
            placeholder="Buscar insumo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-cuerpo focus:outline-none"
            style={fieldStyle}
          />
        </div>
        <select
          value={filter}
          onChange={(e) =>
            setFilter(e.target.value as ResourceCategory | "ALL")
          }
          className="px-4 py-2 text-cuerpo focus:outline-none"
          style={fieldStyle}
        >
          <option value="ALL">Todas las Categorías</option>
          <option value="MATERIAL">Materiales</option>
          <option value="MANO_OBRA">Mano de Obra</option>
          <option value="EQUIPO">Equipos</option>
          <option value="SUBCONTRATO">Subcontratos</option>
        </select>
      </div>

      <div className="flex-1 p-2">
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
          <div className="space-y-2">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-4 p-4 transition-colors group hover:bg-[var(--bg-elevated)]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-mono text-caption px-2 py-0.5"
                      style={{
                        color: "var(--primary)",
                        background:
                          "color-mix(in srgb, var(--primary) 10%, transparent)",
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
                    className="text-cuerpo flex flex-wrap gap-x-4 mt-2"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    <span>{(r.categoria ?? "Sin categoría").replace("_", " ")}</span>
                    <span>Unidad: {r.unidad}</span>
                    <span>{formatCLPCanonical(r.precioBase)}</span>
                    <InsumoRadarBadge
                      recursoId={r.id}
                      recursoCodigo={r.codigo}
                      descripcion={r.descripcion}
                    />
                  </div>
                </div>
                <B2BButton
                  type="button"
                  variant="primary"
                  tamano="sm"
                  icon={Plus}
                  onClick={() => handleAdd(r)}
                  className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                  title="Añadir al APU"
                  aria-label="Añadir al APU"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </B2BModal>
  );
}

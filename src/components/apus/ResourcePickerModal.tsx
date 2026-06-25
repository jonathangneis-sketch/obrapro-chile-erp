"use client";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory, ResourceSnapshot } from "@/types/apu";
import { X, Search, Plus } from "lucide-react";

interface ResourcePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (snapshot: ResourceSnapshot) => void;
}

export default function ResourcePickerModal({ isOpen, onClose, onSelect }: ResourcePickerModalProps) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ResourceCategory | "ALL">("ALL");

  useEffect(() => {
    if (!isOpen) return;
    const fetchResources = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/resources?status=active`, {
          headers: { Authorization: "Bearer DUMMY_TOKEN" }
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
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = resources.filter(r => {
    const matchSearch = r.descripcion.toLowerCase().includes(search.toLowerCase()) || r.codigo.toLowerCase().includes(search.toLowerCase());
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
      precioSnapshot: r.precioBase
    };
    onSelect(snapshot);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl h-[80vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        <div className="flex justify-between items-center p-4 border-b border-gray-100 bg-gray-50/50">
          <h2 className="text-lg font-semibold text-gray-900">Catálogo Maestro</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text"
              placeholder="Buscar insumo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <select 
            value={filter}
            onChange={(e) => setFilter(e.target.value as any)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            <div className="p-8 text-center text-gray-500 animate-pulse">Cargando catálogo...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-gray-500">No se encontraron resultados.</div>
          ) : (
            <div className="space-y-1">
              {filtered.map(r => (
                <div key={r.id} className="flex items-center justify-between p-3 hover:bg-indigo-50 rounded-lg transition-colors group">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-indigo-600 bg-indigo-100 px-1.5 py-0.5 rounded">{r.codigo}</span>
                      <span className="font-medium text-gray-900">{r.descripcion}</span>
                    </div>
                    <div className="text-sm text-gray-500 flex gap-4 mt-0.5">
                      <span>{r.categoria.replace("_", " ")}</span>
                      <span>Unidad: {r.unidad}</span>
                      <span>${r.precioBase.toLocaleString()}</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleAdd(r)}
                    className="opacity-0 group-hover:opacity-100 bg-indigo-600 hover:bg-indigo-700 text-white p-2 rounded-lg transition-all"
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

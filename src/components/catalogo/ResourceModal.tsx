"use client";

import { useState, useEffect } from "react";
import { Resource, ResourceCategory } from "@/types/apu";
import { X, Save, AlertCircle } from "lucide-react";

interface ResourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  resource: Resource | null; // null si es creación
  onSaved: () => void;
}

export default function ResourceModal({ isOpen, onClose, resource, onSaved }: ResourceModalProps) {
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
      observaciones
    };

    try {
      const endpoint = isEditing ? `/api/resources/${resource.id}` : `/api/resources`;
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json", "Authorization": "Bearer DUMMY_TOKEN" },
        body: JSON.stringify(payload)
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        <div className="flex justify-between items-center p-5 border-b border-gray-100 bg-gray-50/50">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? `Editar Recurso (${resource.codigo})` : "Nuevo Recurso Maestro"}
          </h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 text-gray-500 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-4 mx-5 mt-5 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100 flex gap-2">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <input 
              required
              type="text"
              placeholder="Ej: Hormigón G25"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
              <select 
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as ResourceCategory)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              >
                <option value="MATERIAL">Material</option>
                <option value="MANO_OBRA">Mano de Obra</option>
                <option value="EQUIPO">Equipo</option>
                <option value="SUBCONTRATO">Subcontrato</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Unidad</label>
              <input 
                required
                type="text"
                placeholder="Ej: m3, hh, día"
                value={unidad}
                onChange={(e) => setUnidad(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Precio Base (CLP)</label>
              <input 
                required
                type="number"
                min="0"
                step="1"
                placeholder="0"
                value={precioBase}
                onChange={(e) => setPrecioBase(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Proveedor (Opcional)</label>
              <input 
                type="text"
                placeholder="Ej: Melon, Sodimac"
                value={proveedor}
                onChange={(e) => setProveedor(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Observaciones</label>
            <textarea 
              rows={2}
              placeholder="Notas internas..."
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm resize-none"
            />
          </div>

          <div className="pt-4 mt-2 border-t border-gray-100 flex justify-end gap-3">
            <button 
              type="button" 
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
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

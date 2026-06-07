"use client";

import { Resource } from "@/types/apu";
import { Edit2, PackageOpen, ArchiveRestore, Trash2 } from "lucide-react";

interface ResourceTableProps {
  resources: Resource[];
  loading: boolean;
  onEdit: (resource: Resource) => void;
  onRefresh: () => void;
}

export default function ResourceTable({ resources, loading, onEdit, onRefresh }: ResourceTableProps) {
  
  const handleToggleStatus = async (resource: Resource) => {
    if (!confirm(`¿Estás seguro de ${resource.activo ? 'archivar' : 'reactivar'} este recurso?`)) return;

    try {
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer DUMMY_TOKEN" },
        body: JSON.stringify({ action: resource.activo ? "deactivate" : "activate" })
      });
      if (res.ok) onRefresh();
      else alert("Error al actualizar el estado");
    } catch (e) {
      alert("Error de red");
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-500 animate-pulse">Cargando catálogo...</div>;
  }

  if (resources.length === 0) {
    return (
      <div className="p-12 text-center flex flex-col items-center justify-center text-gray-500">
        <PackageOpen className="w-12 h-12 text-gray-300 mb-3" />
        <p className="text-lg font-medium text-gray-900">No hay recursos</p>
        <p className="text-sm">No se encontraron recursos en esta vista.</p>
      </div>
    );
  }

  const categoryColors: Record<string, string> = {
    MATERIAL: "bg-amber-100 text-amber-800",
    MANO_OBRA: "bg-emerald-100 text-emerald-800",
    EQUIPO: "bg-blue-100 text-blue-800",
    SUBCONTRATO: "bg-purple-100 text-purple-800",
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-gray-50 text-gray-600 font-medium border-b border-gray-100">
          <tr>
            <th className="px-4 py-3">Código</th>
            <th className="px-4 py-3">Descripción</th>
            <th className="px-4 py-3">Categoría</th>
            <th className="px-4 py-3 text-right">Precio Base</th>
            <th className="px-4 py-3 text-center">Unidad</th>
            <th className="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {resources.map((res) => (
            <tr key={res.id} className="hover:bg-gray-50/50 transition-colors">
              <td className="px-4 py-3 font-mono text-xs text-gray-500">{res.codigo}</td>
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900">{res.descripcion}</p>
                {res.proveedor && <p className="text-xs text-gray-400">Prov: {res.proveedor}</p>}
              </td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${categoryColors[res.categoria] || "bg-gray-100 text-gray-800"}`}>
                  {res.categoria.replace("_", " ")}
                </span>
              </td>
              <td className="px-4 py-3 text-right font-medium text-gray-900">
                {res.moneda === "CLP" ? "$" : ""}{res.precioBase.toLocaleString()} {res.moneda === "UF" ? "UF" : ""}
              </td>
              <td className="px-4 py-3 text-center text-gray-500">{res.unidad}</td>
              <td className="px-4 py-3 text-right space-x-2">
                <button 
                  onClick={() => onEdit(res)}
                  className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  title="Editar Recurso"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => handleToggleStatus(res)}
                  className={`p-1.5 rounded transition-colors ${res.activo ? "text-gray-400 hover:text-red-600 hover:bg-red-50" : "text-gray-400 hover:text-green-600 hover:bg-green-50"}`}
                  title={res.activo ? "Archivar (Soft Delete)" : "Reactivar"}
                >
                  {res.activo ? <Trash2 className="w-4 h-4" /> : <ArchiveRestore className="w-4 h-4" />}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

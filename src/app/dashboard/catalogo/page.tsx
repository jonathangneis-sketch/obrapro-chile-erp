"use client";

import { useState, useEffect } from "react";
import { Resource } from "@/types/apu";
import { Plus, Search, Archive, Package } from "lucide-react";
import ResourceTable from "@/components/catalogo/ResourceTable";
import ResourceModal from "@/components/catalogo/ResourceModal";

export default function CatalogoPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"active" | "inactive">("active");
  const [searchQuery, setSearchQuery] = useState("");
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);

  const fetchResources = async () => {
    setLoading(true);
    try {
      // Usaremos un token mockeado para la demo o el token real si Auth está conectado.
      // Para este MVP, asumiremos que el middleware lee el JWT.
      const res = await fetch(`/api/resources?status=${view}`, {
        headers: {
          // En producción real: Authorization: `Bearer ${await firebase.auth().currentUser?.getIdToken()}`
          Authorization: `Bearer DUMMY_TOKEN_FOR_NOW`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setResources(data);
      }
    } catch (error) {
      console.error("Error fetching resources:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [view]);

  const filteredResources = resources.filter(r => 
    r.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) || 
    r.codigo.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    setEditingResource(null);
    setIsModalOpen(true);
  };

  const handleEdit = (resource: Resource) => {
    setEditingResource(resource);
    setIsModalOpen(true);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Package className="w-8 h-8 text-blue-600" />
            Catálogo Maestro
          </h1>
          <p className="text-gray-500 mt-1">
            Gestiona los recursos base (Materiales, Mano de Obra, Equipos) para tus Análisis de Precios Unitarios.
          </p>
        </div>

        <button 
          onClick={handleCreate}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Nuevo Recurso
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50/50">
          
          <div className="flex bg-gray-100 p-1 rounded-lg w-full sm:w-auto">
            <button 
              onClick={() => setView("active")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${view === "active" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              Activos
            </button>
            <button 
              onClick={() => setView("inactive")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2 ${view === "inactive" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
            >
              <Archive className="w-4 h-4" />
              Inactivos
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text"
              placeholder="Buscar por código o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>

        </div>

        <ResourceTable 
          resources={filteredResources} 
          loading={loading} 
          onEdit={handleEdit} 
          onRefresh={fetchResources} 
        />
      </div>

      {isModalOpen && (
        <ResourceModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          resource={editingResource}
          onSaved={() => {
            setIsModalOpen(false);
            fetchResources();
          }}
        />
      )}
    </div>
  );
}

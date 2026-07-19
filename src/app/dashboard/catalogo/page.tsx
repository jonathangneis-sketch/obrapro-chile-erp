"use client";

import { useState, useEffect } from "react";
import { Resource } from "@/types/apu";
import { Plus, Search, Archive, Package, Upload } from "lucide-react";
import ResourceTable from "@/components/catalogo/ResourceTable";
import ResourceModal from "@/components/catalogo/ResourceModal";
import { ImportDialog } from "@/components/import/ImportDialog";
import { ResourceType, ImportResult } from "@/types/import";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

export default function CatalogoPage() {
  const { user } = useAuth();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"active" | "inactive">("active");
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [resourceType, setResourceType] = useState<ResourceType>("material");
  const [editingResource, setEditingResource] = useState<Resource | null>(null);

  const handleImportComplete = (result: ImportResult) => {
    if (result.success) {
      toast.success("Catálogo Actualizado", {
        description: `Se importaron ${result.imported} recursos (${result.skipped} omitidos).`,
      });
    } else {
      toast.error("Atención", {
        description: `Hubo ${result.errors.length} errores. Revisa el resumen de la importación.`,
      });
    }
    fetchResources();
  };

  const fetchResources = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/resources?status=${view}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setResources(data);
      } else {
        toast.error("Error", {
          description: "No se pudo actualizar el estado del recurso.",
        });
      }
    } catch (error) {
      console.error("Error fetching resources:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, user]);

  const filteredResources = resources.filter(
    (r) =>
      r.descripcion.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.codigo.toLowerCase().includes(searchQuery.toLowerCase()),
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
          <h1
            className="text-3xl font-bold tracking-tight flex items-center gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            <Package className="w-8 h-8" style={{ color: "var(--primary)" }} />
            Catálogo Maestro
          </h1>
          <p className="mt-1" style={{ color: "var(--text-secondary)" }}>
            Gestiona los recursos base (Materiales, Mano de Obra, Equipos) para
            tus Análisis de Precios Unitarios.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={() => {
              setResourceType("material");
              setImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4 mr-2" />
            Materiales
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              setResourceType("mano_obra");
              setImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4 mr-2" />
            Mano Obra
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              setResourceType("equipo");
              setImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4 mr-2" />
            Equipos
          </Button>

          <Button
            variant="outline"
            onClick={() => {
              setResourceType("servicio");
              setImportOpen(true);
            }}
          >
            <Upload className="w-4 h-4 mr-2" />
            Subcontratos
          </Button>

          <button
            onClick={handleCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-opacity shadow-sm"
            style={{ background: "var(--primary)", color: "#fff" }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
          >
            <Plus className="w-4 h-4" />
            Nuevo Recurso
          </button>
        </div>
      </div>

      <div
        className="rounded-xl shadow-sm overflow-hidden"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div
          className="p-4 flex flex-col sm:flex-row justify-between items-center gap-4"
          style={{
            borderBottom: "1px solid var(--border-subtle)",
            background: "var(--bg-elevated)",
          }}
        >
          {/* Tab switcher */}
          <div
            className="flex p-1 rounded-lg w-full sm:w-auto"
            style={{ background: "var(--bg-base)" }}
          >
            <button
              onClick={() => setView("active")}
              className="flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-medium transition-colors"
              style={{
                background:
                  view === "active" ? "var(--bg-surface)" : "transparent",
                color:
                  view === "active"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
                boxShadow:
                  view === "active" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}
            >
              Activos
            </button>
            <button
              onClick={() => setView("inactive")}
              className="flex-1 sm:flex-none px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-2"
              style={{
                background:
                  view === "inactive" ? "var(--bg-surface)" : "transparent",
                color:
                  view === "inactive"
                    ? "var(--text-primary)"
                    : "var(--text-muted)",
                boxShadow:
                  view === "inactive" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}
            >
              <Archive className="w-4 h-4" />
              Inactivos
            </button>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              placeholder="Buscar por código o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg text-sm focus:outline-none transition-all"
              style={{
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
              }}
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

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        resourceType={resourceType}
        onImportComplete={handleImportComplete}
      />
    </div>
  );
}

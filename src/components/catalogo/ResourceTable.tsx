"use client";

import { Resource } from "@/types/apu";
import { Edit2, PackageOpen, ArchiveRestore, Trash2 } from "lucide-react";
import { getAuth } from "firebase/auth";

interface ResourceTableProps {
  resources: Resource[];
  loading: boolean;
  onEdit: (resource: Resource) => void;
  onRefresh: () => void;
}

async function getAuthToken(): Promise<string> {
  const user = getAuth().currentUser;
  if (!user) return "";
  return user.getIdToken();
}

const CATEGORY_COLORS: Record<string, { bg: string; color: string }> = {
  MATERIAL:     { bg: "rgba(245,158,11,0.12)",  color: "#d97706" },
  MANO_OBRA:    { bg: "rgba(16,185,129,0.12)",  color: "#059669" },
  EQUIPO:       { bg: "rgba(45,107,228,0.12)",  color: "var(--primary)" },
  SUBCONTRATO:  { bg: "rgba(139,92,246,0.12)",  color: "#7c3aed" },
};

export default function ResourceTable({ resources, loading, onEdit, onRefresh }: ResourceTableProps) {

  const handleToggleStatus = async (resource: Resource) => {
    if (!confirm(`¿Estás seguro de ${resource.activo ? "archivar" : "reactivar"} este recurso?`)) return;
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/resources/${resource.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ action: resource.activo ? "deactivate" : "activate" }),
      });
      if (res.ok) onRefresh();
      else alert("Error al actualizar el estado");
    } catch {
      alert("Error de red");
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
        <PackageOpen className="w-12 h-12 mb-3" style={{ color: "var(--border-default)" }} />
        <p className="text-lg font-medium" style={{ color: "var(--text-primary)" }}>
          No hay recursos
        </p>
        <p className="text-sm">No se encontraron recursos en esta vista.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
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
          {resources.map((res) => (
            <tr
              key={res.id}
              className="transition-colors"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-elevated)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <td
                className="px-4 py-3 font-mono text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                {res.codigo}
              </td>
              <td className="px-4 py-3">
                <p className="font-medium" style={{ color: "var(--text-primary)" }}>
                  {res.descripcion}
                </p>
                {res.proveedor && (
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Prov: {res.proveedor}
                  </p>
                )}
              </td>
              <td className="px-4 py-3">
                <span
                  className="px-2 py-1 rounded-full text-xs font-medium"
                  style={{
                    background: CATEGORY_COLORS[res.categoria]?.bg ?? "var(--bg-elevated)",
                    color: CATEGORY_COLORS[res.categoria]?.color ?? "var(--text-secondary)",
                  }}
                >
                  {res.categoria.replace("_", " ")}
                </span>
              </td>
              <td
                className="px-4 py-3 text-right font-medium"
                style={{ color: "var(--text-primary)" }}
              >
                {res.moneda === "CLP" ? "$" : ""}
                {res.precioBase.toLocaleString()}
                {res.moneda === "UF" ? " UF" : ""}
              </td>
              <td className="px-4 py-3 text-center" style={{ color: "var(--text-secondary)" }}>
                {res.unidad}
              </td>
              <td className="px-4 py-3 text-right space-x-2">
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
                  onClick={() => handleToggleStatus(res)}
                  className="p-1.5 rounded transition-colors"
                  style={{ color: "var(--text-muted)" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = res.activo ? "#ef4444" : "#10b981";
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

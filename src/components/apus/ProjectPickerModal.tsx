"use client";

import { useState, useEffect } from "react";
import { ProjectRepository, ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { X, Search, Briefcase, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface ProjectPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (proyectoId: string, nombre: string) => void;
}

export default function ProjectPickerModal({ isOpen, onClose, onSelect }: ProjectPickerModalProps) {
  const { user, sesion } = useAuth();
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchProyectos();
    }
  }, [isOpen]);

  const fetchProyectos = async () => {
    setLoading(true);
    try {
      const repo = new ProjectRepository();
      let docs: ProjectRecord[] = [];
      
      if (sesion?.organizationId) {
        docs = await repo.listByOrganization(sesion.organizationId);
      } else if (user?.uid) {
        docs = await repo.listByUserId(user.uid);
      }
      
      setProyectos(docs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const filtrados = proyectos.filter((p: ProjectRecord) => p.nombre.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm">
      <div 
        className="w-full max-w-2xl bg-[var(--bg-base)] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-[var(--border-subtle)]"
        style={{ maxHeight: "80vh" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[var(--primary)]" />
            Enviar a Presupuesto
          </h2>
          <button 
            onClick={onClose}
            className="p-2 shrink-0 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <input 
              type="text"
              placeholder="Buscar proyecto..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl py-2.5 pl-10 pr-4 text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-[var(--text-muted)]">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : filtrados.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)] text-sm">
              No se encontraron proyectos.
            </div>
          ) : (
            filtrados.map(p => (
              <button
                key={p.id}
                onClick={() => {
                  if (p.id) onSelect(p.id, p.nombre);
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--primary)]/50 hover:shadow-md transition-all text-left group"
              >
                <div className="w-10 h-10 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">{p.nombre}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">{(p.descripcion as string) || "Sin descripción"}</p>
                </div>
                <div className="hidden sm:block shrink-0 px-3 py-1 text-[10px] font-black uppercase tracking-wider bg-[var(--bg-base)] border border-[var(--border-default)] text-[var(--text-muted)] rounded">
                  Seleccionar
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

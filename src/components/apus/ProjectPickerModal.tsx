"use client";

import { useState, useEffect } from "react";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { Search, Briefcase, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { B2BModal } from "@/components/b2b";

interface ProjectPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (proyectoId: string, nombre: string) => void;
}

export default function ProjectPickerModal({ isOpen, onClose, onSelect }: ProjectPickerModalProps) {
  const { user, sesion } = useAuth();
  const [proyectos, setProyectos] = useState<ProjectRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const orgId = sesion?.organizationId;
  const uid = user?.uid;
  const queryKey = isOpen ? (orgId ? `org:${orgId}` : uid ? `uid:${uid}` : "empty") : null;
  const loading = queryKey !== null && loadedKey !== queryKey;

  useEffect(() => {
    if (!queryKey) return;
    let cancelled = false;
    const fetchProyectos = async () => {
      try {
        const repo = projectApplicationService;
        let docs: ProjectRecord[] = [];

        if (orgId) {
          docs = await repo.listByOrganization(orgId);
        }
        // Sin organización activa no hay nada que listar: consultar solo por
        // userId lo rechazan las reglas (exigen acotar por organizationId).

        if (!cancelled) {
          setProyectos(docs);
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!cancelled) {
          setLoadedKey(queryKey);
        }
      }
    };
    void fetchProyectos();
    return () => {
      cancelled = true;
    };
  }, [queryKey, orgId, uid]);

  if (!isOpen) return null;

  const filtrados = proyectos.filter((p: ProjectRecord) => contieneTexto(p.nombre, search.toLowerCase()));

  return (
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      titulo="Enviar a Presupuesto"
      icono={Briefcase}
      tamano="md"
      claseCuerpo="p-0 flex flex-col"
    >
      {/* Search */}
      <div className="sticky top-0 z-10 p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input aria-label="Buscar proyecto..."
            type="text"
            placeholder="Buscar proyecto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] py-2 pl-10 pr-4 text-cuerpo font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 p-4 space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-[var(--text-muted)]">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : filtrados.length === 0 ? (
          <div className="text-center py-12 text-[var(--text-muted)] text-cuerpo">
            No se encontraron proyectos.
          </div>
        ) : (
          filtrados.map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (p.id) onSelect(p.id, p.nombre);
              }}
              className="w-full flex items-center gap-4 p-4 border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--primary)]/50 transition-colors text-left group"
            >
              <div className="w-10 h-10 bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center flex-shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-cuerpo font-bold text-[var(--text-primary)] truncate">{p.nombre}</h3>
                <p className="text-caption text-[var(--text-secondary)] mt-2 truncate">{(p.descripcion as string) || "Sin descripción"}</p>
              </div>
              <div className="hidden sm:block shrink-0 px-4 py-1 text-caption font-black uppercase tracking-wider bg-[var(--bg-base)] border border-[var(--border-default)] text-[var(--text-muted)]">
                Seleccionar
              </div>
            </button>
          ))
        )}
      </div>
    </B2BModal>
  );
}

"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useProject, ActiveProject } from "@/contexts/ProjectContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderOpen,
  MapPin,
  ChevronRight,
  Search,
  Check,
  Building2,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

const projectRepo = new ProjectRepository();

export function GlobalProjectSelector({
  onCloseSidebar,
}: {
  onCloseSidebar?: () => void;
}) {
  const { user } = useAuth();
  const { activeProject, switchGlobalProject } = useProject();
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [projects, setProjects] = useState<ActiveProject[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    // Mapper estricto: registro crudo (localStorage o Firestore) → ProyectoActivo.
    // Sin `any`: narrowing explícito campo a campo.
    const toActiveProject = (
      raw: Record<string, unknown>,
    ): ActiveProject | null => {
      if (typeof raw.id !== "string" || typeof raw.nombre !== "string")
        return null;
      const str = (v: unknown): string | undefined =>
        typeof v === "string" && v.length > 0 ? v : undefined;
      return {
        id: raw.id,
        nombre: raw.nombre,
        mandante: str(raw.mandante),
        cliente: str(raw.cliente),
        direccion: str(raw.direccion),
        comuna: str(raw.comuna),
        region: str(raw.region),
        tipo: str(raw.tipo),
        estado: str(raw.estado),
        metadatos:
          typeof raw.metadatos === "object" && raw.metadatos !== null
            ? (raw.metadatos as ActiveProject["metadatos"])
            : undefined,
      };
    };

    const fetchProjects = async () => {
      setLoading(true);
      try {
        let crudos: Record<string, unknown>[] = [];
        if (
          !user ||
          user.uid.startsWith("demo-") ||
          user.uid.startsWith("local_")
        ) {
          // Local/Demo
          const saved: unknown = JSON.parse(
            localStorage.getItem("mock_projects") || "[]",
          );
          crudos = Array.isArray(saved)
            ? (saved as Record<string, unknown>[])
            : [];
        } else {
          // Firebase con filtro por uid (Regla del arquitecto)
          crudos = await projectRepo.listByUserId(user.uid);
        }
        setProjects(
          crudos
            .map(toActiveProject)
            .filter((p): p is ActiveProject => p !== null),
        );
      } catch (error) {
        console.error("Error fetching projects:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [open, user]);

  const handleSelect = (project: ActiveProject) => {
    switchGlobalProject(project);
    setOpen(false);

    // Lógica de navegación
    if (pathname && pathname.startsWith("/dashboard/proyectos/")) {
      // Extraer el [oldId] y el resto de la ruta
      const parts = pathname.split("/");
      // parts = ["", "dashboard", "proyectos", "oldId", "resto", ...]
      if (parts.length >= 4) {
        const postfix = "/" + parts.slice(4).join("/"); // ej: "/presupuesto" o "/ingenieria/..." o "/"
        const rawPostfix = postfix === "/" ? "" : postfix;

        const commonPaths = [
          "",
          "/presupuesto",
          "/ingenieria/cubicacion",
          "/ingenieria/electrico",
          "/ingenieria/electrico/memoria",
          "/ingenieria/estructural",
          "/ingenieria/gas",
          "/ingenieria/gas/memoria",
          "/ingenieria/mecanica-suelos",
          "/ingenieria/sanitario",
          "/ingenieria/sanitario/memoria",
          "/ingenieria/termico",
          "/ingenieria/termico/memoria",
        ];

        if (commonPaths.includes(rawPostfix)) {
          router.push(`/dashboard/proyectos/${project.id}${rawPostfix}`);
        } else {
          // IDs dinámicos profundos -> volver al home del proyecto
          router.push(`/dashboard/proyectos/${project.id}`);
        }
      }
    }
    // En rutas neutras (ej. /dashboard/herramientas/*), NO navegamos.

    if (onCloseSidebar) {
      onCloseSidebar();
    }
  };

  const filteredProjects = projects.filter((p) =>
    p.nombre.toLowerCase().includes(search.toLowerCase()),
  );
  const isLocalUser =
    !user || user.uid.startsWith("demo-") || user.uid.startsWith("local_");

  return (
    <div className="relative w-full" ref={popoverRef}>
      {/* Botón trigger */}
      <div
        onClick={() => setOpen(!open)}
        className={cn(
          "w-full rounded-xl p-3 transition-colors cursor-pointer flex items-center gap-2.5 select-none",
          activeProject
            ? "hover:bg-blue-50 bg-[#F0F7FF] border border-[#BFDBFE]"
            : "hover:bg-blue-50 bg-[#F8FAFC] border-[1.5px] border-dashed border-[#CBD5E1]",
        )}
      >
        {activeProject ? (
          <>
            <div
              className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center"
              style={{
                background: "linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)",
              }}
            >
              <span className="text-white text-base">🏠</span>
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="text-[8.5px] font-black uppercase tracking-[0.18em] mb-0.5"
                style={{ color: "#3B82F6" }}
              >
                Proyecto Activo
              </p>
              <p
                className="text-[11px] font-semibold truncate"
                style={{ color: "#1D4ED8" }}
              >
                {activeProject.nombre}
              </p>
            </div>
            <ChevronUp
              size={14}
              className={cn(
                "flex-shrink-0 transition-transform duration-200 text-[#93C5FD]",
                open && "rotate-180",
              )}
            />
          </>
        ) : (
          <>
            <div
              className="w-9 h-9 rounded-lg flex-shrink-0 flex items-center justify-center"
              style={{ background: "#EEF4FF" }}
            >
              <FolderOpen size={16} style={{ color: "#2D6BE4" }} />
            </div>
            <div className="min-w-0 flex-1">
              <p
                className="text-[11px] font-semibold"
                style={{ color: "#2D6BE4" }}
              >
                Seleccionar Proyecto
              </p>
              <p className="text-[9px] mt-0.5" style={{ color: "#94A3B8" }}>
                Ningún proyecto activo
              </p>
            </div>
            <ChevronUp
              size={14}
              className={cn(
                "flex-shrink-0 transition-transform duration-200 text-[#CBD5E1]",
                open && "rotate-180",
              )}
            />
          </>
        )}
      </div>

      {/* Popover */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute bottom-full left-0 mb-2 w-[280px] bg-[var(--bg-surface)] rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-[#E2E8F0] overflow-hidden z-[100]"
          >
            <div className="p-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#334155] uppercase tracking-wider">
                Tus Proyectos
              </span>
              {isLocalUser && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">
                  Local
                </span>
              )}
            </div>

            {projects.length > 5 && (
              <div className="px-3 py-2 border-b border-[#E2E8F0]">
                <div className="relative">
                  <Search
                    size={12}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  />
                  <input
                    type="text"
                    placeholder="Buscar..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-[#F1F5F9] border-none rounded-lg py-1.5 pl-7 pr-2 text-[11px] outline-none placeholder:text-[#94A3B8] text-[#334155]"
                  />
                </div>
              </div>
            )}

            <div
              className="max-h-[240px] overflow-y-auto"
              style={{ scrollbarWidth: "thin" }}
            >
              {loading ? (
                <div className="p-4 text-center">
                  <div className="w-4 h-4 border-2 border-[#2D6BE4] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-[10px] text-[#64748B]">Cargando...</p>
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="p-4 text-center">
                  <p className="text-[10px] text-[#94A3B8]">No hay proyectos</p>
                </div>
              ) : (
                <div className="p-1.5 space-y-0.5">
                  {filteredProjects.map((p) => {
                    const isActive = activeProject?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelect(p)}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors",
                          isActive ? "bg-[#EEF4FF]" : "hover:bg-[#F8FAFC]",
                        )}
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center flex-shrink-0">
                          <Building2
                            size={14}
                            className={
                              isActive ? "text-[#2D6BE4]" : "text-[#64748B]"
                            }
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-[11px] font-semibold truncate",
                              isActive ? "text-[#1D4ED8]" : "text-[#334155]",
                            )}
                          >
                            {p.nombre}
                          </p>
                          {p.direccion && (
                            <p className="text-[9.5px] truncate flex items-center gap-1 mt-0.5 text-[#94A3B8]">
                              <MapPin size={8} className="flex-shrink-0" />
                              {p.direccion}
                            </p>
                          )}
                        </div>
                        {isActive && (
                          <Check
                            size={14}
                            className="text-[#2D6BE4] flex-shrink-0"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-2 border-t border-[#E2E8F0] bg-[#F8FAFC]">
              <button
                onClick={() => {
                  setOpen(false);
                  router.push("/dashboard/proyectos/nuevo");
                  if (onCloseSidebar) onCloseSidebar();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-bold text-[#2D6BE4] hover:bg-[#EEF4FF] rounded-lg transition-colors"
              >
                Nuevo Proyecto <ChevronRight size={12} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

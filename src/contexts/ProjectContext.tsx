"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ProyectoActivo } from "@/hooks/useProyectoActivo";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";

// Alias de compatibilidad
export type ActiveProject = ProyectoActivo;

interface ProjectContextValue {
  activeProject: ActiveProject | null;
  syncProjectCache: (project: ActiveProject) => void;
  switchGlobalProject: (project: ActiveProject) => void;
}

export const ProjectContext = createContext<ProjectContextValue | undefined>(
  undefined,
);

const LS_KEY = "obraproActiveProject";

export const ProjectProvider: React.FC<{
  children: React.ReactNode;
  proyectoActivo?: ActiveProject | null;
}> = ({ children, proyectoActivo: inicial = null }) => {
  const params = useParams();
  const projectIdParam = params?.id as string | undefined;

  const [activeProject, setActiveProject] = useState<ActiveProject | null>(
    inicial,
  );

  // Sincronización determinista y fallback a caché
  useEffect(() => {
    const handleGlobalChange = (e: Event) => {
      const customEvent = e as CustomEvent<ActiveProject | null>;
      setActiveProject(customEvent.detail);
    };
    window.addEventListener("obrapro:proyecto-activo", handleGlobalChange);

    if (projectIdParam) {
      // 1. La URL indica un proyecto
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as ActiveProject;
          if (parsed.id === projectIdParam) {
            setTimeout(() => setActiveProject(parsed), 0);
          } else {
            // El caché no coincide con la URL. La URL manda.
            setTimeout(
              () =>
                setActiveProject({
                  id: projectIdParam,
                  nombre: "Cargando...",
                } as ActiveProject),
              0,
            );
          }
        } catch {
          setTimeout(
            () =>
              setActiveProject({
                id: projectIdParam,
                nombre: "Cargando...",
              } as ActiveProject),
            0,
          );
        }
      } else {
        setTimeout(
          () =>
            setActiveProject({
              id: projectIdParam,
              nombre: "Cargando...",
            } as ActiveProject),
          0,
        );
      }
    } else {
      // 2. La URL NO indica ningún proyecto (Rutas neutras como /herramientas/*)
      // Mantener el último proyecto desde localStorage
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        try {
          setTimeout(
            () => setActiveProject(JSON.parse(raw) as ActiveProject),
            0,
          );
        } catch {
          setTimeout(() => setActiveProject(null), 0);
        }
      } else {
        setTimeout(() => setActiveProject(null), 0);
      }
    }

    return () => {
      window.removeEventListener("obrapro:proyecto-activo", handleGlobalChange);
    };
  }, [projectIdParam]);

  // Hidratación desde Firestore: el efecto anterior solo resuelve desde la
  // caché localStorage. Si la URL trae un proyecto que no está en caché, el
  // estado queda en el placeholder {nombre: "Cargando..."} y NADIE lo
  // reemplazaba — el sidebar quedaba pegado en "Cargando..." y ProjectGuard
  // expulsaba al usuario de las rutas profundas (bug real detectado en el
  // recorrido del wedge, 21-jul-2026). Aquí se consulta el documento real
  // `proyectos/{id}` y se refresca la caché, cumpliendo el contrato declarado
  // en useProyectoActivo.
  useEffect(() => {
    if (!projectIdParam) return;
    if (!activeProject || activeProject.id !== projectIdParam) return;
    if (activeProject.nombre !== "Cargando...") return;

    let vigente = true;
    const repo = new ProjectRepository();
    repo
      .getById(projectIdParam)
      .then((record) => {
        if (!vigente || !record) return;
        const hidratado: ActiveProject = {
          id: record.id,
          nombre: record.nombre,
          mandante:
            typeof record.mandante === "string" ? record.mandante : undefined,
          cliente:
            typeof record.cliente === "string" ? record.cliente : undefined,
          direccion:
            typeof record.direccion === "string" ? record.direccion : undefined,
          comuna: typeof record.comuna === "string" ? record.comuna : undefined,
          region: typeof record.region === "string" ? record.region : undefined,
          tipo: typeof record.tipo === "string" ? record.tipo : undefined,
          estado: typeof record.estado === "string" ? record.estado : undefined,
        };
        localStorage.setItem(LS_KEY, JSON.stringify(hidratado));
        setActiveProject(hidratado);
      })
      .catch(() => {
        // Sin acceso o sin red: se mantiene el placeholder y ProjectGuard
        // informa con su mensaje real. No se fabrica un proyecto.
      });
    return () => {
      vigente = false;
    };
  }, [projectIdParam, activeProject]);

  // Permite forzar la caché y reflejarla de inmediato (ej. después de guardar datos)
  const syncProjectCache = React.useCallback(
    (project: ActiveProject) => {
      localStorage.setItem(LS_KEY, JSON.stringify(project));
      if (!projectIdParam || project.id === projectIdParam) {
        setActiveProject(project);
      }
    },
    [projectIdParam],
  );

  // Cambia el proyecto globalmente, escribe el objeto completo y notifica a otros hooks
  const switchGlobalProject = React.useCallback((project: ActiveProject) => {
    localStorage.setItem(LS_KEY, JSON.stringify(project));
    setActiveProject(project);
    const event = new CustomEvent("obrapro:proyecto-activo", {
      detail: project,
    });
    window.dispatchEvent(event);
  }, []);

  const contextValue = React.useMemo(
    () => ({
      activeProject,
      syncProjectCache,
      switchGlobalProject,
    }),
    [activeProject, syncProjectCache, switchGlobalProject],
  );

  return (
    <ProjectContext.Provider value={contextValue}>
      {children}
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error("useProject must be used within a ProjectProvider");
  }
  return context;
};

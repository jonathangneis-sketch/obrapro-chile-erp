"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  ProjectRepository,
  ProjectRecord,
} from "@/lib/repositories/ProjectRepository";
import { ProjectProvider } from "@/contexts/ProjectContext";

interface Props {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default function ProjectLayout({ children, params }: Props) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user, sesion } = useAuth();
  const [proyecto, setProyecto] = useState<ProjectRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Esperar a que la sesión multi-tenant esté resuelta (evita redirect prematuro)
    if (!user || !sesion) return;
    const fetchProject = async () => {
      try {
        const repo = new ProjectRepository();
        const p = await repo.getById(resolvedParams.id);
        // Autorización por organización (canónica) con puente legado por
        // userId para documentos pre-backfill [DEPRECATED→Paso 4].
        const esDeLaOrg =
          !!p?.organizationId && p.organizationId === sesion?.organizationId;
        const esLegadoPropio = !p?.organizationId && p?.userId === user.uid;
        if (!p || (!esDeLaOrg && !esLegadoPropio)) {
          router.push("/dashboard/proyectos");
        } else {
          setProyecto(p);
        }
      } catch (error) {
        console.error(error);
        router.push("/dashboard/proyectos");
      } finally {
        setLoading(false);
      }
    };
    fetchProject();
  }, [user, sesion, resolvedParams.id, router]);

  if (loading || !proyecto) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#F4F6F9]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2D6BE4]" />
      </div>
    );
  }

  return (
    <ProjectProvider proyectoActivo={proyecto as ProjectRecord}>
      {children}
    </ProjectProvider>
  );
}

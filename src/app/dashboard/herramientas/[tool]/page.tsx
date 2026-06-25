"use client";

import { useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";

const TOOLS_VALIDAS = new Set([
  "apu", "cubicaciones", "electrico", "itemizado", "presupuesto",
]);

interface Props {
  params: Promise<{ tool: string }>;
  searchParams: Promise<{ proyectoId?: string }>;
}

export default function LegacyHerramientaPage({ params, searchParams }: Props) {
  const resolvedParams = use(params);
  const resolvedSearchParams = use(searchParams);
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (!TOOLS_VALIDAS.has(resolvedParams.tool)) {
      router.push("/dashboard");
      return;
    }

    if (!user) {
      router.push("/auth");
      return;
    }

    if (resolvedSearchParams.proyectoId) {
      router.push(`/dashboard/proyectos/${resolvedSearchParams.proyectoId}/herramientas/${resolvedParams.tool}`);
      return;
    }

    const fetchProjects = async () => {
      const repo = new ProjectRepository();
      const proyectos = await repo.listByUserId(user.uid);
      const ultimo = proyectos.at(0); // asume orden por updatedAt desc

      if (ultimo) {
        router.push(`/dashboard/proyectos/${ultimo.id}/herramientas/${resolvedParams.tool}`);
      } else {
        router.push("/dashboard/proyectos?accion=nuevo");
      }
    };
    fetchProjects();
  }, [resolvedParams.tool, resolvedSearchParams.proyectoId, user, router]);

  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#F4F6F9]">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2D6BE4]" />
    </div>
  );
}

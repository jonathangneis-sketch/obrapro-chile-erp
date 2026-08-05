"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import {
  ProjectRepository,
  ProjectRecord,
} from "@/lib/repositories/ProjectRepository";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { BackLink } from "@/components/kernel/BackLink";

/**
 * Rutas de proyecto que gestionan su propio botón "volver" y por tanto NO
 * deben recibir el retorno del layout (evita botones duplicados):
 *  - /ingenieria/*  → lo maneja ingenieria/layout.tsx
 *  - /partidas/*    → breadcrumb propio
 *  - sufijos self-managed (presupuesto/apu, resumen, sso, etc.)
 */
const SELF_MANAGED_SUFFIXES = [
  "/finanzas/edp/crear",
  "/permisos",
  "/presupuesto/apu",
  "/presupuesto/general",
  "/presupuesto/itemizado",
  "/resumen",
  "/sso",
];

interface Props {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

export default function ProjectLayout({ children, params }: Props) {
  const resolvedParams = use(params);
  const router = useRouter();
  const pathname = usePathname();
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
      <div className="flex h-screen w-full items-center justify-center bg-[var(--bg-base)]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]" />
      </div>
    );
  }

  // ── Retorno estándar del proyecto ──────────────────────────────────────────
  // Sube un nivel en la ruta. Se omite en las páginas que ya traen su propio
  // botón para no duplicar (Ingeniería, partidas y sufijos self-managed).
  const base = `/dashboard/proyectos/${resolvedParams.id}`;
  let backHref: string | null = null;
  let backLabel = "Volver";
  const gestionaPropio =
    !!pathname &&
    (pathname.includes("/ingenieria") ||
      pathname.includes("/partidas/") ||
      SELF_MANAGED_SUFFIXES.some((s) => pathname.endsWith(s)));

  if (pathname && !gestionaPropio) {
    if (pathname === base) {
      backHref = "/dashboard/proyectos";
      backLabel = "Volver a Proyectos";
    } else {
      const segs = pathname.split("/").filter(Boolean);
      const parent = "/" + segs.slice(0, -1).join("/");
      backHref = parent;
      backLabel = parent === base ? "Volver al Proyecto" : "Volver";
    }
  }

  return (
    <ProjectProvider proyectoActivo={proyecto as ProjectRecord}>
      {backHref && (
        <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-6 pb-1">
          <BackLink href={backHref} label={backLabel} />
        </div>
      )}
      {children}
    </ProjectProvider>
  );
}

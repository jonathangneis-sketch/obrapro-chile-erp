"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { BackLink } from "@/components/kernel/BackLink";
import ProjectSidebar from "@/components/kernel/ProjectSidebar";

/**
 * Rutas de proyecto que gestionan su propio botón "volver" y por tanto NO
 * deben recibir el retorno del layout (evita botones duplicados):
 *  - /ingenieria/*  → lo maneja ingenieria/layout.tsx
 *  - /partidas/*    → breadcrumb propio
 *  - sufijos self-managed (presupuesto/apu, resumen, sso, etc.)
 */
const SELF_MANAGED_SUFFIXES: string[] = [];

/**
 * Rutas cuyo padre calculado (quitar el último segmento) NO tiene `page.tsx`,
 * por lo que el "Volver" genérico llevaría a un 404.
 *
 * FIX 07-ago-2026: `/abastecimiento/aprobaciones` calculaba
 * `/[id]/abastecimiento`, que es solo un directorio contenedor sin página
 * propia. El botón "Volver" de Aprobaciones daba 404.
 *
 * Se resuelve con destino explícito en vez de intentar adivinar: el layout no
 * puede comprobar en runtime si una ruta existe.
 */
const PARENT_OVERRIDES: Record<string, string> = {
  "/abastecimiento/aprobaciones": "/resumen",
};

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
        const repo = projectApplicationService;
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
      <div className="flex min-h-[50dvh] w-full items-center justify-center bg-[var(--bg-base)]">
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
    // La portada del proyecto es /resumen (/[id] redirige ahí): su "Volver"
    // tiene que salir a la lista de obras, no a sí misma.
    if (pathname === base || pathname === `${base}/resumen`) {
      backHref = "/dashboard/proyectos";
      backLabel = "Volver a Proyectos";
    } else {
      const override = Object.entries(PARENT_OVERRIDES).find(([sufijo]) =>
        pathname.endsWith(sufijo),
      );
      if (override) {
        backHref = `${base}${override[1]}`;
        backLabel = "Volver al Proyecto";
      } else {
        const segs = pathname.split("/").filter(Boolean);
        const parent = "/" + segs.slice(0, -1).join("/");
        backHref = parent;
        const NOMBRE_PADRE: Record<string, string> = {
          ejecucion: "Volver a Ejecución",
          presupuesto: "Volver al Presupuesto",
          finanzas: "Volver a Finanzas",
          edp: "Volver a Estados de Pago",
          rrhh: "Volver a RRHH de la obra",
        };
        backLabel =
          parent === base
            ? "Volver al Proyecto"
            : (NOMBRE_PADRE[segs[segs.length - 2]] ?? "Volver");
      }
    }
  }

  return (
    <ProjectProvider proyectoActivo={proyecto as ProjectRecord}>
      {/* Navegación contextual del proyecto + contenido. Bajo md las pestañas
          van arriba (columna); desde md el riel va al costado (fila). */}
      <div className="flex min-h-0 w-full flex-1 flex-col md:flex-row">
        <ProjectSidebar proyectoId={resolvedParams.id} />
        {/* `@container`: el riel del proyecto (240 px desde md, 64 colapsado)
            le quita ancho al área de `@container/main`; las páginas de [id]
            deben medir este ancho real y no el de main. A 1024 px de ventana,
            dentro de una obra el menú global se repliega a 76 px, así que
            quedan ~708 px útiles con el riel abierto (~884 con el riel
            colapsado); a 768 px, ~528 px. */}
        <div className="@container flex flex-col flex-1 min-w-0">
          {backHref && (
            <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-6 pb-1">
              <BackLink href={backHref} label={backLabel} />
            </div>
          )}
          {children}
        </div>
      </div>
    </ProjectProvider>
  );
}

"use client";

import React, { useEffect, useState, use } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import type { ProjectRecord } from "@/lib/repositories/ProjectRepository";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { ProjectProvider } from "@/contexts/ProjectContext";
import { BackLink } from "@/components/kernel/BackLink";
import { EsqueletoPagina } from "@/components/ui/EsqueletoPagina";
import { B2BButton } from "@/components/b2b";
import { puedeAbrirObra } from "@/lib/domain/proyectos/accesoObra";
import { AvisoObraEjemplo } from "@/components/proyectos/AvisoObraEjemplo";
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";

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
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    // Esperar a que la sesión multi-tenant esté resuelta (evita redirect prematuro)
    if (!user || !sesion) return;
    let activo = true;
    const fetchProject = async () => {
      try {
        const repo = projectApplicationService;
        const p = await repo.getById(resolvedParams.id);
        if (!activo) return;
        // Autorización por organización (canónica) con puente legado por
        // userId para documentos pre-backfill [DEPRECATED→Paso 4].
        if (puedeAbrirObra(p, sesion?.organizationId, user.uid)) {
          setProyecto(p);
        } else {
          setProyecto(null);
        }
      } catch (error) {
        console.error(error);
        if (activo) setProyecto(null);
      } finally {
        if (activo) setLoading(false);
      }
    };
    setLoading(true);
    fetchProject();
    return () => {
      activo = false;
    };
  }, [user, sesion, resolvedParams.id, intento]);

  if (loading) {
    return <EsqueletoPagina mensaje="Cargando la obra" />;
  }

  if (!proyecto) {
    return (
      <div
        role="alert"
        className="mx-auto flex min-h-[50dvh] w-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
      >
        <h1 className="text-titulo font-bold text-[var(--text-primary)]">No se pudo abrir la obra</h1>
        <p className="text-cuerpo text-[var(--text-secondary)]">
          Puede que ya no exista, que pertenezca a otra empresa o que haya fallado la conexión. Puedes reintentar o volver a la lista de proyectos.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <B2BButton variant="outline" onClick={() => router.push("/dashboard/proyectos")}>
            Volver a proyectos
          </B2BButton>
          <B2BButton variant="primary" onClick={() => setIntento((n) => n + 1)}>
            Reintentar
          </B2BButton>
        </div>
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

  // El panel lateral ya ofrece «← Proyectos» y la ficha de la obra: en escritorio
  // repetirlos arriba solo gasta espacio. En el celular el panel está cerrado.
  const yaEnPanel =
    backHref === "/dashboard/proyectos" || backLabel === "Volver al Proyecto";

  return (
    <ProjectProvider proyectoActivo={proyecto as ProjectRecord}>
      {/* El menú de la obra vive en el panel lateral del shell (un solo panel):
          este layout no dibuja otro. `@container` mide el ancho real del
          contenido para las variantes @md: de cada página. */}
      <div data-contenido-obra className="@container flex min-h-0 min-w-0 flex-1 flex-col">
        {backHref && (
          <div
            data-fila-volver={yaEnPanel ? "panel" : "pagina"}
            className="w-full max-w-[1400px] mx-auto px-4 md:px-8 pt-4"
          >
            <BackLink href={backHref} label={backLabel} />
          </div>
        )}
        {esProyectoEjemplo(proyecto) && <AvisoObraEjemplo />}
        {children}
      </div>
    </ProjectProvider>
  );
}

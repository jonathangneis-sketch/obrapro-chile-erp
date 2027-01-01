"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter, usePathname } from "next/navigation";
import { useProject } from "@/contexts/ProjectContext";
import { useToast } from "@/components/ui/Toast";

export const ProjectGuard: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { activeProject } = useProject();
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const pathname = usePathname();

  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Si no hay ID en la URL, este guard no tiene sentido usarlo (o estamos en una ruta base)
    const urlId = params?.id as string | undefined;
    if (!urlId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsReady(true);
      return;
    }

    // Timeout de escape: si el contexto no hidrató en 4s, redirigir a proyectos
    const escapeTimeout = setTimeout(() => {
      toast("No se pudo cargar el proyecto. Redirigiendo...", "error");
      router.push("/dashboard/proyectos");
    }, 4000);

    // Esperar a que el contexto se hidrate inicialmente
    if (!activeProject) {
      return () => clearTimeout(escapeTimeout);
    }

    clearTimeout(escapeTimeout);

    // Si el contexto hidrató pero no corresponde a este proyecto
    if (activeProject.id !== urlId) {
      toast(
        "Inconsistencia de estado: El proyecto activo no coincide con la URL. Redirigiendo...",
        "error",
      );
      setTimeout(() => router.push("/dashboard/proyectos"), 0);
      return;
    }

    // Si el contexto tiene solo datos parciales de "Cargando..." significa que
    // se entró directamente por URL profunda sin tener el proyecto en caché.
    // Redirigimos al dashboard del proyecto para que la data real se cargue.
    if (
      activeProject.nombre === "Cargando..." &&
      pathname !== `/dashboard/proyectos/${urlId}`
    ) {
      toast(
        "Proyecto no encontrado: El proyecto solicitado no existe o no tienes acceso.",
        "error",
      );
      setTimeout(() => router.push(`/dashboard/proyectos/${urlId}`), 0);
      return;
    }

    // Todo coincide y tenemos datos reales
    setIsReady(true);
  }, [activeProject, params, router, toast, pathname]);

  if (!isReady) {
    return (
      <div
        className="flex min-h-[50dvh] w-full items-center justify-center"
        style={{ background: "var(--bg-base)" }}
      >
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-8 h-8 rounded-full border-4 border-t-transparent animate-spin"
            style={{
              borderColor: "var(--primary)",
              borderTopColor: "transparent",
            }}
          />
          <p
            className="text-cuerpo font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            Validando entorno del proyecto...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import { BackLink } from "@/components/kernel/BackLink";
import type { Proyecto } from "./MapComponent";

const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
      Cargando motores de mapeo...
    </div>
  ),
});

export default function MapaProyectosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Proyecto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const projectRepo = new ProjectRepository();
        const docs = await projectRepo.listByOrganization(sesion.organizationId);
        const activeDocs = docs.filter(
          (d) => d.estado === "activo" || d.estado === "pausado",
        );
        setItems(activeDocs as unknown as Proyecto[]);
      } catch (error) {
        console.error("Error fetching proyectos", error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[var(--bg-elevated)]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[var(--status-info)]" />
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Sincronizando satélites...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-[var(--bg-elevated)] p-6 md:p-12">
      {/* Ethereal Background glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-[500px] w-full max-w-[1000px] -translate-x-1/2 opacity-20">
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[color-mix(in_srgb,var(--status-info)_20%,transparent)] via-transparent to-transparent blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1400px] flex-col gap-6 flex-grow">
        {/* BACK BUTTON */}
        <div className="mb-2">
          <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />
        </div>

        {/* HEADER */}
        <div className="flex flex-col gap-6">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--ink)_5%,transparent)] bg-[color-mix(in_srgb,var(--ink)_3%,transparent)] px-3 py-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--status-info)]" />
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                Hub de Operaciones
              </p>
            </div>

            <h1 className="m-0 text-5xl font-black tracking-tighter text-[var(--text-primary)] md:text-6xl">
              Mapa de <span className="font-serif font-normal italic text-[var(--status-info)]">Obras</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base font-medium leading-relaxed text-[var(--text-muted)]">
              Ubicación satelital y distribución geográfica en tiempo real de todos los proyectos activos en el portafolio.
            </p>
          </div>
        </div>

        {/* MAP CONTAINER */}
        <div className="mt-4 flex flex-grow flex-col rounded-none border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] p-2">
          <div className="relative h-full min-h-[600px] w-full overflow-hidden rounded-none border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] bg-[var(--bg-surface)] shadow-sm">
            <MapComponent proyectos={items} />
          </div>
        </div>
      </div>
    </div>
  );
}

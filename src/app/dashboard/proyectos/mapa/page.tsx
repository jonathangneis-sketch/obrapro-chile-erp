"use client";
import { toast } from "sonner";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import type { Proyecto } from "./MapComponent";

const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => <div style={{height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)"}}>Cargando mapa...</div>,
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
      <div style={{ padding: "24px", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando datos geográficos...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "transparent", minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* HEADER */}
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "28px", fontWeight: 700, color: "var(--text-primary)", margin: 0, display: "flex", alignItems: "center", gap: "12px" }}>
            <MapPin size={28} color="var(--primary)" /> Mapa de Obras
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px", marginTop: "4px" }}>
            Ubicación satelital y distribución geográfica de los proyectos activos.
          </p>
        </div>
      </div>

      <div style={{ flexGrow: 1, background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden", minHeight: "600px" }}>
        <MapComponent proyectos={items} />
      </div>
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

// Importación dinámica de Leaflet para evitar errores SSR (window is not defined)
const MapComponent = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)]">
      <Loader2 className="w-8 h-8 animate-spin mb-4 text-[var(--status-info)]" />
      <span className="text-sm font-mono">Cargando motor cartográfico...</span>
    </div>
  ),
});

export default function MapViewer({
  lat = -38.7359,
  lng = -72.5904,
  title = "Proyecto",
  height = 400,
}: {
  lat?: number;
  lng?: number;
  title?: string;
  height?: number | string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <div
      style={{ height, width: "100%" }}
      className="rounded-xl overflow-hidden relative border border-[var(--border-default)] shadow-xl"
    >
      <MapComponent lat={lat} lng={lng} title={title} />
    </div>
  );
}

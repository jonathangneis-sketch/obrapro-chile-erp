"use client";

import { useGeolocation } from "@/hooks/useGeolocation";
import MapViewer from "@/components/kernel/MapViewer";
import { EngineeringCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";
import { MapPin, Navigation, Crosshair } from "lucide-react";

export function PanelGeolocalizacion() {
  const geo = useGeolocation();

  // Coordenadas fijas del Jardín Infantil en Temuco (ejemplo de obra)
  const defaultLat = -38.7359;
  const defaultLng = -72.5904;

  const userLat = geo.lat || defaultLat;
  const userLng = geo.lng || defaultLng;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Panel Izquierdo: Info del GPS y Operarios */}
      <div className="lg:col-span-4 space-y-6">
        <EngineeringCard
          title="Módulo GPS de Terreno"
          subtitle="Localización en tiempo real"
          variant="cyan"
        >
          <div className="mt-6 space-y-4">
            <div
              className={cn(
                "p-5 border rounded-2xl",
                "bg-[var(--bg-surface)] border-[var(--border-default)]",
              )}
            >
              <div className="flex items-center justify-between mb-4">
                <span
                  className={cn(
                    "text-[10px] font-black uppercase tracking-widest",
                    "text-[var(--text-muted)]",
                  )}
                >
                  Precisión Satelital
                </span>
                <Navigation
                  size={14}
                  className={
                    geo.loading
                      ? "animate-pulse text-yellow-500"
                      : "text-green-500"
                  }
                />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-[var(--text-primary)] font-mono">
                  {geo.accuracy ? `±${Math.round(geo.accuracy)}` : "--"}
                </span>
                <span className="text-xs font-bold text-[var(--text-secondary)]">metros</span>
              </div>
            </div>

            <div
              className={cn(
                "p-5 border rounded-2xl",
                "bg-[var(--bg-surface)] border-[var(--border-default)]",
              )}
            >
              <div className="flex items-center justify-between mb-4">
                <span
                  className={cn(
                    "text-[10px] font-black uppercase tracking-widest",
                    "text-[var(--text-muted)]",
                  )}
                >
                  Coordenadas Actuales
                </span>
                <MapPin size={14} className="text-blue-500" />
              </div>
              <div className="space-y-2 font-mono text-sm text-[var(--text-secondary)]">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">LAT:</span>
                  <span>{geo.lat ? geo.lat.toFixed(6) : "Obteniendo..."}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">LNG:</span>
                  <span>{geo.lng ? geo.lng.toFixed(6) : "Obteniendo..."}</span>
                </div>
              </div>
            </div>

            <button
              onClick={geo.retry}
              className="w-full flex items-center justify-center gap-3 py-4 rounded-xl bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20"
            >
              <Crosshair size={16} /> Forzar Actualización GPS
            </button>

            {geo.error && (
              <div className="p-4 rounded-xl bg-red-900/20 border border-red-900/50 text-red-500 text-xs font-bold">
                Error GPS: {geo.error}
              </div>
            )}
          </div>
        </EngineeringCard>

        <EngineeringCard
          title="Cuadrillas Activas"
          subtitle="Operarios en Radio de Obra"
          variant="orange"
        >
          <div className="mt-6 space-y-3">
            {[
              {
                name: "Roberto Gómez",
                cargo: "Jefe de Terreno",
                status: "En Zona",
                color: "text-green-500",
              },
              {
                name: "Carmen Tapia",
                cargo: "Admin. Obra",
                status: "En Zona",
                color: "text-green-500",
              },
              {
                name: "Mario Silva",
                cargo: "Montajista",
                status: "Fuera de Zona",
                color: "text-red-500",
              },
            ].map((w, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center justify-between p-3 border rounded-xl",
                  "bg-[var(--bg-surface)] border-[var(--border-default)]",
                )}
              >
                <div>
                  <p className="text-xs font-bold text-[var(--text-primary)]">{w.name}</p>
                  <p className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] mt-1">
                    {w.cargo}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-black uppercase tracking-widest ${w.color}`}
                >
                  {w.status}
                </span>
              </div>
            ))}
          </div>
        </EngineeringCard>
      </div>

      {/* Panel Derecho: Mapa */}
      <div className="lg:col-span-8">
        <EngineeringCard
          title="Vista Satelital"
          subtitle="Geofencing de la Obra (100m Radio)"
          variant="navy"
        >
          <div
            className="mt-6 w-full rounded-2xl overflow-hidden border border-[var(--border-default)]"
            style={{ height: "600px" }}
          >
            <MapViewer
              lat={userLat}
              lng={userLng}
              title="Mi Ubicación / Obra"
              height="100%"
            />
          </div>
        </EngineeringCard>
      </div>
    </div>
  );
}

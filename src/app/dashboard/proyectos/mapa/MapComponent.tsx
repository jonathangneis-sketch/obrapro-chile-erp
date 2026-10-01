"use client";

import React from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix leafet default icon issue in React
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })
  ._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

export interface Proyecto {
  id: string;
  nombre: string;
  cliente: string;
  comuna: string;
  region: string;
  estado: string;
  /** Solo se dibujan obras con coordenadas reales (propias o geocodificadas). */
  lat: number;
  lng: number;
}

export default function MapComponent({ proyectos }: { proyectos: Proyecto[] }) {
  const defaultCenter: [number, number] = [-33.4489, -70.6693]; // Santiago, Chile

  return (
    <MapContainer
      center={defaultCenter}
      zoom={5}
      style={{ height: "100%", width: "100%", zIndex: 1 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {proyectos
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
        .map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]}>
            <Popup>
              <strong>{p.nombre}</strong>
              <br />
              {[p.comuna, p.region].filter(Boolean).join(", ")}
              <br />
              <span style={{ color: "var(--primary)", fontWeight: 600 }}>{p.estado}</span>
            </Popup>
          </Marker>
        ))}
    </MapContainer>
  );
}

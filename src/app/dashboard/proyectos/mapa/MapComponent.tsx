"use client";

import React from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Marcador propio, dibujado con CSS: antes se cargaban los íconos de Leaflet
// desde cdnjs, pero la política de seguridad (CSP, img-src) bloquea ese
// dominio y las obras quedaban en el mapa sin marcador visible.
const MARCADOR_OBRA = L.divIcon({
  className: "",
  html:
    '<span style="display:block;width:18px;height:18px;border-radius:9999px;' +
    "background:var(--ink);border:3px solid var(--bg-surface);" +
    'box-shadow:0 1px 3px rgba(0,0,0,.35)"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -10],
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
          <Marker key={p.id} position={[p.lat, p.lng]} icon={MARCADOR_OBRA}>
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

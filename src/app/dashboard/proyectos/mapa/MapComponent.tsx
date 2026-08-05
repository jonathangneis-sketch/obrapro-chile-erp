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
  lat?: number;
  lng?: number;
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
      {proyectos.map((p) => {
        let lat = p.lat || defaultCenter[0];
        let lng = p.lng || defaultCenter[1];

        // Give a little offset based on id to prevent exact overlapping for demo
        if (!p.lat && !p.lng) {
          let hash = 0;
          for (let i = 0; i < p.id.length; i++) {
            hash = p.id.charCodeAt(i) + ((hash << 5) - hash);
          }
          lat += (hash % 100) / 1000;
          lng += ((hash >> 2) % 100) / 1000;
        }

        return (
          <Marker key={p.id} position={[lat, lng]}>
            <Popup>
              <strong>{p.nombre}</strong>
              <br />
              {p.comuna}, {p.region}
              <br />
              <span style={{ textTransform: "capitalize", color: "var(--primary)", fontWeight: 600 }}>{p.estado}</span>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

"use client";

import React from "react";
import { UserPlus, Phone, CheckSquare, MessageSquare, FileText } from "lucide-react";

interface Activity {
  id: string;
  type: "call" | "meeting" | "deal" | "contact" | "ticket";
  description: string;
  time: string;
}

const ACTIVITIES: Activity[] = [
  {
    id: "1",
    type: "deal",
    description: "Negociación con Obra Santa Lucia avanzada",
    time: "Hace 2 horas",
  },
  {
    id: "2",
    type: "call",
    description: "Llamada con Jorge Garcia agendada",
    time: "Hace 3 horas",
  },
  {
    id: "3",
    type: "contact",
    description: "Nuevo contacto agregado: Empresa Constructora VIP",
    time: "Ayer",
  },
  {
    id: "4",
    type: "file",
    description: "Cotización enviada para Proyecto Av. del Mar",
    time: "Ayer",
  } as any,
  {
    id: "5",
    type: "ticket",
    description: "Ticket de postventa resuelto: Proyecto Las Lomas",
    time: "Hace 2 días",
  },
];

const ICONS: Record<string, React.ReactNode> = {
  call: <Phone size={14} />,
  deal: <CheckSquare size={14} />,
  contact: <UserPlus size={14} />,
  ticket: <MessageSquare size={14} />,
  file: <FileText size={14} />,
};

const COLORS: Record<string, { bg: string; color: string }> = {
  call: { bg: "rgba(139, 92, 246, 0.15)", color: "rgb(139, 92, 246)" }, // purple
  deal: { bg: "rgba(14, 165, 233, 0.15)", color: "rgb(14, 165, 233)" }, // blue
  contact: { bg: "rgba(34, 197, 94, 0.15)", color: "rgb(34, 197, 94)" }, // green
  ticket: { bg: "rgba(244, 63, 94, 0.15)", color: "rgb(244, 63, 94)" }, // rose
  file: { bg: "rgba(249, 115, 22, 0.15)", color: "rgb(249, 115, 22)" }, // orange
};

export function ActivityFeed() {
  return (
    <div
      style={{
        background: "#ffffff",
        borderRadius: "24px",
        padding: "32px",
        display: "flex",
        flexDirection: "column",
        border: "1px solid rgba(0,0,0,0.04)",
        boxShadow: "0 4px 24px rgba(0,0,0,0.02)",
      }}
    >
      <h3
        style={{
          fontSize: "18px",
          fontWeight: 800,
          color: "var(--text-primary)",
          letterSpacing: "-0.02em",
          margin: "0 0 24px 0",
        }}
      >
        Actividades Recientes
      </h3>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {ACTIVITIES.map((act) => {
          const t = COLORS[act.type] || COLORS.deal;
          return (
            <div key={act.id} style={{ display: "flex", gap: "16px", alignItems: "flex-start" }}>
              <div
                style={{
                  minWidth: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: t.bg,
                  color: t.color,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {ICONS[act.type]}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "var(--text-primary)",
                    lineHeight: 1.4,
                  }}
                >
                  {act.description}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "11px",
                    color: "var(--text-muted)",
                  }}
                >
                  {act.time}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

import Link from "next/link";
import { AlertTriangle, ChevronRight } from "lucide-react";

// Centro de Operaciones — card "Alertas Activas"

const ALERTS = [
  {
    title: "Instalación Eléctrica (RIC)",
    desc: "Falta cargar memoria de cálculo",
    badge: "Hoy",
    badgeColor: "#DC2626",
    badgeBg: "#FEF2F2",
  },
  {
    title: "Avance Programado",
    desc: "Actividad Fundaciones con retraso",
    badge: "2 días",
    badgeColor: "#D97706",
    badgeBg: "#FFFBEB",
  },
  {
    title: "Presupuesto",
    desc: "Partida Hormigón G-25 sobre el 90%",
    badge: "3 días",
    badgeColor: "#D97706",
    badgeBg: "#FFFBEB",
  },
];

export function ActiveAlerts() {
  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-3 flex-1">
        {ALERTS.map((alert, i) => (
          <div
            key={i}
            className="flex items-start gap-3 p-3 rounded-lg"
            style={{ background: "#FFFBEB", border: "1px solid #FDE68A" }}
          >
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
              style={{ background: "#FEF3C7" }}
            >
              <AlertTriangle size={13} color="#D97706" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold truncate" style={{ color: "#1E3A5F" }}>
                {alert.title}
              </p>
              <p className="text-[10px] mt-0.5 line-clamp-2" style={{ color: "#6B7280" }}>
                {alert.desc}
              </p>
            </div>
            <span
              className="flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: alert.badgeBg, color: alert.badgeColor }}
            >
              {alert.badge}
            </span>
          </div>
        ))}
      </div>

      <Link href="#" className="flex items-center gap-1 mt-3 text-[11px] font-semibold hover:underline" style={{ color: "#2D6BE4" }}>
        Ver todas las alertas
        <ChevronRight size={12} />
      </Link>
    </div>
  );
}

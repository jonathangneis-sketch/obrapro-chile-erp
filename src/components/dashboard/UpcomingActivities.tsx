import Link from "next/link";
import { ChevronRight } from "lucide-react";

// Centro de Operaciones — card "Próximas Actividades"

const ACTIVITIES = [
  { day: "26", month: "MAY", name: "Reunión de Coordinación",    time: "09:00 AM" },
  { day: "28", month: "MAY", name: "Hormigonado Fundaciones",     time: "08:00 AM" },
  { day: "30", month: "MAY", name: "Inspección Obra Gruesa",      time: "11:00 AM" },
  { day: "02", month: "JUN", name: "Instalación Eléctrica — Etapa 1", time: "08:00 AM" },
  { day: "05", month: "JUN", name: "Revisión de Avance",          time: "10:00 AM" },
];

export function UpcomingActivities() {
  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-2 flex-1">
        {ACTIVITIES.map((act, i) => (
          <div key={i} className="flex items-center gap-3">
            {/* Date badge */}
            <div
              className="flex flex-col items-center justify-center w-9 h-9 rounded-lg flex-shrink-0"
              style={{ background: "#EEF4FF", border: "1px solid #BFDBFE" }}
            >
              <span
                className="text-[14px] font-extrabold leading-none"
                style={{ color: "#2D6BE4", fontFamily: "var(--font-jetbrains, monospace)" }}
              >
                {act.day}
              </span>
              <span className="text-[7px] font-bold tracking-wider mt-0.5" style={{ color: "#93C5FD" }}>
                {act.month}
              </span>
            </div>

            {/* Activity info */}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold truncate" style={{ color: "#1E3A5F" }}>
                {act.name}
              </p>
              <p className="text-[9px] mt-0.5 font-medium" style={{ color: "#94A3B8" }}>
                {act.time}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Link href="#" className="flex items-center gap-1 mt-3 text-[11px] font-semibold hover:underline" style={{ color: "#2D6BE4" }}>
        Ver calendario completo
        <ChevronRight size={12} />
      </Link>
    </div>
  );
}

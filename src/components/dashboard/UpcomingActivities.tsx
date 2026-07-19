import Link from "next/link";
import { ChevronRight, Calendar } from "lucide-react";

// Centro de Operaciones — card "Próximas Actividades" (datos reales del Gantt)

const MESES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

export interface ActivityItem {
  nombre: string;
  inicio: string; // ISO date string "yyyy-MM-dd"
  responsable?: string;
  avance: number; // 0-100
  esRutaCritica?: boolean;
}

export interface UpcomingActivitiesProps {
  activities: ActivityItem[];
}

export function UpcomingActivities({ activities }: UpcomingActivitiesProps) {
  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <Calendar size={28} style={{ color: "#94A3B8" }} />
        <p className="text-[11px] font-bold" style={{ color: "#94A3B8" }}>
          Sin actividades programadas
        </p>
        <Link
          href="/dashboard/programacion"
          className="text-[10px] font-semibold hover:underline"
          style={{ color: "#2D6BE4" }}
        >
          Ir a Programación →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-2 flex-1">
        {activities.slice(0, 5).map((act, i) => {
          const d = new Date(act.inicio + "T12:00:00");
          const dia = String(d.getDate()).padStart(2, "0");
          const mes = MESES[d.getMonth()] ?? "—";
          const isCrit = act.esRutaCritica;

          return (
            <div key={i} className="flex items-center gap-3">
              {/* Date badge */}
              <div
                className="flex flex-col items-center justify-center w-9 h-9 rounded-lg flex-shrink-0"
                style={{
                  background: isCrit ? "#FEF2F2" : "#EEF4FF",
                  border: `1px solid ${isCrit ? "#FECACA" : "#BFDBFE"}`,
                }}
              >
                <span
                  className="text-[14px] font-extrabold leading-none"
                  style={{
                    color: isCrit ? "#DC2626" : "#2D6BE4",
                    fontFamily: "var(--font-jetbrains, monospace)",
                  }}
                >
                  {dia}
                </span>
                <span
                  className="text-[7px] font-bold tracking-wider mt-0.5"
                  style={{ color: isCrit ? "#FCA5A5" : "#93C5FD" }}
                >
                  {mes}
                </span>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p
                  className="text-[11px] font-semibold truncate"
                  style={{ color: "#1E3A5F" }}
                >
                  {act.nombre}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  {act.responsable && (
                    <p
                      className="text-[9px] font-medium"
                      style={{ color: "#94A3B8" }}
                    >
                      {act.responsable}
                    </p>
                  )}
                  {isCrit && (
                    <span
                      className="text-[8px] font-bold px-1 rounded"
                      style={{ background: "#FEE2E2", color: "#DC2626" }}
                    >
                      CRÍTICA
                    </span>
                  )}
                </div>
              </div>

              {/* Avance */}
              <span
                className="text-[10px] font-bold tabular-nums flex-shrink-0"
                style={{
                  color:
                    act.avance === 100
                      ? "#16A34A"
                      : act.avance > 0
                        ? "#D97706"
                        : "#94A3B8",
                  fontFamily: "var(--font-jetbrains, monospace)",
                }}
              >
                {act.avance}%
              </span>
            </div>
          );
        })}
      </div>

      <Link
        href="/dashboard/programacion"
        className="flex items-center gap-1 mt-3 text-[11px] font-semibold hover:underline"
        style={{ color: "#2D6BE4" }}
      >
        Ver carta Gantt completa <ChevronRight size={12} />
      </Link>
    </div>
  );
}

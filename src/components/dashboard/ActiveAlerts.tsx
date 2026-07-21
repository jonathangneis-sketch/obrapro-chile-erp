import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronRight } from "lucide-react";

// Centro de Operaciones — card "Alertas Activas" (datos reales)

export interface AlertItem {
  title: string;
  desc: string;
  badge: string;
  severity: "alta" | "media" | "info";
  href?: string;
}

export interface ActiveAlertsProps {
  alerts: AlertItem[];
}

const SEVERITY_STYLE: Record<
  AlertItem["severity"],
  {
    bg: string;
    border: string;
    iconBg: string;
    iconColor: string;
    badgeBg: string;
    badgeColor: string;
  }
> = {
  alta: {
    bg: "#FEF2F2",
    border: "#FECACA",
    iconBg: "#FEE2E2",
    iconColor: "#DC2626",
    badgeBg: "#FEE2E2",
    badgeColor: "#DC2626",
  },
  media: {
    bg: "#FFFBEB",
    border: "#FDE68A",
    iconBg: "#FEF3C7",
    iconColor: "#D97706",
    badgeBg: "#FEF3C7",
    badgeColor: "#D97706",
  },
  info: {
    bg: "#EFF6FF",
    border: "#BFDBFE",
    iconBg: "#DBEAFE",
    iconColor: "#2D6BE4",
    badgeBg: "#DBEAFE",
    badgeColor: "#2D6BE4",
  },
};

export function ActiveAlerts({ alerts }: ActiveAlertsProps) {
  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
        <CheckCircle2 size={28} style={{ color: "#16A34A" }} />
        <p className="text-[11px] font-bold" style={{ color: "#16A34A" }}>
          Sin alertas activas
        </p>
        <p className="text-[10px]" style={{ color: "#9CA3AF" }}>
          Todos los módulos están al día
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-3 flex-1">
        {alerts.slice(0, 4).map((alert, i) => {
          const s = SEVERITY_STYLE[alert.severity];
          return (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-lg"
              style={{ background: s.bg, border: `1px solid ${s.border}` }}
            >
              <div
                className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{ background: s.iconBg }}
              >
                <AlertTriangle size={13} color={s.iconColor} />
              </div>
              <div className="flex-1 min-w-0">
                <p
                  className="text-[11px] font-bold truncate"
                  style={{ color: "#1E3A5F" }}
                >
                  {alert.title}
                </p>
                <p
                  className="text-[10px] mt-0.5 line-clamp-2"
                  style={{ color: "#6B7280" }}
                >
                  {alert.desc}
                </p>
              </div>
              <span
                className="flex-shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: s.badgeBg, color: s.badgeColor }}
              >
                {alert.badge}
              </span>
            </div>
          );
        })}
      </div>

      {alerts.length > 4 && (
        <p
          className="text-[10px] mt-2 font-semibold"
          style={{ color: "#94A3B8" }}
        >
          +{alerts.length - 4} alertas más
        </p>
      )}

      {/* Vista consolidada global de permisos/alertas aún no existe como ruta.
          En vez de un enlace muerto a /dashboard/permisos (404), se enlaza al
          portafolio de proyectos, donde viven los permisos por obra. */}
      <Link
        href="/dashboard/proyectos"
        className="flex items-center gap-1 mt-3 text-[11px] font-semibold hover:underline"
        style={{ color: "#2D6BE4" }}
      >
        Ir a proyectos <ChevronRight size={12} />
      </Link>
    </div>
  );
}

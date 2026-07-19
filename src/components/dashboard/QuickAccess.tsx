import Link from "next/link";
import {
  FileText,
  DollarSign,
  Calendar,
  Paperclip,
  BarChart2,
  ChevronRight,
  Clock,
} from "lucide-react";

// Centro de Operaciones — card "Accesos Rápidos + Documentos Recientes"

const QUICK_ACTIONS = [
  {
    icon: FileText,
    label: "Nuevo Proyecto",
    href: "#",
    color: "#2D6BE4",
    bg: "#EEF4FF",
  },
  {
    icon: DollarSign,
    label: "Nuevo Presupuesto",
    href: "/dashboard/proyectos",
    color: "#16A34A",
    bg: "#F0FDF4",
  },
  {
    icon: Calendar,
    label: "Nueva Actividad",
    href: "#",
    color: "#D97706",
    bg: "#FFFBEB",
  },
  {
    icon: Paperclip,
    label: "Cargar Documento",
    href: "#",
    color: "#7C3AED",
    bg: "#F5F3FF",
  },
  {
    icon: BarChart2,
    label: "Generar Reporte",
    href: "#",
    color: "#0284C7",
    bg: "#F0F9FF",
  },
];

// ⚠ Antes esta lista era un mock estático (Math.random-free pero igual de
// fabricado): 4 nombres de archivo hardcodeados que TODOS los usuarios
// veían siempre, sin relación con lo que realmente subieron. No existe hoy
// una consulta real de "documentos recientes cross-proyecto" verificada, y
// este componente no se usa en ninguna página live (no hay imports de
// QuickAccess en el resto del código) — se deja el bloque vacío en vez de
// datos falsos para no fabricar contenido si en el futuro se monta.
const DOCUMENTS: { emoji: string; name: string; time: string }[] = [];

export function QuickAccess() {
  return (
    <div className="flex flex-col h-full gap-4">
      {/* Quick actions grid */}
      <div>
        <div className="grid grid-cols-2 gap-2">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.label} href={action.href}>
              <div
                className="flex items-center gap-2 px-3 py-2.5 rounded-lg transition-colors hover:opacity-80"
                style={{
                  background: action.bg,
                  border: `1px solid ${action.color}20`,
                }}
              >
                <action.icon
                  size={14}
                  color={action.color}
                  className="flex-shrink-0"
                />
                <span
                  className="text-[10px] font-semibold leading-tight"
                  style={{ color: action.color }}
                >
                  {action.label}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t" style={{ borderColor: "#E2E8F0" }} />

      {/* Recent documents */}
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <p className="text-[11px] font-bold" style={{ color: "#1E3A5F" }}>
            Documentos Recientes
          </p>
          <Link
            href="#"
            className="flex items-center gap-0.5 text-[10px] font-medium hover:underline"
            style={{ color: "#2D6BE4" }}
          >
            Ver todos <ChevronRight size={10} />
          </Link>
        </div>

        <div className="space-y-2">
          {DOCUMENTS.length === 0 && (
            <p className="text-[10px]" style={{ color: "#94A3B8" }}>
              Sin documentos recientes.
            </p>
          )}
          {DOCUMENTS.map((doc, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <span className="text-[16px] flex-shrink-0">{doc.emoji}</span>
              <div className="flex-1 min-w-0">
                <p
                  className="text-[10px] font-medium truncate"
                  style={{ color: "#374151" }}
                >
                  {doc.name}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Clock size={9} style={{ color: "#94A3B8" }} />
                <span className="text-[9px]" style={{ color: "#94A3B8" }}>
                  {doc.time}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

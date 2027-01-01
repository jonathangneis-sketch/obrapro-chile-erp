"use client";

import React, { useState } from "react";
import { LogIn, KeyRound, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";

export interface ActividadItem {
  id: string | number;
  action: string;
  detail: string;
  date: string;
  /** "sesion" | "seguridad" | "alerta": decide ícono y color (tokens, no hex). */
  icon: string;
  color: "info" | "success" | "warning" | "error";
}

const VISIBLES_INICIAL = 5;

const COLOR_TOKEN: Record<ActividadItem["color"], string> = {
  info: "var(--status-info)",
  success: "var(--status-success)",
  warning: "var(--status-warning)",
  error: "var(--status-error)",
};

/**
 * Lista de actividad reciente de la cuenta. El contenedor (tarjeta + título)
 * lo pone la página; aquí solo va la lista. "Ver más" expande el resto de los
 * registros ya cargados (antes el botón no hacía nada).
 */
export function ProfileActivityFeed({
  actividades,
  cargando = false,
  error,
}: {
  actividades: ActividadItem[];
  cargando?: boolean;
  error?: string | null;
}) {
  const [expandido, setExpandido] = useState(false);

  const getIcon = (iconName: string, color: string) => {
    const props = { size: 16, className: "mt-2 shrink-0", style: { color } };
    switch (iconName) {
      case "ShieldCheck":
        return <KeyRound {...props} />;
      case "ShieldAlert":
        return <AlertTriangle {...props} />;
      default:
        return <LogIn {...props} />;
    }
  };

  if (cargando) {
    return (
      <div className="flex justify-center items-center py-8 text-[var(--text-muted)] text-caption font-mono uppercase tracking-widest">
        Cargando actividad...
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="py-6 text-caption font-mono text-[var(--status-error)] leading-relaxed"
      >
        {error}
      </div>
    );
  }

  if (actividades.length === 0) {
    return (
      <div className="flex justify-center items-center py-8 text-[var(--text-muted)] text-caption font-mono">
        No hay actividad reciente.
      </div>
    );
  }

  const visibles = expandido ? actividades : actividades.slice(0, VISIBLES_INICIAL);
  const hayMas = actividades.length > VISIBLES_INICIAL;

  return (
    <div className="flex flex-col">
      {visibles.map((item, idx) => (
        <div
          key={item.id}
          className={`flex items-start gap-4 py-4 ${
            idx !== visibles.length - 1 ? "border-b border-[var(--border-subtle)]" : ""
          }`}
        >
          {getIcon(item.icon, COLOR_TOKEN[item.color])}
          <div className="flex flex-col min-w-0">
            <span className="text-caption font-mono font-bold text-[var(--text-primary)] break-words">
              {item.action}
            </span>
            <span className="text-caption font-mono text-[var(--text-muted)] break-words">
              {item.date}
              {item.detail ? ` - ${item.detail}` : ""}
            </span>
          </div>
        </div>
      ))}

      {hayMas && (
        <div className="pt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setExpandido((v) => !v)}
            className="text-[var(--primary)] text-caption font-mono font-bold uppercase tracking-widest flex items-center gap-2 cursor-pointer"
          >
            {expandido ? (
              <>
                Ver menos <ChevronUp size={14} />
              </>
            ) : (
              <>
                Ver más ({actividades.length - VISIBLES_INICIAL}) <ChevronDown size={14} />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

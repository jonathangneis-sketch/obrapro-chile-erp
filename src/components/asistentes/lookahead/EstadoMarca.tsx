import { Ban, CircleCheck, TriangleAlert } from "lucide-react";
import type { EstadoActividad } from "@/lib/domain/asistentes/lookahead/tipos";
import { ETIQUETA_ESTADO_UI } from "./estilos";

const ICONO = { lista: CircleCheck, con_restriccion: TriangleAlert, bloqueada: Ban } as const;

/**
 * Estado de una actividad: SIEMPRE ícono + texto (nunca solo color). La
 * bloqueada lleva el texto en negrita y el borde más grueso en la tarjeta.
 */
export function EstadoMarca({ estado, className = "" }: { estado: EstadoActividad; className?: string }) {
  const Icono = ICONO[estado];
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] ${
        estado === "bloqueada" ? "underline decoration-2 underline-offset-4" : ""
      } ${className}`}
    >
      <Icono size={13} aria-hidden className="shrink-0" />
      {ETIQUETA_ESTADO_UI[estado]}
    </span>
  );
}

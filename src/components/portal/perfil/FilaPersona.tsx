import React from "react";
import { Mail, Phone } from "lucide-react";
import { marcarTelefono } from "@/lib/portal/perfil/formato";

export interface Persona {
  id: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  emailEmpresa: string | null;
  telefonoEmpresa: string | null;
}

const ENLACE =
  "inline-flex min-h-12 items-center gap-2 border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3 text-[14px] font-medium text-[var(--pt-text)] hover:bg-[var(--pt-elevated)]";

/** Compañero del directorio: nombre, cargo y su contacto de empresa, a un toque. */
export function FilaPersona({ persona }: { persona: Persona }) {
  const iniciales = `${persona.nombres.charAt(0)}${persona.apellidos.charAt(0)}`.toUpperCase();
  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pt-border)] font-mono text-[13px] font-bold text-[var(--pt-text-soft)]"
        >
          {iniciales || "–"}
        </span>
        <div className="min-w-0">
          <p className="break-words text-[15px] font-semibold leading-snug text-[var(--pt-text)]">
            {persona.nombres} {persona.apellidos}
          </p>
          <p className="text-[13px] text-[var(--pt-text-muted)]">{persona.cargo}</p>
        </div>
      </div>
      {(persona.telefonoEmpresa || persona.emailEmpresa) && (
        <div className="flex flex-wrap gap-2">
          {persona.telefonoEmpresa && (
            <a href={`tel:${marcarTelefono(persona.telefonoEmpresa)}`} className={ENLACE}>
              <Phone size={16} aria-hidden />
              <span className="pt-num">{persona.telefonoEmpresa}</span>
            </a>
          )}
          {persona.emailEmpresa && (
            <a href={`mailto:${persona.emailEmpresa}`} className={`${ENLACE} min-w-0`}>
              <Mail size={16} className="shrink-0" aria-hidden />
              <span className="break-all">{persona.emailEmpresa}</span>
            </a>
          )}
        </div>
      )}
    </li>
  );
}

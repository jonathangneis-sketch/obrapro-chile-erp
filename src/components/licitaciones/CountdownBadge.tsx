import { formatFechaConOpciones } from "@/lib/formato";
import React from "react";

interface CountdownProps {
  fechaCierre: Date;
}

export const CountdownBadge: React.FC<CountdownProps> = ({ fechaCierre }) => {
  // Fecha ausente o corrupta: antes mostraba "Faltan NaN días".
  if (!(fechaCierre instanceof Date) || Number.isNaN(fechaCierre.getTime())) {
    return (
      <span className="text-[var(--text-muted)] px-2 py-1 text-xs">
        Sin fecha de cierre
      </span>
    );
  }
  const ahora = new Date();
  const diferenciaMs = fechaCierre.getTime() - ahora.getTime();
  const horasRestantes = Math.floor(diferenciaMs / (1000 * 60 * 60));
  const diasRestantes = Math.floor(horasRestantes / 24);

  if (diferenciaMs <= 0) {
    return (
      <span className="bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-1 rounded text-xs">
        Cerrada
      </span>
    );
  }

  // Zona de Muerte: Menos de 72 horas
  if (horasRestantes < 72) {
    const fechaSugerida = new Date(fechaCierre.getTime() - 24 * 60 * 60 * 1000);
    return (
      <div className="flex flex-col gap-1 w-full">
        <span className="bg-[var(--status-error)] text-[var(--bg-surface)] font-bold px-2 py-1 rounded text-xs animate-pulse inline-block w-fit">
          ⚠️ Faltan {horasRestantes} hrs
        </span>
        <span className="text-[10px] text-[var(--status-error)] font-semibold leading-tight">
          Sugerencia: {formatFechaConOpciones(fechaSugerida)} (Evita caídas MP)
        </span>
      </div>
    );
  }

  return (
    <span className="bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] px-2 py-1 rounded text-xs font-medium inline-block w-fit">
      Faltan {diasRestantes} días
    </span>
  );
};

import { AlertTriangle } from "lucide-react";

/**
 * Franja de aviso cuando una carga parcial falló: la pantalla muestra lo que
 * sí llegó, pero deja a la vista que las cifras pueden estar incompletas
 * (nunca seguir en silencio con datos que parecen completos).
 */
export function AvisoCarga({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-4 border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] p-4"
    >
      <AlertTriangle
        size={16}
        aria-hidden
        className="shrink-0 text-[var(--status-warning)]"
      />
      <p className="m-0 min-w-0 text-caption font-semibold text-[var(--status-warning)]">
        {children}
      </p>
    </div>
  );
}

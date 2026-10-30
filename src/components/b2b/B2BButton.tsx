import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Botón canónico del ERP. Un solo set de tamaños para toda la app:
 *  - sm: 32 px de alto (acciones dentro de tablas y filas).
 *  - md: 40 px (por defecto; formularios, pies de modal, barras de acción).
 *  - lg: 48 px (acción principal en móvil / portal del trabajador).
 *  - icono: cuadrado de 40 px (cerrar, menú, acciones de una fila).
 * Variantes: primary (tinta), outline, ghost y peligro (acciones destructivas
 * o con efecto legal). `cargando` muestra el spinner y bloquea el doble clic.
 */
type Variante = "primary" | "outline" | "ghost" | "peligro";
type Tamano = "sm" | "md" | "lg" | "icono";

interface B2BButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variante;
  tamano?: Tamano;
  icon?: React.ElementType;
  cargando?: boolean;
}

const VARIANTES: Record<Variante, string> = {
  primary:
    "bg-[var(--text-primary)] text-[var(--bg-surface)] border border-[var(--text-primary)] hover:opacity-90",
  outline:
    "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--text-primary)] hover:bg-[var(--bg-elevated)]",
  ghost: "bg-transparent text-[var(--text-primary)] border border-transparent hover:bg-[var(--bg-elevated)]",
  peligro:
    "bg-[var(--status-error)] text-[var(--bg-surface)] border border-[var(--status-error)] hover:opacity-90",
};

export const TAMANOS_BOTON: Record<Tamano, string> = {
  sm: "min-h-8 px-3 text-[10px]",
  md: "min-h-10 px-4 text-[10px]",
  lg: "min-h-12 px-6 text-[11px]",
  icono: "h-10 w-10 p-0 text-[10px]",
};

export const B2BButton = React.forwardRef<HTMLButtonElement, B2BButtonProps>(
  (
    { className, variant = "primary", tamano = "md", icon: Icon, cargando = false, disabled, children, ...props },
    ref,
  ) => {
    const tamIcono = tamano === "lg" ? 16 : 14;
    return (
      <button
        ref={ref}
        disabled={disabled || cargando}
        aria-busy={cargando || undefined}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 font-mono font-bold uppercase tracking-widest transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40",
          VARIANTES[variant],
          TAMANOS_BOTON[tamano],
          className,
        )}
        {...props}
      >
        {cargando ? (
          <Loader2 size={tamIcono} className="animate-spin" aria-hidden />
        ) : (
          Icon && <Icon size={tamIcono} aria-hidden />
        )}
        {children}
      </button>
    );
  },
);
B2BButton.displayName = "B2BButton";

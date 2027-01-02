import React from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Botón canónico del ERP. Un solo set de tamaños para toda la app:
 *  - sm: 32 px de alto (acciones dentro de tablas y filas).
 *  - md: 40 px (por defecto; formularios, pies de modal, barras de acción).
 *  - lg: 48 px (acción principal en móvil / portal del trabajador).
 *  - icono: cuadrado de 40 px (cerrar, menú, acciones de una fila).
 * Variantes: primary (tinta), outline (relleno gris suave, sin raya: el
 * botón secundario del estilo sereno), ghost y peligro (acciones
 * destructivas o con efecto legal). Una sola acción principal por pantalla. `cargando` muestra el spinner y bloquea el doble clic.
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
    "bg-[var(--bg-relleno)] text-[var(--text-primary)] border border-transparent hover:bg-[var(--bg-subtle)] hover:border-[var(--border-default)]",
  ghost: "bg-transparent text-[var(--text-primary)] border border-transparent hover:bg-[var(--bg-elevated)]",
  peligro:
    "bg-[var(--status-error)] text-[var(--bg-surface)] border border-[var(--status-error)] hover:opacity-90",
};

export const TAMANOS_BOTON: Record<Tamano, string> = {
  sm: "min-h-8 px-4 text-caption",
  md: "min-h-10 pointer-coarse:min-h-11 px-6 text-caption",
  lg: "min-h-12 px-8 text-cuerpo",
  icono: "h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 p-0 text-caption",
};

/**
 * Estilos en línea que pintaban el botón a su manera (naranja, esquinas
 * redondeadas, otro relleno o tipografía) y lo hacían distinto en cada
 * pantalla. El botón canónico se ve igual en todas partes: de `style` solo se
 * respeta lo que no cambia su identidad (ancho, margen, posición, etc.).
 */
const ESTILOS_DE_IDENTIDAD = new Set([
  "background",
  "backgroundColor",
  "backgroundImage",
  "color",
  "border",
  "borderColor",
  "borderRadius",
  "boxShadow",
  "fontSize",
  "fontWeight",
  "fontFamily",
  "padding",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "paddingBottom",
  "letterSpacing",
  "textTransform",
]);

function estiloSinIdentidad(style: React.CSSProperties | undefined): React.CSSProperties | undefined {
  if (!style) return style;
  const limpio: Record<string, unknown> = {};
  for (const [clave, valor] of Object.entries(style)) {
    if (!ESTILOS_DE_IDENTIDAD.has(clave)) limpio[clave] = valor;
  }
  return limpio as React.CSSProperties;
}

function varianteInferida(style: React.CSSProperties | undefined): Variante {
  const bg = String(style?.background ?? style?.backgroundColor ?? "").trim();
  if (!bg) return "primary";
  if (/^(transparent|none)$/i.test(bg)) {
    const borde = String(style?.border ?? "").trim();
    return !borde || /^(none|0)/i.test(borde) ? "ghost" : "outline";
  }
  if (/--bg-(elevated|surface|base)|^#?(fff|ffffff)$/i.test(bg)) return "outline";
  if (/--status-error/.test(bg)) return "peligro";
  return "primary";
}

const CLASE_BASE_BOTON =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold tracking-tight transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-40";

/** Clases del botón canónico, para un enlace que debe verse igual que un botón. */
export function claseBoton(variant: Variante = "primary", tamano: Tamano = "md"): string {
  return cn(CLASE_BASE_BOTON, VARIANTES[variant], TAMANOS_BOTON[tamano]);
}

/**
 * Enlace con forma de botón (navega a otra pantalla). Antes cada pantalla lo
 * armaba a mano con su propio relleno y tipografía; ahora es el mismo botón.
 */
export function B2BBotonEnlace({
  href,
  variant = "primary",
  tamano = "md",
  icon: Icon,
  className,
  children,
}: {
  href: string;
  variant?: Variante;
  tamano?: Tamano;
  icon?: React.ElementType;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cn(claseBoton(variant, tamano), className)}>
      {Icon && <Icon size={tamano === "lg" ? 16 : 14} aria-hidden />}
      {children}
    </Link>
  );
}

export const B2BButton = React.forwardRef<HTMLButtonElement, B2BButtonProps>(
  (
    { className, variant: varianteProp, tamano = "md", icon: Icon, cargando = false, disabled, children, style, ...props },
    ref,
  ) => {
    // Si el llamador no eligió variante pero pintó el botón en línea, se infiere
    // la variante canónica más cercana (transparente → ghost, claro → outline).
    const variant: Variante = varianteProp ?? varianteInferida(style);
    const tamIcono = tamano === "lg" ? 16 : 14;
    return (
      <button
        ref={ref}
        disabled={disabled || cargando}
        aria-busy={cargando || undefined}
        className={cn(
          CLASE_BASE_BOTON,
          VARIANTES[variant],
          TAMANOS_BOTON[tamano],
          className,
        )}
        style={estiloSinIdentidad(style)}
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

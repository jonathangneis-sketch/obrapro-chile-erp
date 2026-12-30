"use client";

/**
 * Movimiento calmado para toda la aplicación (30-dic-2026).
 *
 * La regla `prefers-reduced-motion` de `globals.css` detiene las animaciones
 * CSS, pero las de Framer Motion corren en JavaScript y la ignoraban: con
 * «reducir movimiento» activado en el celular, los paneles seguían deslizando
 * y escalando. `reducedMotion="user"` hace que Framer Motion respete esa
 * preferencia: quita desplazamientos y escalas y deja solo cambios de opacidad.
 */
import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

export function MovimientoCalmado({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

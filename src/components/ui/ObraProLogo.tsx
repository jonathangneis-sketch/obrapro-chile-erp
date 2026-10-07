import type { CSSProperties } from "react";

/**
 * Logo oficial de ObraPro (isotipo «OP» + «OBRA PRO» + «CONSTRUCCIÓN & GESTIÓN»).
 *
 * Los trazos son el logo real vectorizado, guardados en `public/marca/`. Se
 * dibujan como máscara sobre `currentColor`: el logo toma el color del texto
 * donde se pone, así funciona en tema claro y oscuro sin archivos aparte
 * (negro en el panel claro, blanco sobre fondos oscuros, naranja si se pide).
 *
 * Variantes:
 *  - "completo": isotipo + nombre + lema (encabezados amplios, login).
 *  - "logotipo": isotipo + nombre, sin lema (barras angostas).
 *  - "isotipo":  solo «OP» (menú colapsado, íconos, celular).
 */
export type VarianteLogo = "completo" | "logotipo" | "isotipo";

const ARCHIVO: Record<VarianteLogo, { src: string; proporcion: number }> = {
  completo: { src: "/marca/obrapro-logo.svg", proporcion: 1876 / 375 },
  logotipo: { src: "/marca/obrapro-logotipo.svg", proporcion: 1876 / 375 },
  isotipo: { src: "/marca/obrapro-isotipo.svg", proporcion: 575 / 375 },
};

export function ObraProLogo({
  variante = "completo",
  alto = 32,
  className = "",
  style,
}: {
  variante?: VarianteLogo;
  /** Alto en px; el ancho sale de la proporción del logo. */
  alto?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { src, proporcion } = ARCHIVO[variante];
  const mascara = `url(${src}) no-repeat center / contain`;
  return (
    <span
      role="img"
      aria-label="ObraPro — Construcción & Gestión"
      className={`inline-block shrink-0 align-middle ${className}`}
      style={{
        height: alto,
        width: Math.round(alto * proporcion),
        backgroundColor: "currentColor",
        WebkitMask: mascara,
        mask: mascara,
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
        ...style,
      }}
    />
  );
}

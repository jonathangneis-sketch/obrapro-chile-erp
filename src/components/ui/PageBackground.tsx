// components/ui/PageBackground.tsx
// Capa de fondo centralizada: imagen, overlay y viñeta.
// Reutilizable en Auth, Splash y cualquier pantalla fullscreen.

"use client";

import { useDevice } from "@/hooks/useDevice";

interface PageBackgroundProps {
  /** Ruta relativa a /public de la imagen. Por defecto: construcción. */
  imageSrc?: string;
  /** Opacidad del overlay oscuro (0-100). Desktop: 55, Mobile: sin imagen. */
  overlayOpacity?: number;
  /** Mostrar efecto viñeta en los bordes */
  vignette?: boolean;
}

export function PageBackground({
  imageSrc = "/images/construction-bg.jpg",
  overlayOpacity = 55,
  vignette = true,
}: PageBackgroundProps) {
  const device = useDevice();

  return (
    <>
      {/* Capa 0: Imagen de fondo (solo tablet y desktop) */}
      {!device.mobile && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 transition-opacity duration-1000"
        >
          <img
            src={imageSrc}
            alt=""
            className="w-full h-full object-cover"
            style={{ objectPosition: "center center" }}
          />
        </div>
      )}

      {/* Capa 1: Overlay oscuro */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 transition-colors duration-500"
        style={{
          backgroundColor: device.mobile
            ? "#000"
            : `rgba(0,0,0,${overlayOpacity / 100})`,
        }}
      />

      {/* Capa 2: Viñeta radial (solo desktop) */}
      {vignette && device.desktop && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle, transparent 20%, rgba(0,0,0,0.8) 150%)",
          }}
        />
      )}
    </>
  );
}

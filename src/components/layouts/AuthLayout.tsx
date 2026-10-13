// components/layouts/AuthLayout.tsx
// Layout fullscreen para todas las pantallas de autenticación.
// Compone: PageBackground + Logo OBRA PRO + GlassCard + children.

"use client";

import { ReactNode } from "react";
import { motion } from "framer-motion";
import { useDevice } from "@/hooks/useDevice";
import { PageBackground } from "@/components/ui/PageBackground";
import { GlassCard } from "@/components/ui/GlassCard";

// ─── Logo SVG Vectorial ─────────────────────────────────────────────────────
// 3 barras de construcción: izquierda sólida, centro sólida (la más alta),
// derecha en contorno (outline). Icónico y reconocible a cualquier tamaño.
function ObraProLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="OBRA PRO logo"
    >
      <path d="M10 26 L18 18 L18 44 L10 44 Z" fill="#FF6B00" />
      <path d="M21 14 L29 6 L29 44 L21 44 Z" fill="#FF6B00" />
      <path
        d="M32 14 L40 22 L40 44 L32 44 Z"
        stroke="#FF6B00"
        strokeWidth="2.5"
        fill="transparent"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

// ─── Props ──────────────────────────────────────────────────────────────────
interface AuthLayoutProps {
  /** Formulario o contenido a renderizar dentro de la GlassCard */
  children: ReactNode;
  /** Ruta de la imagen de fondo (relativa a /public) */
  backgroundImage?: string;
}

// ─── Componente ─────────────────────────────────────────────────────────────
export function AuthLayout({
  children,
  backgroundImage = "/images/construction-bg.jpg",
}: AuthLayoutProps) {
  const device = useDevice();

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center sm:py-10 sm:px-4 font-sans bg-[var(--ink)]">
      {/* Capas de fondo centralizadas */}
      <PageBackground imageSrc={backgroundImage} overlayOpacity={55} vignette />

      {/* Contenido principal sobre el fondo */}
      <div
        className={`
          w-full m-auto flex flex-col relative z-10
          transition-all duration-300
          ${
            device.mobile
              ? "max-w-full"
              : device.tablet
                ? "max-w-[600px]"
                : "max-w-[720px]"
          }
        `}
      >
        {/* ── Logo OBRA PRO ── */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: device.desktop ? 0.8 : 0.4,
            ease: "easeOut",
          }}
          className="flex flex-col items-center mb-8 sm:mb-10 w-full pt-8 sm:pt-0"
        >
          {/* Logotipo y nombre */}
          <div className="flex items-center gap-3 sm:gap-4">
            <ObraProLogo
              className={device.mobile ? "w-10 h-10" : "w-14 h-14"}
            />
            <h1
              className={`font-bold tracking-tight text-white flex items-center drop-shadow-lg ${
                device.mobile ? "text-[32px]" : "text-[46px]"
              }`}
            >
              OBRA <span className="text-[var(--accent)] ml-2 sm:ml-3">PRO</span>
            </h1>
          </div>

          {/* Tagline */}
          <p className="mt-3 text-[10px] sm:text-[12px] text-[var(--text-muted)] font-medium tracking-[0.25em] uppercase flex items-center justify-center gap-2 drop-shadow-md text-center px-4">
            <span>GESTIONA</span>
            <span className="text-[var(--accent)] text-sm" aria-hidden="true">
              •
            </span>
            <span>CONSTRUYE</span>
            <span className="text-[var(--accent)] text-sm" aria-hidden="true">
              •
            </span>
            <span>AVANZA</span>
          </p>
        </motion.header>

        {/* ── Tarjeta Glass con el formulario ── */}
        <GlassCard maxWidth="720px" maxWidthTablet="600px" animate>
          {children}
        </GlassCard>
      </div>
    </div>
  );
}

import React from "react";
import { PortalHeader } from "@/components/portal/PortalHeader";
import { PortalMainWrapper } from "@/components/portal/PortalMainWrapper";
import { PortalBottomNav } from "@/components/portal/PortalBottomNav";
import { PortalGuard } from "@/components/portal/PortalGuard";

/**
 * Marco del Portal del Trabajador.
 *
 * `portal-theme` fija los tokens propios del portal (ver globals.css): el
 * portal siempre se ve igual, claro y con la identidad ObraPro, sin importar
 * el tema que haya elegido el administrador en el panel. Fondo de papel liso:
 * sin fotografía ni trama, que restaban contraste al sol.
 */
export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="portal-theme relative flex min-h-[100dvh] flex-col font-sans lg:flex-row">
      {/* Menú lateral: solo en pantallas grandes. */}
      <div className="relative z-10 hidden lg:block">
        <PortalHeader />
      </div>

      {/* pb: la barra inferior mide 64 px + safe-area; desaparece en `lg`. */}
      <PortalMainWrapper className="pb-[calc(80px+env(safe-area-inset-bottom))] lg:pb-0">
        <PortalGuard>{children}</PortalGuard>
      </PortalMainWrapper>

      {/* Barra inferior: solo en celular y tablet. */}
      <PortalBottomNav />
    </div>
  );
}

import React from "react";
import { PortalHeader } from "@/components/portal/PortalHeader";
import { PortalMainWrapper } from "@/components/portal/PortalMainWrapper";
import { PortalBottomNav } from "@/components/portal/PortalBottomNav";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    // `portal-theme` fija los tokens propios del portal (ver globals.css).
    // Sin esto el portal heredaba el tema elegido por el admin y quedaba
    // ilegible bajo cualquiera de los temas oscuros.
    <div className="portal-theme min-h-[100dvh] flex flex-col lg:flex-row font-inter relative bg-[#F4F4F5]">
      
      {/* Fondo global del portal: Imagen arquitectónica a opacidad media */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat opacity-40" style={{
        backgroundImage: `url('/login-bg.jpg')`
      }} />

      {/* Grid secundario fijo sobre todo el portal */}
      <div className="fixed inset-0 z-0 opacity-[0.03] pointer-events-none mix-blend-overlay" style={{
        backgroundImage: `
          linear-gradient(to right, #000000 1px, transparent 1px),
          linear-gradient(to bottom, #000000 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px'
      }} />

      {/* Oscurecedor base — da unidad al fondo sin tapar la imagen */}
      <div className="fixed inset-0 z-0 pointer-events-none bg-stone-100/70" />

      {/* Header lateral/superior solo visible en Desktop */}
      <div className="hidden lg:block relative z-10">
        <PortalHeader />
      </div>
      
      {/* Wrapper principal que ocupa todo el espacio */}
      {/* pb-24: la barra inferior mide 76px + safe-area. Con el `pb-16` (64px)
          anterior el último elemento de cada página quedaba tapado. Y el
          colchón se quita recién en `lg`, que es donde la barra desaparece
          (antes algunas páginas lo quitaban en `md`, dejando el rango
          768-1023px con la barra encima del contenido). */}
      <PortalMainWrapper className="pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </PortalMainWrapper>

      {/* Bottom Nav solo visible en Móvil */}
      <PortalBottomNav />
    </div>
  );
}

"use client";

import React from "react";
import { usePathname } from "next/navigation";

export function PortalMainWrapper({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  const pathname = usePathname();
  const esPublica = pathname === "/portal/login" || pathname?.startsWith("/portal/verificar");

  return (
    <div className={`flex-1 flex flex-col min-w-0 ${esPublica ? "" : "lg:ml-64"} ${className}`}>
      {/* Fondo blanco sólido garantizado para toda el área de contenido */}
      <main className="flex-1 flex flex-col bg-white relative z-10">{children}</main>
      
      {!esPublica && (
        <footer className="hidden lg:block py-8 px-6 portal-footer border-t border-[var(--pt-border)] mt-auto bg-white relative z-10">
          <p className="max-w-3xl mx-auto text-[12px] text-[var(--pt-text-muted)] font-medium leading-relaxed text-center">
            Tus documentos laborales son personales. ObraPro nunca te pedirá tu contraseña por correo ni por
            teléfono.
          </p>
        </footer>
      )}
    </div>
  );
}

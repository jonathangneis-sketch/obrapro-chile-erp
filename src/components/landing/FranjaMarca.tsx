"use client";

import { usePathname } from "next/navigation";

/**
 * Franja superior de marca. Solo en el ERP (/dashboard): en la landing, el
 * login y el portal no aporta nada y chocaba con la barra de navegación.
 * Color sólido de marca (sin degradado).
 */
export function FranjaMarca() {
  const pathname = usePathname();
  if (!pathname?.startsWith("/dashboard")) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none"
      style={{ background: "var(--primary)" }}
    />
  );
}

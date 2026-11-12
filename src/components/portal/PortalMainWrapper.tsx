"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function PortalMainWrapper({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const esPublica =
    pathname === "/portal/login" || pathname?.startsWith("/portal/verificar");

  return (
    <div
      className={`flex-1 flex flex-col min-w-0 ${esPublica ? "" : "lg:ml-64"} ${className}`}
    >
      {!esPublica && (
        <header className="sticky top-0 z-40 flex h-14 w-full shrink-0 items-center justify-between border-b border-[var(--pt-border)] bg-[var(--pt-surface)] px-4 lg:hidden">
          <Link
            href="/portal"
            className="flex min-h-11 items-center gap-2 text-[var(--pt-text)]"
          >
            <ObraProLogo variante="logotipo" alto={22} />
            <span aria-hidden className="h-2 w-2 bg-[var(--pt-accent)]" />
          </Link>
          <ThemeToggle size="sm" />
        </header>
      )}

      <main className="relative z-10 flex flex-1 flex-col bg-[var(--pt-bg)]">
        {children}
      </main>

      {!esPublica && (
        <footer className="hidden lg:block py-8 px-6 portal-footer relative z-10 mt-auto border-t border-[var(--pt-border)] bg-[var(--pt-bg)]">
          <p className="max-w-3xl mx-auto text-[13px] leading-relaxed text-[var(--pt-text-muted)] text-center">
            Tus documentos laborales son personales. ObraPro nunca te pedirá tu
            contraseña por correo ni por teléfono.
          </p>
        </footer>
      )}
    </div>
  );
}

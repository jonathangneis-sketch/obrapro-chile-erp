"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Clock, ClipboardList, Menu } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";

export function PortalBottomNav() {
  const pathname = usePathname();
  const { user } = usePortalSession();

  const esPublica = pathname === "/portal/login" || pathname?.startsWith("/portal/verificar");

  if (esPublica || !user) return null;

  const navItems = [
    { name: "Inicio", href: "/portal", icon: LayoutDashboard },
    { name: "Asistencia", href: "/portal/asistencia", icon: Clock },
    { name: "Historial", href: "/portal/historial", icon: ClipboardList },
    { name: "Más", href: "/portal/mas", icon: Menu },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[var(--pt-bg)] border-t border-[var(--pt-border)] portal-safe-bottom z-[60] lg:hidden">
      <nav className="flex items-center justify-around h-[76px] px-2 pb-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center w-full h-full gap-1.5 transition-colors relative ${
                isActive ? "text-[var(--pt-accent)]" : "text-[var(--pt-text-muted)] hover:text-[var(--pt-text-soft)]"
              }`}
            >
              {isActive && <div className="absolute top-0 w-full h-[2px] bg-[var(--pt-accent)]" />}
              <div className="relative flex items-center justify-center mt-1">
                <Icon size={22} strokeWidth={1.5} className={isActive ? "text-[var(--pt-accent)]" : ""} />
              </div>
              <span className={`text-[9px] font-mono uppercase tracking-widest ${isActive ? "font-bold text-[var(--pt-accent)]" : "text-[var(--pt-text-muted)]"}`}>
                {item.name}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

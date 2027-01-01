"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Camera, CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileFieldNavProps {
  projectId: string;
}

export function MobileFieldNav({ projectId }: MobileFieldNavProps) {
  const pathname = usePathname();

  const navItems = [
    {
      label: "RDO",
      icon: BookOpen,
      href: `/dashboard/proyectos/${projectId}/ejecucion?tab=rdo`,
      isActive: pathname.includes("/ejecucion") && !pathname.includes("/plan-semanal"),
    },
    {
      label: "PUNCH",
      icon: Camera,
      href: `/dashboard/proyectos/${projectId}/ejecucion?tab=punchlist`,
      isActive: false, // will handle via query params in the parent
    },
    {
      label: "PLAN",
      icon: CheckSquare,
      href: `/dashboard/proyectos/${projectId}/plan-semanal`,
      isActive: pathname.includes("/plan-semanal"),
    },
  ];

  return (
    // Se apoya SOBRE la barra de navegación inferior global (Sidebar.tsx, lg:hidden,
    // z-[60], --bottom-nav-h = 76 px + área segura); en bottom-0 quedaba tapada por ella.
    <div className="md:hidden fixed bottom-[calc(var(--bottom-nav-h,76px)+env(safe-area-inset-bottom))] left-0 right-0 z-50 bg-[var(--bg-elevated)] border-t border-[var(--text-primary)]">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={idx}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center w-full h-full space-y-2 transition-colors border-r border-[var(--text-primary)] last:border-r-0",
                item.isActive 
                  ? "bg-[var(--text-primary)] text-[var(--bg-base)]" 
                  : "text-[var(--text-primary)] hover:bg-[var(--text-primary)] hover:text-[var(--bg-surface)]"
              )}
            >
              <Icon size={20} strokeWidth={item.isActive ? 2.5 : 2} />
              <span className="text-caption font-mono font-black uppercase tracking-widest mt-2">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

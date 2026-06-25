"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, HardHat, Package, CheckSquare, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { name: "Inicio", href: "/terreno", icon: Home },
  { name: "Avance", href: "/terreno/informe", icon: HardHat },
  { name: "Bodega", href: "/terreno/bodega", icon: Package },
  { name: "Calidad", href: "/terreno/calidad", icon: CheckSquare },
  { name: "Sync", href: "/terreno/sync", icon: RefreshCw },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <div className="fixed bottom-0 left-0 right-0 h-16 bg-white border-t border-slate-200 shadow-[0_-4px_10px_rgba(0,0,0,0.05)] z-50 flex items-center justify-around px-2 pb-safe">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors",
              isActive ? "text-[#C8973A]" : "text-slate-400 active:text-slate-600"
            )}
          >
            <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} />
            <span className="text-[10px] font-semibold tracking-wide">
              {item.name}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

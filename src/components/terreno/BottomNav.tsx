"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, HardHat, Package, CheckSquare, RefreshCw } from "lucide-react";

// NOTA (auditoría de rutas 03-07-2026): Bodega/Calidad/Sync nunca tuvieron página
// propia bajo /terreno — no es un link roto por reorganización, es funcionalidad
// que no se construyó. Se marcan como "pronto" (mismo patrón que Sidebar.tsx)
// en vez de enlazar a un 404.
const NAV_ITEMS = [
  { name: "Inicio", href: "/terreno", icon: Home, pronto: false },
  { name: "Avance", href: "/terreno/informe", icon: HardHat, pronto: false },
  { name: "Bodega", href: "/terreno/bodega", icon: Package, pronto: true },
  {
    name: "Calidad",
    href: "/terreno/calidad",
    icon: CheckSquare,
    pronto: true,
  },
  { name: "Sync", href: "/terreno/sync", icon: RefreshCw, pronto: true },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <div
      className="fixed bottom-0 left-0 right-0 h-16 z-50 flex items-center justify-around px-2 pb-safe"
      style={{
        background: "var(--bg-surface)",
        borderTop: "1px solid var(--border-default)",
        boxShadow: "0 -4px 10px rgba(0,0,0,0.05)",
      }}
    >
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href;

        if (item.pronto) {
          return (
            <div
              key={item.href}
              title="Próximamente"
              className="flex flex-col items-center justify-center w-full h-full space-y-1 opacity-60 cursor-not-allowed"
              style={{ color: "var(--text-muted)" }}
            >
              <item.icon size={24} strokeWidth={2} />
              <span className="text-[9px] font-semibold tracking-wide uppercase">
                Pronto
              </span>
            </div>
          );
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex flex-col items-center justify-center w-full h-full space-y-1 transition-colors"
            style={{ color: isActive ? "#C8973A" : "var(--text-muted)" }}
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

import { ReactNode } from "react";
import BottomNav from "@/components/terreno/BottomNav";

export default function TerrenoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 bg-[var(--bg-surface)] text-[var(--text-primary)] z-[100] flex flex-col font-sans overflow-hidden">
      {/* 
        Forzamos bg-[var(--bg-surface)] y z-[100] para cubrir el layout global oscuro (Audit Bunker).
        Este es el Modo Terreno: Alto contraste, sin distracciones, pensado para el sol.
      */}
      <div className="flex-1 overflow-y-auto bg-[var(--bg-base)] pb-20 custom-scrollbar">
        {children}
      </div>
      <BottomNav />
    </div>
  );
}

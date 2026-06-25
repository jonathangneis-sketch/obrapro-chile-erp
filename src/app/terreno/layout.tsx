import { ReactNode } from "react";
import BottomNav from "@/components/terreno/BottomNav";

export default function TerrenoLayout({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 bg-white text-black z-[100] flex flex-col font-sans overflow-hidden">
      {/* 
        Forzamos bg-white y z-[100] para cubrir el layout global oscuro (Audit Bunker).
        Este es el Modo Terreno: Alto contraste, sin distracciones, pensado para el sol.
      */}
      <div className="flex-1 overflow-y-auto bg-slate-50 pb-20 custom-scrollbar">
        {children}
      </div>
      <BottomNav />
    </div>
  );
}

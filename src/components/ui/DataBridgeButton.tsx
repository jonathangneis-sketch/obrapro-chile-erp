"use client";

import { useState } from "react";
import { Check, Database } from "lucide-react";
import { BOMService, BOMMaterial } from "@/lib/services/bomService";

interface DataBridgeButtonProps {
  projectId: string;
  moduleType: string;
  currentData: BOMMaterial[];
}

export function DataBridgeButton({ projectId, moduleType, currentData }: DataBridgeButtonProps) {
  const [synced, setSynced] = useState(false);

  const handleSync = () => {
    // 1. Ejecutar el servicio BOM
    BOMService.extractMaterials(projectId, moduleType, currentData);
    
    // 2. Mostrar estado de éxito localmente (Toast effect)
    setSynced(true);
    setTimeout(() => setSynced(false), 3000);
    
    // Alerta visual de éxito (simplificada)
    alert("Materiales inyectados en el Presupuesto (NCh 1156)");
  };

  return (
    <button
      onClick={handleSync}
      className={`relative inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 shadow-lg ${
        synced 
          ? "bg-green-500 text-white shadow-green-500/20" 
          : "bg-engineering-navy text-white hover:bg-engineering-red shadow-engineering-navy/20"
      }`}
    >
      {synced ? <Check size={16} /> : <Database size={16} />}
      {synced ? "¡Sincronizado!" : "Consolidar a Presupuesto"}
    </button>
  );
}

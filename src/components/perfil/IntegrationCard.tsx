"use client";

import React, { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Settings, Activity } from "lucide-react";
import { toast } from "sonner";

interface IntegrationCardProps {
  id: string;
  name: string;
  description: string;
  status: "ok" | "warning" | "error";
  lastSync: string;
  icon?: React.ReactNode;
}

export function IntegrationCard({ id, name, description, status, lastSync, icon }: IntegrationCardProps) {
  const [isTesting, setIsTesting] = useState(false);

  const handleTestConnection = () => {
    setIsTesting(true);
    // Simular POST /api/v1/integrations/{id}/test
    setTimeout(() => {
      setIsTesting(false);
      
      // Randomize el resultado del test solo para demo, o asumir exito
      if (status === "error") {
        toast.error(`Error de conexión con ${name}. Revisa las credenciales.`);
      } else {
        toast.success(`Conexión con ${name} establecida correctamente.`);
      }
    }, 1500);
  };

  const handleEdit = () => {
    toast.info(`Abriendo bóveda de secretos para editar credenciales de ${name}...`);
  };

  return (
    <div className="bg-white dark:bg-[#050505] border border-gray-200 dark:border-gray-800 rounded-xl p-5 flex flex-col h-full shadow-sm" data-testid={`integration-card-${id}`}>
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300">
            {icon || <Activity size={20} />}
          </div>
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white leading-tight">{name}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{description}</p>
          </div>
        </div>

        <div>
          {status === "ok" && (
            <span className="flex items-center gap-1 text-xs font-bold text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded">
              <CheckCircle2 size={12} /> Conectado
            </span>
          )}
          {status === "warning" && (
            <span className="flex items-center gap-1 text-xs font-bold text-yellow-700 dark:text-yellow-500 bg-yellow-100 dark:bg-yellow-900/30 px-2 py-1 rounded">
              <AlertTriangle size={12} /> Expira Pronto
            </span>
          )}
          {status === "error" && (
            <span className="flex items-center gap-1 text-xs font-bold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-900/30 px-2 py-1 rounded">
              <XCircle size={12} /> Fallo
            </span>
          )}
        </div>
      </div>

      <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-800">
        <div className="flex justify-between items-center mb-4">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Última sincronización</span>
          <span className="text-xs font-bold text-gray-900 dark:text-white">{lastSync}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button 
            onClick={handleTestConnection}
            disabled={isTesting}
            data-testid="integration-test"
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={14} className={isTesting ? "animate-spin" : ""} />
            {isTesting ? "Probando..." : "Test Connection"}
          </button>
          <button 
            onClick={handleEdit}
            className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            <Settings size={14} />
            Editar Credenciales
          </button>
        </div>
      </div>
    </div>
  );
}

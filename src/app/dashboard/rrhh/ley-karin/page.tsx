"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ShieldAlert, Search, Eye, AlertCircle, FileText } from "lucide-react";
import { LeyKarinRepo } from "@/lib/repositories/LeyKarinRepo";
import { updateEstadoDenunciaAction } from "@/app/actions/leyKarinActions";
import { DenunciaKarin } from "@/types/rrhh/compliance";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export default function LeyKarinDashboard() {
  const { user } = useAuth(); // asume que se puede verificar el rol
  const [denuncias, setDenuncias] = useState<DenunciaKarin[]>([]);
  const [loading, setLoading] = useState(true);
  const [accesoDenegado, setAccesoDenegado] = useState(false);

  useEffect(() => {
    // Simulación de control de acceso estricto
    // En real: if (user?.role !== 'admin' && user?.role !== 'rrhh_manager') setAccesoDenegado(true);
    async function loadDenuncias() {
      try {
        const data = await LeyKarinRepo.listDenuncias("org_1");
        setDenuncias(data);
      } catch (error) {
        toast.error("Error al cargar denuncias");
      } finally {
        setLoading(false);
      }
    }
    loadDenuncias();
  }, []);

  const handleTomarMedidas = async (id: string) => {
    try {
      if (!user) return;
      const idToken = await user.getIdToken();
      await updateEstadoDenunciaAction(idToken, id, 'medidas_resguardo', 'Separación preventiva de área');
      toast.success("Medidas de resguardo aplicadas", { description: "Se ha notificado a gerencia" });
      setDenuncias(prev => prev.map(d => d.id === id ? { ...d, estado: 'medidas_resguardo', medidasResguardo: 'Separación preventiva de área' } : d));
    } catch (e) {
      toast.error("Error al actualizar");
    }
  };

  if (accesoDenegado) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <ShieldAlert size={64} className="text-red-500 mb-4" />
        <h1 className="text-2xl font-black text-slate-800 dark:text-white">Acceso Restringido</h1>
        <p className="text-slate-500 mt-2">No tienes los privilegios necesarios para ver este módulo confidencial.</p>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-[1200px] mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <span className="text-[10px] font-bold text-rose-500 uppercase tracking-[0.2em]">Módulo Confidencial</span>
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">Gestión Ley Karin</h1>
          <p className="text-sm text-slate-500 mt-1">Administración y seguimiento de denuncias (Ley 21.643)</p>
        </div>
      </motion.div>

      <div className="bg-white dark:bg-[#1a1d24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        {loading ? (
          <div className="animate-pulse space-y-4">
            <div className="h-12 bg-slate-100 dark:bg-slate-800/50 rounded-xl w-full"></div>
            <div className="h-12 bg-slate-100 dark:bg-slate-800/50 rounded-xl w-full"></div>
          </div>
        ) : denuncias.length === 0 ? (
          <div className="text-center py-12">
            <ShieldAlert size={48} className="text-emerald-500 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">Sin denuncias activas</h3>
            <p className="text-sm text-slate-500">Excelente. Tu organización está cumpliendo las normativas de buen trato.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="p-4 font-bold">Fecha</th>
                  <th className="p-4 font-bold">Tipo</th>
                  <th className="p-4 font-bold">Denunciado</th>
                  <th className="p-4 font-bold">Estado Interno</th>
                  <th className="p-4 font-bold">Acciones</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {denuncias.map(denuncia => (
                  <tr key={denuncia.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 text-slate-600 dark:text-slate-400">
                      {denuncia.fechaDenuncia?.toDate ? denuncia.fechaDenuncia.toDate().toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="p-4">
                      <span className="bg-rose-100 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-1 rounded text-xs font-bold">
                        {denuncia.tipo.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className="p-4 font-medium text-slate-800 dark:text-slate-200">
                      {denuncia.denunciadoNombre} <br />
                      <span className="text-[10px] text-slate-500 font-normal">{denuncia.denunciadoCargo}</span>
                    </td>
                    <td className="p-4">
                      {denuncia.estado === 'ingresada' && (
                        <span className="flex items-center gap-1 text-amber-500 font-bold text-xs">
                          <AlertCircle size={14} /> REQUIERE MEDIDAS
                        </span>
                      )}
                      {denuncia.estado !== 'ingresada' && (
                        <span className="text-emerald-500 font-bold text-xs">
                          EN PROCESO
                        </span>
                      )}
                    </td>
                    <td className="p-4 flex gap-2">
                      <button className="p-2 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-500/20">
                        <Eye size={16} />
                      </button>
                      {denuncia.estado === 'ingresada' && (
                        <button 
                          onClick={() => handleTomarMedidas(denuncia.id)}
                          className="px-3 py-1.5 bg-rose-500 text-white text-xs font-bold rounded-lg hover:bg-rose-600 transition-colors"
                        >
                          Aplicar Resguardo
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

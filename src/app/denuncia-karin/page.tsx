"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Shield, EyeOff, CheckCircle2, Lock, Search } from "lucide-react";
import { LeyKarinRepo } from "@/lib/repositories/LeyKarinRepo";
import { createDenunciaAction } from "@/app/actions/leyKarinActions";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";

function DenunciaAnonymaContent() {
  /**
   * Organización de destino de la denuncia.
   *
   * ⚠️ CORREGIDO 2026-08-13: estaba hardcodeado como `'org_1'`, de modo que
   * TODAS las denuncias de TODAS las empresas se escribían en una organización
   * ficticia. Ninguna empresa real podía ver ni instruir las denuncias de sus
   * propios trabajadores — el canal de la Ley N°21.643 estaba efectivamente
   * inoperativo en producción, aunque el formulario respondiera "recibida".
   *
   * Ahora se toma de la URL (`/denuncia-karin?org=<organizationId>`), que es el
   * enlace que cada empresa publica en su Reglamento Interno y cartelera. Si
   * falta, se rechaza en vez de escribir a una organización equivocada.
   */
  const searchParams = useSearchParams();
  const organizacionId = searchParams.get("org");

  const [paso, setPaso] = useState<'opciones' | 'formulario' | 'seguimiento' | 'exito'>('opciones');
  const [tokenObtenido, setTokenObtenido] = useState("");
  
  // Seguimiento
  const [tokenConsulta, setTokenConsulta] = useState("");
  const [estadoPublico, setEstadoPublico] = useState<string | null>(null);

  // Formulario
  const [formData, setFormData] = useState({
    tipo: 'acoso_laboral' as any,
    denunciadoNombre: '',
    denunciadoCargo: '',
    descripcion: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizacionId) {
      toast.error(
        "Enlace incompleto: falta la empresa de destino. Usa el enlace publicado por tu empleador.",
      );
      return;
    }
    setLoading(true);
    try {
      const user = auth.currentUser;
      const idToken = user ? await user.getIdToken() : null;
      const token = await createDenunciaAction(idToken, {
        organizacionId,
        tipo: formData.tipo,
        anonima: true,
        denunciadoNombre: formData.denunciadoNombre,
        denunciadoCargo: formData.denunciadoCargo,
        descripcion: formData.descripcion,
        testigos: [],
        evidenciaUrls: []
      });
      setTokenObtenido(token);
      setPaso('exito');
    } catch (error) {
      toast.error("Error al enviar la denuncia. Por favor intente nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleConsultar = async () => {
    if (!tokenConsulta) return;
    setLoading(true);
    try {
      const estado = await LeyKarinRepo.getEstadoPublicoByToken(tokenConsulta);
      if (estado) {
        setEstadoPublico(estado);
      } else {
        toast.error("Token no encontrado o inválido.");
      }
    } catch (e) {
      toast.error("Error al consultar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f172a] flex items-center justify-center p-4">
      <div className="max-w-xl w-full">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-rose-500/10 rounded-2xl mx-auto flex items-center justify-center mb-4">
            <Shield className="text-rose-500" size={32} />
          </div>
          <h1 className="text-2xl font-black text-slate-800 dark:text-white">Canal de Denuncia Segura</h1>
          <p className="text-slate-500 mt-2 text-sm">Ley Karin (21.643) - Tu privacidad está garantizada.</p>
        </div>

        <motion.div 
          className="bg-white dark:bg-[#1e293b] border border-slate-200 dark:border-slate-800 rounded-3xl p-8 shadow-xl"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          {paso === 'opciones' && (
            <div className="space-y-4">
              <button onClick={() => setPaso('formulario')} className="w-full flex items-center gap-4 p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors text-left">
                <div className="w-12 h-12 bg-rose-100 dark:bg-rose-500/20 rounded-full flex items-center justify-center shrink-0">
                  <EyeOff className="text-rose-500" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-rose-50">Ingresar Denuncia Anónima</h3>
                  <p className="text-xs text-slate-500 dark:text-rose-200/60 mt-1">Nadie conocerá tu identidad. Obtendrás un código secreto.</p>
                </div>
              </button>
              
              <button onClick={() => setPaso('seguimiento')} className="w-full flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left">
                <div className="w-12 h-12 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center shrink-0">
                  <Search className="text-slate-600 dark:text-slate-300" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-slate-200">Consultar Estado de Denuncia</h3>
                  <p className="text-xs text-slate-500 mt-1">Usa tu código secreto (KARIN-XXXXX).</p>
                </div>
              </button>
            </div>
          )}

          {paso === 'seguimiento' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Código Secreto</label>
                <input 
                  type="text" 
                  placeholder="KARIN-2026-XXXXX" 
                  className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-900 dark:text-white"
                  value={tokenConsulta}
                  onChange={e => setTokenConsulta(e.target.value.toUpperCase())}
                />
              </div>
              <button 
                onClick={handleConsultar}
                disabled={loading || !tokenConsulta}
                className="w-full py-4 rounded-xl font-bold bg-slate-800 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {loading ? 'Buscando...' : 'Consultar Estado'}
              </button>
              {estadoPublico && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl mt-4">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1">Estado de tu denuncia</div>
                  <div className="text-lg font-black text-slate-800 dark:text-slate-200">{estadoPublico.replace('_', ' ').toUpperCase()}</div>
                </div>
              )}
              <button onClick={() => setPaso('opciones')} className="w-full text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-center font-bold">Volver atrás</button>
            </div>
          )}

          {paso === 'formulario' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Tipo de Denuncia</label>
                <select 
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  value={formData.tipo}
                  onChange={e => setFormData({...formData, tipo: e.target.value})}
                  required
                >
                  <option value="acoso_laboral">Acoso Laboral</option>
                  <option value="acoso_sexual">Acoso Sexual</option>
                  <option value="violencia_trabajo">Violencia en el Trabajo</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Nombre del Denunciado</label>
                  <input type="text" required className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" value={formData.denunciadoNombre} onChange={e => setFormData({...formData, denunciadoNombre: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Cargo/Área</label>
                  <input type="text" required className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" value={formData.denunciadoCargo} onChange={e => setFormData({...formData, denunciadoCargo: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Relato de los hechos</label>
                <textarea required rows={4} className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})}></textarea>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl flex items-start gap-3">
                <Lock size={16} className="text-slate-400 mt-0.5 shrink-0" />
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tus datos de conexión están encriptados. Ningún supervisor ni jefatura podrá acceder a la identidad de este reporte. Llegará directamente al equipo central de RRHH/Gerencia encargado de la Ley Karin.
                </p>
              </div>
              <button disabled={loading} type="submit" className="w-full py-4 rounded-xl font-bold bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50 transition-colors">
                {loading ? 'Enviando de forma segura...' : 'Enviar Denuncia Confidencial'}
              </button>
              <button type="button" onClick={() => setPaso('opciones')} className="w-full text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-center font-bold">Cancelar</button>
            </form>
          )}

          {paso === 'exito' && (
            <div className="text-center py-6">
              <CheckCircle2 size={64} className="text-emerald-500 mx-auto mb-4" />
              <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-2">Denuncia Recibida</h2>
              <p className="text-slate-500 mb-8">Hemos registrado tu caso bajo estrictos protocolos de confidencialidad.</p>
              
              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl mb-8">
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">Guarda este código secreto:</p>
                <div className="text-3xl font-black text-rose-500 tracking-wider font-mono bg-rose-50 dark:bg-rose-500/10 py-3 rounded-xl border border-rose-100 dark:border-rose-500/20">
                  {tokenObtenido}
                </div>
                <p className="text-xs text-slate-500 mt-4">Lo necesitarás para consultar si se aplicaron las medidas de resguardo.</p>
              </div>

              <button onClick={() => setPaso('opciones')} className="px-8 py-3 rounded-full font-bold bg-slate-800 dark:bg-white text-white dark:text-slate-900">
                Entendido, salir de aquí
              </button>
            </div>
          )}

        </motion.div>
      </div>
    </div>
  );
}

export default function DenunciaAnonymaPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center p-4">Cargando...</div>}>
      <DenunciaAnonymaContent />
    </Suspense>
  );
}

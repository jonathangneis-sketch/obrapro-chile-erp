"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { Shield, EyeOff, CheckCircle2, Lock, Search } from "lucide-react";
import { createDenunciaAction, consultarEstadoPublicoAction } from "@/app/actions/leyKarinActions";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";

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
  const [formData, setFormData] = useState<{
    tipo: "acoso_laboral" | "acoso_sexual" | "violencia_trabajo";
    denunciadoNombre: string;
    denunciadoCargo: string;
    descripcion: string;
  }>({
    tipo: "acoso_laboral",
    denunciadoNombre: "",
    denunciadoCargo: "",
    descripcion: "",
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
    } catch {
      toast.error("Error al enviar la denuncia. Por favor intente nuevamente.");
    } finally {
      setLoading(false);
    }
  };

  const handleConsultar = async () => {
    if (!tokenConsulta) return;
    setLoading(true);
    try {
      const estado = await consultarEstadoPublicoAction(tokenConsulta);
      if (estado) {
        setEstadoPublico(estado);
      } else {
        toast.error("Token no encontrado o inválido.");
      }
    } catch {
      toast.error("Error al consultar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-elevated)] flex items-center justify-center p-4">
      <div className="max-w-xl w-full">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-[var(--text-primary)]/10 mx-auto flex items-center justify-center mb-4">
            <Shield className="text-[var(--primary)]" size={32} />
          </div>
          <h1 className="text-2xl font-black text-[var(--text-primary)] ">Canal de Denuncia Segura</h1>
          <p className="text-[var(--text-secondary)] mt-2 text-sm">Ley Karin (21.643) - Tu privacidad está garantizada.</p>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <B2BPanel relleno="amplio">
          {paso === 'opciones' && (
            <div className="space-y-4">
              <button onClick={() => setPaso('formulario')} className="w-full flex items-center gap-4 p-4 bg-[var(--bg-elevated)] border border-[var(--border-default)]  hover:opacity-90  transition-colors text-left">
                <div className="w-12 h-12 bg-[var(--bg-elevated)] flex items-center justify-center shrink-0">
                  <EyeOff className="text-[var(--primary)]" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] ">Ingresar Denuncia Anónima</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">Nadie conocerá tu identidad. Obtendrás un código secreto.</p>
                </div>
              </button>
              
              <button onClick={() => setPaso('seguimiento')} className="w-full flex items-center gap-4 p-4 bg-[var(--bg-elevated)] border border-[var(--border-default)]  hover:bg-[var(--bg-elevated)]  transition-colors text-left">
                <div className="w-12 h-12 bg-[var(--bg-elevated)] flex items-center justify-center shrink-0">
                  <Search className="text-[var(--text-primary)] " size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--text-primary)] ">Consultar Estado de Denuncia</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">Usa tu código secreto (KARIN-XXXXX).</p>
                </div>
              </button>
            </div>
          )}

          {paso === 'seguimiento' && (
            <div className="space-y-6">
              <div>
                <label htmlFor="denuncia-karin-codigo-secreto" className="block text-sm font-bold text-[var(--text-primary)] mb-2">Código Secreto</label>
                <input id="denuncia-karin-codigo-secreto" 
                  type="text" 
                  placeholder="KARIN-2026-XXXXX" 
                  className="w-full p-4 bg-[var(--bg-elevated)] border border-[var(--border-default)]  focus:outline-none focus:ring-2 focus:ring-[var(--primary)] text-[var(--text-primary)] "
                  value={tokenConsulta}
                  onChange={e => setTokenConsulta(e.target.value.toUpperCase())}
                />
              </div>
              <button 
                onClick={handleConsultar}
                disabled={loading || !tokenConsulta}
                className="w-full py-4 font-bold bg-[var(--text-primary)] text-[var(--bg-surface)]  hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {loading ? 'Buscando...' : 'Consultar Estado'}
              </button>
              {estadoPublico && (
                <div className="p-4 bg-[var(--bg-elevated)] border border-[var(--status-success)]  mt-4">
                  <div className="text-xs font-bold text-[var(--status-success)] uppercase tracking-widest mb-1">Estado de tu denuncia</div>
                  <div className="text-lg font-black text-[var(--text-primary)] ">{estadoPublico.replace('_', ' ').toUpperCase()}</div>
                </div>
              )}
              <button onClick={() => setPaso('opciones')} className="w-full text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-center font-bold">Volver atrás</button>
            </div>
          )}

          {paso === 'formulario' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="denuncia-karin-tipo-de-denuncia" className="block text-sm font-bold text-[var(--text-primary)] mb-2">Tipo de Denuncia</label>
                <select id="denuncia-karin-tipo-de-denuncia" 
                  className="w-full p-3 bg-[var(--bg-elevated)] border border-[var(--border-default)]  text-[var(--text-primary)] "
                  value={formData.tipo}
                  onChange={e => setFormData({...formData, tipo: e.target.value as typeof formData.tipo})}
                  required
                >
                  <option value="acoso_laboral">Acoso Laboral</option>
                  <option value="acoso_sexual">Acoso Sexual</option>
                  <option value="violencia_trabajo">Violencia en el Trabajo</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="denuncia-karin-nombre-del-denunciado" className="block text-sm font-bold text-[var(--text-primary)] mb-2">Nombre del Denunciado</label>
                  <input id="denuncia-karin-nombre-del-denunciado" type="text" required className="w-full p-3 bg-[var(--bg-elevated)] border border-[var(--border-default)]  text-[var(--text-primary)] " value={formData.denunciadoNombre} onChange={e => setFormData({...formData, denunciadoNombre: e.target.value})} />
                </div>
                <div>
                  <label htmlFor="denuncia-karin-cargo-area" className="block text-sm font-bold text-[var(--text-primary)] mb-2">Cargo/Área</label>
                  <input id="denuncia-karin-cargo-area" type="text" required className="w-full p-3 bg-[var(--bg-elevated)] border border-[var(--border-default)]  text-[var(--text-primary)] " value={formData.denunciadoCargo} onChange={e => setFormData({...formData, denunciadoCargo: e.target.value})} />
                </div>
              </div>
              <div>
                <label htmlFor="denuncia-karin-relato-de-los-hechos" className="block text-sm font-bold text-[var(--text-primary)] mb-2">Relato de los hechos</label>
                <textarea id="denuncia-karin-relato-de-los-hechos" required rows={4} className="w-full p-3 bg-[var(--bg-elevated)] border border-[var(--border-default)]  text-[var(--text-primary)] " value={formData.descripcion} onChange={e => setFormData({...formData, descripcion: e.target.value})}></textarea>
              </div>
              <div className="bg-[var(--bg-elevated)] p-4 flex items-start gap-3">
                <Lock size={16} className="text-[var(--text-muted)] mt-0.5 shrink-0" />
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Tus datos de conexión están encriptados. Ningún supervisor ni jefatura podrá acceder a la identidad de este reporte. Llegará directamente al equipo central de RRHH/Gerencia encargado de la Ley Karin.
                </p>
              </div>
              <button disabled={loading} type="submit" className="w-full py-4 font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] hover:bg-[var(--text-primary)] disabled:opacity-50 transition-colors">
                {loading ? 'Enviando de forma segura...' : 'Enviar Denuncia Confidencial'}
              </button>
              <button type="button" onClick={() => setPaso('opciones')} className="w-full text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-center font-bold">Cancelar</button>
            </form>
          )}

          {paso === 'exito' && (
            <div className="text-center py-6">
              <CheckCircle2 size={64} className="text-[var(--status-success)] mx-auto mb-4" />
              <h2 className="text-2xl font-black text-[var(--text-primary)] mb-2">Denuncia Recibida</h2>
              <p className="text-[var(--text-secondary)] mb-8">Hemos registrado tu caso bajo estrictos protocolos de confidencialidad.</p>
              
              <div className="bg-[var(--bg-elevated)] border border-[var(--border-default)]  p-6 mb-8">
                <p className="text-sm font-bold text-[var(--text-primary)] mb-2">Guarda este código secreto:</p>
                <div className="text-3xl font-black text-[var(--primary)] tracking-wider font-mono bg-[var(--bg-elevated)] py-3 border border-[var(--border-default)] ">
                  {tokenObtenido}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-4">Lo necesitarás para consultar si se aplicaron las medidas de resguardo.</p>
              </div>

              <button onClick={() => setPaso('opciones')} className="px-8 py-3 font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] ">
                Entendido, salir de aquí
              </button>
            </div>
          )}

          </B2BPanel>
        </motion.div>
      </div>
    </div>
  );
}

export default function DenunciaAnonymaPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh flex items-center justify-center p-4">Cargando...</div>}>
      <DenunciaAnonymaContent />
    </Suspense>
  );
}

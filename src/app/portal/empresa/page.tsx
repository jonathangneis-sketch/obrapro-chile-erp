"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Users, Search, Mail, Phone, Cake, Briefcase, AlertCircle, RefreshCw } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { motion } from "framer-motion";

interface Colega {
  id: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  emailEmpresa: string | null;
  telefonoEmpresa: string | null;
  fechaNacimiento: string | null;
}

export default function EmpresaPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [colegas, setColegas] = useState<Colega[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarDirectorio = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/empresa/directorio");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => ({}));
        throw new Error(cuerpo?.error ?? "No se pudo cargar el directorio.");
      }
      const json = await res.json();
      setColegas(json.directorio || []);
    } catch (e) {
      console.error(e);
      // Antes esto solo era un `console.error`: la lista quedaba vacía y la
      // pantalla mostraba "Aún no hay compañeros registrados", que le dice al
      // trabajador algo falso sobre su empresa en vez de admitir el fallo.
      setError(e instanceof Error ? e.message : "No se pudo cargar el directorio.");
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => { if (user) void cargarDirectorio(); }, [user, cargarDirectorio]);

  if (cargandoSesion || cargando) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-orange-500/20 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--pt-text-muted)] font-medium">Cargando directorio de la empresa...</p>
        </div>
      </div>
    );
  }

  const filtroLower = busqueda.toLowerCase();
  const filtrados = colegas.filter(c =>
    c.nombres.toLowerCase().includes(filtroLower) ||
    c.apellidos.toLowerCase().includes(filtroLower) ||
    c.cargo.toLowerCase().includes(filtroLower)
  );

  const currentMonth = new Date().getMonth();
  const cumpleañeros = colegas.filter(c => {
    if (!c.fechaNacimiento) return false;
    return new Date(c.fechaNacimiento).getMonth() === currentMonth;
  }).sort((a, b) => new Date(a.fechaNacimiento!).getDate() - new Date(b.fechaNacimiento!).getDate());

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full space-y-6 sm:space-y-8 font-sans">

      {/* HEADER */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="pb-6 border-b border-[var(--pt-border)]"
      >
        <h2 className="text-[28px] sm:text-[36px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
          MI EMPRESA
        </h2>
        <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-1 uppercase tracking-wide">
          CONOCE A TU EQUIPO DE TRABAJO.
        </p>
      </motion.div>

      <div className="flex flex-col xl:flex-row gap-8">

        {/* MAIN CONTENT AREA: DIRECTORIO */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Users size={20} className="text-[var(--pt-text-muted)]" />
              <h3 className="text-[16px] font-bold font-mono uppercase tracking-widest text-[var(--pt-text)]">DIRECTORIO</h3>
            </div>
            <div className="relative w-full max-w-[240px] sm:max-w-none sm:w-64">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pt-text-muted)]" />
              <input
                type="text"
                placeholder="BUSCAR COMPAÑERO..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[12px] font-mono uppercase tracking-wide focus:outline-none focus:border-[var(--pt-accent)] transition-all"
              />
            </div>
          </div>

          {error && (
            <div role="alert" className="flex flex-col sm:flex-row sm:items-center gap-4 border border-[var(--pt-danger-border)] bg-[var(--pt-danger-soft)] px-5 py-4 mb-6 relative">
              <AlertCircle size={20} className="text-[var(--pt-danger)] shrink-0" />
              <p className="flex-1 text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-danger)]">{error}</p>
              <button
                onClick={() => void cargarDirectorio()}
                className="shrink-0 flex items-center gap-2 text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-danger)] border border-[var(--pt-danger-border)] hover:bg-[var(--pt-bg)] px-4 py-2 transition-colors active:scale-95"
              >
                <RefreshCw size={14} /> REINTENTAR
              </button>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            {error ? null : filtrados.length === 0 ? (
              <div className="col-span-full py-10 text-center text-[var(--pt-text-muted)] font-mono font-bold uppercase tracking-widest text-[12px] pt-card border border-dashed border-[var(--pt-border)]">
                {colegas.length === 0
                  ? "AÚN NO HAY COMPAÑEROS REGISTRADOS."
                  : `NO SE ENCONTRARON RESULTADOS PARA "${busqueda}".`}
              </div>
            ) : (
              filtrados.map((colega, index) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  key={colega.id}
                  className="pt-card border border-[var(--pt-border)] p-5 transition-colors flex flex-col gap-3 relative"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 bg-[var(--pt-bg)] flex items-center justify-center shrink-0 border border-[var(--pt-border)]">
                      <span className="text-[16px] font-mono font-bold text-[var(--pt-text-muted)]">
                        {colega.nombres.charAt(0)}{colega.apellidos.charAt(0)}
                      </span>
                    </div>
                    <div>
                      <h4 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] leading-tight">
                        {colega.nombres} {colega.apellidos}
                      </h4>
                      <div className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] flex items-center gap-1.5 mt-1 pt-num">
                        <Briefcase size={12} className="text-[var(--pt-accent)]" /> {colega.cargo}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-3 border-t border-[var(--pt-border)] flex flex-col gap-2">
                    {colega.emailEmpresa && (
                      <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] pt-num">
                        <Mail size={14} className="text-[var(--pt-text-muted)]" />
                        <a href={`mailto:${colega.emailEmpresa}`} className="hover:text-[var(--pt-accent)] transition-colors">{colega.emailEmpresa}</a>
                      </div>
                    )}
                    {colega.telefonoEmpresa && (
                      <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] pt-num">
                        <Phone size={14} className="text-[var(--pt-text-muted)]" />
                        <a href={`tel:${colega.telefonoEmpresa}`} className="hover:text-[var(--pt-accent)] transition-colors">{colega.telefonoEmpresa}</a>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* CUMPLEAÑOS SIDEBAR */}
        <div className="w-full xl:w-80 shrink-0">
          <div className="pt-card border border-[var(--pt-border)] overflow-hidden sticky top-8">
            <div className="bg-[var(--pt-bg)] px-6 py-5 flex items-center gap-3 border-b border-[var(--pt-border)]">
              <div className="w-10 h-10 border border-[var(--pt-border)] pt-card flex items-center justify-center text-[var(--pt-text)] shrink-0">
                <Cake size={20} strokeWidth={1.5} />
              </div>
              <div>
                <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] leading-tight">CUMPLEAÑOS</h3>
                <p className="text-[10px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)]">ESTE MES</p>
              </div>
            </div>

            <div className="p-3">
              {cumpleañeros.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-[var(--pt-border)] mx-3 mb-3">
                  <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)]">NO HAY CUMPLEAÑOS ESTE MES.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {cumpleañeros.map((c) => {
                    const dia = new Date(c.fechaNacimiento!).getDate();
                    const esHoy = new Date().getDate() === dia;

                    return (
                      <div key={c.id} className={`flex items-center gap-4 p-3 border transition-colors ${esHoy ? 'bg-[var(--pt-warn-soft)] border-[var(--pt-warn-border)]' : 'bg-[var(--pt-bg)] border-[var(--pt-border)] hover:border-[var(--pt-accent-ring)]'}`}>
                        <div className={`w-12 h-12 flex flex-col items-center justify-center border shrink-0 ${esHoy ? 'bg-[var(--pt-warn)] border-[var(--pt-warn)] text-[#000]' : 'pt-card border-[var(--pt-border)] text-[var(--pt-text)]'}`}>
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-widest mb-0.5">DÍA</span>
                          <span className="text-[16px] font-black leading-none font-mono pt-num">{dia}</span>
                        </div>
                        <div>
                          <div className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] leading-tight">
                            {c.nombres} {c.apellidos}
                          </div>
                          <div className="text-[10px] text-[var(--pt-text-muted)] font-mono uppercase tracking-wide mt-1">{c.cargo}</div>
                          {esHoy && <div className="text-[9.5px] font-mono font-bold text-[var(--pt-warn)] uppercase tracking-widest mt-1">¡CUMPLEAÑOS HOY! 🎉</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}

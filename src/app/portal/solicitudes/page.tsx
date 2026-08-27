"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Plus, Clock, CheckCircle2, XCircle, RefreshCw, Send, AlertCircle, FileText, ChevronRight, Loader2 } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface Solicitud {
  id: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string;
  dias: number;
  estado: string;
  creadoEn: string | null;
}

export default function SolicitudesPage() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();

  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [diasDisponibles, setDiasDisponibles] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({
    fechaInicio: "",
    fechaFin: "",
    observaciones: ""
  });

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargarSolicitudes = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/solicitudes");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => ({}));
        throw new Error(cuerpo?.error ?? "No se pudieron cargar tus solicitudes.");
      }
      const json = await res.json();
      setSolicitudes(json.solicitudes || []);
      // `|| 0` volvía a convertir "no registrado" en un número (cero días), que es
      // otra afirmación falsa. Se conserva el null tal como lo manda la API.
      setDiasDisponibles(typeof json.diasDisponibles === "number" ? json.diasDisponibles : null);
    } catch (e) {
      console.error(e);
      // Antes esto solo era `console.error`: la lista quedaba vacía y el saldo
      // en cero, así que un fallo del servidor se veía igual que "no tienes
      // solicitudes y te quedan 0 días". Dos cosas muy distintas.
      setError(e instanceof Error ? e.message : "No se pudieron cargar tus solicitudes.");
    } finally {
      setCargando(false);
    }
  }, [authFetch, router, salir]);

  useEffect(() => { if (user) void cargarSolicitudes(); }, [user, cargarSolicitudes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // El backend ya rechaza fechaFin < fechaInicio (Art. 67), pero solo
    // después de un roundtrip. Cortarlo aquí evita gastar un request en
    // rebotar algo que el propio formulario puede detectar.
    if (formData.fechaFin < formData.fechaInicio) {
      toast.error("La fecha de término no puede ser anterior a la fecha de inicio.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await authFetch("/api/portal/solicitudes", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "No se pudo procesar la solicitud.");
      }

      const resJson = await res.json();
      setShowModal(false);
      setFormData({ fechaInicio: "", fechaFin: "", observaciones: "" });
      
      toast.success(`Solicitud enviada. Se descontarán ${resJson.diasCobrados} días hábiles si es aprobada.`);
      
      void cargarSolicitudes();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cargandoSesion || cargando) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-[var(--pt-accent-ring)] border-t-[var(--pt-accent)] rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--pt-text-muted)] font-medium">Cargando tus solicitudes...</p>
        </div>
      </div>
    );
  }

  const getStatusConfig = (estado: string) => {
    const s = estado.toLowerCase();
    if (s === "aprobado") return { icon: CheckCircle2, color: "text-[var(--pt-ok)]", bg: "bg-[var(--pt-ok-soft)]", border: "border-[var(--pt-ok-border)]" };
    if (s === "rechazado") return { icon: XCircle, color: "text-[var(--pt-danger)]", bg: "bg-[var(--pt-danger-soft)]", border: "border-[var(--pt-danger-border)]" };
    return { icon: Clock, color: "text-[var(--pt-warn)]", bg: "bg-[var(--pt-warn-soft)]", border: "border-[var(--pt-warn-border)]" };
  };

  const parseDate = (d: string | null) => {
    if (!d) return "-";
    return new Date(d).toLocaleDateString("es-CL", { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // La barra de progreso anterior dividía por 15 —un "máximo legal" inventado—
  // así que con el saldo por defecto de 15 salía siempre 100% llena. El feriado
  // legal chileno es de 15 días hábiles por año trabajado (Art. 67), pero el
  // saldo acumulado puede ser mayor si el trabajador no lo ha tomado, de modo
  // que no hay un tope fijo contra el cual dibujar una barra. Se muestra la
  // cifra sola.

  return (
    <div className="flex-1 p-4 sm:p-8 max-w-5xl mx-auto w-full space-y-6 sm:space-y-8 font-sans">
      
      {/* HEADER PREMIUM */}
      {/* Breakpoints en `lg`, no `md`: el BottomNav móvil vive hasta 1024px
          (ver portal/layout.tsx). Pasar a layout desktop en `md` (768px) deja
          una franja de tablet atrapada en el shell móvil con el contenido ya
          aplanado horizontalmente. */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6"
      >
        <div>
          <h2 className="text-[28px] sm:text-[36px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
            SOLICITUDES
          </h2>
          <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-1 uppercase tracking-wider">
            GESTIONA TUS VACACIONES Y PERMISOS.
          </p>
        </div>
        <div className="flex gap-3 w-full lg:w-auto">
          <button
            onClick={() => void cargarSolicitudes()}
            disabled={cargando}
            aria-label="Actualizar solicitudes"
            title="Actualizar"
            className="flex items-center justify-center gap-2 text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] bg-[var(--pt-bg)] hover:pt-card w-12 h-12 transition-all active:scale-95 disabled:opacity-50 shrink-0 border border-[var(--pt-border)]"
          >
            <RefreshCw size={18} className={cargando ? "animate-spin" : ""} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex-1 lg:flex-none flex items-center justify-center gap-2 text-[13px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] px-6 h-12 transition-all active:scale-95 border border-transparent"
          >
            <Plus size={18} /> NUEVA SOLICITUD
          </button>
        </div>
      </motion.div>

      {/* DASHBOARD WIDGETS */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1 }}
        className="pt-card p-6 sm:p-8 border border-[var(--pt-border)] flex flex-col lg:flex-row items-center gap-8 relative"
      >
        <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[var(--pt-accent)]" />
        <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[var(--pt-accent)]" />

        <div className="w-20 h-20 bg-[var(--pt-bg)] flex items-center justify-center text-[var(--pt-accent)] shrink-0 border border-[var(--pt-accent)]">
          <Calendar size={32} strokeWidth={1.5} />
        </div>
        
        <div className="flex-1 w-full">
          <div className="flex justify-between items-end mb-3">
            <div>
              <p className="text-[var(--pt-text-muted)] font-mono font-bold uppercase tracking-[0.2em] text-[11px] mb-2">[ SALDO VACACIONES ]</p>
              {diasDisponibles !== null ? (
                <div className="text-[40px] font-mono font-black text-[var(--pt-text)] leading-none pt-num">
                  {diasDisponibles} <span className="text-[14px] text-[var(--pt-text-muted)] font-mono uppercase tracking-widest">DÍAS HÁBILES</span>
                </div>
              ) : (
                <div className="text-[20px] font-mono font-bold text-[var(--pt-text-muted)] leading-none uppercase">
                  NO REGISTRADO
                </div>
              )}
            </div>
            {diasDisponibles !== null && (
              <div className="text-[11px] font-mono font-bold text-[var(--pt-accent)] bg-[var(--pt-accent-soft)] border border-[var(--pt-accent-ring)] px-3 py-1 uppercase tracking-widest">
                LEGAL
              </div>
            )}
          </div>

          {diasDisponibles === null && (
            <p className="text-[11px] font-mono uppercase text-[var(--pt-text-muted)] leading-relaxed mt-2 border-t border-[var(--pt-border-subtle)] pt-3">
              TU EMPRESA TODAVÍA NO HA REGISTRADO TU SALDO. PUEDES SOLICITAR IGUAL: RRHH REVISA LOS DÍAS AL APROBAR.
            </p>
          )}
        </div>
      </motion.div>

      {/* LISTA DE SOLICITUDES (TIMELINE) */}
      <div className="space-y-4">
        <h3 className="text-[12px] font-mono font-bold text-[var(--pt-text-muted)] uppercase tracking-[0.2em] border-b border-[var(--pt-border-subtle)] pb-2">HISTORIAL DE SOLICITUDES</h3>
        
        {error ? (
          <div role="alert" className="bg-[var(--pt-danger-soft)] border border-[var(--pt-danger-border)] p-10 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-[var(--pt-bg)] border border-[var(--pt-danger-border)] flex items-center justify-center text-[var(--pt-danger)] mb-4">
              <AlertCircle size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-[15px] font-mono font-bold uppercase tracking-wider text-[var(--pt-text)] mb-2">ERROR DE LECTURA</h3>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-soft)] max-w-sm leading-relaxed">{error}</p>
            <button
              onClick={() => void cargarSolicitudes()}
              className="mt-5 inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-danger)] px-5 py-2.5 transition-colors"
            >
              <RefreshCw size={14} /> REINTENTAR
            </button>
          </div>
        ) : solicitudes.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="pt-card border border-[var(--pt-border)] border-dashed p-12 flex flex-col items-center justify-center text-center relative"
          >
            <div className="w-16 h-16 bg-[var(--pt-bg)] border border-[var(--pt-border)] flex items-center justify-center text-[var(--pt-text-muted)] mb-4">
              <Calendar size={28} strokeWidth={1.5} />
            </div>
            <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-2">SIN SOLICITUDES</h3>
            <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-muted)] max-w-sm">
              TUS PRÓXIMAS SOLICITUDES DE VACACIONES APARECERÁN AQUÍ.
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-5 inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] px-5 py-2.5 transition-colors"
            >
              <Plus size={14} /> NUEVA SOLICITUD
            </button>
          </motion.div>
        ) : (
          <div className="grid gap-4">
            <AnimatePresence>
              {solicitudes.map((sol, index) => {
                const Status = getStatusConfig(sol.estado);
                return (
                  <motion.div 
                    key={sol.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="pt-card border border-[var(--pt-border)] p-5 flex flex-col sm:flex-row gap-4 justify-between sm:items-center hover:border-[var(--pt-accent)] transition-colors relative"
                  >
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--pt-border)] opacity-30" />
                    
                    <div className="flex items-center gap-5 ml-2">
                      <div className={`w-10 h-10 flex items-center justify-center shrink-0 border ${Status.border} ${Status.bg} ${Status.color}`}>
                        <FileText size={18} strokeWidth={1.5} />
                      </div>
                      <div>
                        <h3 className="text-[14px] font-mono font-bold uppercase tracking-wider text-[var(--pt-text)]">{sol.tipo}</h3>
                        <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] mt-1">
                          {parseDate(sol.fechaInicio)} — {parseDate(sol.fechaFin)}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-6 border-t sm:border-0 border-[var(--pt-border-subtle)] pt-4 sm:pt-0 mt-2 sm:mt-0">
                      <div className="text-center sm:text-right flex flex-col items-center sm:items-end">
                        <span className="block text-[22px] font-mono font-black text-[var(--pt-text)] leading-none pt-num">{sol.dias}</span>
                        <span className="text-[10px] text-[var(--pt-text-muted)] font-mono font-bold uppercase tracking-widest mt-1">DÍAS</span>
                      </div>
                      
                      <div className={`flex items-center gap-1.5 px-3 py-1.5 border ${Status.border} ${Status.bg} ${Status.color}`}>
                        <Status.icon size={13} strokeWidth={2} />
                        <span className="text-[11px] font-mono font-bold uppercase tracking-widest">{sol.estado}</span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* MODAL NUEVA SOLICITUD */}
      <AnimatePresence>
        {showModal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pt-card"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="pt-card border border-[var(--pt-border)] w-full max-w-md flex flex-col relative"
            >
              <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[var(--pt-accent)]" />
              <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[var(--pt-accent)]" />
              
              <div className="px-6 py-5 border-b border-[var(--pt-border)] flex justify-between items-center bg-[var(--pt-bg)]">
                <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)]">NUEVA SOLICITUD</h3>
                <button
                  onClick={() => setShowModal(false)}
                  aria-label="Cerrar modal"
                  title="Cerrar"
                  className="w-8 h-8 flex items-center justify-center bg-transparent text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] hover:bg-[var(--pt-elevated)] border border-[var(--pt-border)] transition-colors"
                >
                  <XCircle size={18} strokeWidth={1.5} />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-6">
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-[11px] font-mono font-bold text-[var(--pt-text-muted)] uppercase tracking-wider">FECHA INICIO</label>
                    <input
                      type="date"
                      required
                      value={formData.fechaInicio}
                      onChange={e => setFormData({ ...formData, fechaInicio: e.target.value })}
                      className="w-full px-4 py-3 bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[13px] font-mono uppercase text-[var(--pt-text)] focus:outline-none focus:border-[var(--pt-accent)] transition-all"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="text-[11px] font-mono font-bold text-[var(--pt-text-muted)] uppercase tracking-wider">FECHA FIN</label>
                    <input
                      type="date"
                      required
                      value={formData.fechaFin}
                      onChange={e => setFormData({ ...formData, fechaFin: e.target.value })}
                      className="w-full px-4 py-3 bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[13px] font-mono uppercase text-[var(--pt-text)] focus:outline-none focus:border-[var(--pt-accent)] transition-all"
                    />
                  </div>
                </div>
                
                <div className="p-4 bg-[var(--pt-ok-soft)] border border-[var(--pt-ok-border)] flex gap-3 text-[var(--pt-ok)] text-[11px] font-mono uppercase tracking-wide">
                   <AlertCircle size={16} className="shrink-0 text-[var(--pt-ok)]" />
                   <p>EL SISTEMA CALCULA AUTOMÁTICAMENTE LOS DÍAS HÁBILES, SALTANDO SÁBADOS, DOMINGOS Y FERIADOS.</p>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-[11px] font-mono font-bold text-[var(--pt-text-muted)] uppercase tracking-wider">COMENTARIOS (OPCIONAL)</label>
                  <textarea
                    rows={2}
                    value={formData.observaciones}
                    onChange={e => setFormData({ ...formData, observaciones: e.target.value })}
                    placeholder="MOTIVO DE LA SOLICITUD..."
                    className="w-full px-4 py-3 bg-[var(--pt-bg)] border border-[var(--pt-border)] text-[13px] font-mono uppercase text-[var(--pt-text)] focus:outline-none focus:border-[var(--pt-accent)] transition-all resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 text-[13px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-text)] hover:bg-[var(--pt-accent)] border border-transparent hover:border-[var(--pt-accent)] h-14 transition-all active:scale-[0.98] disabled:opacity-70 mt-2"
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" size={20} />
                  ) : (
                    <>ENVIAR A JEFATURA <ChevronRight size={16} /></>
                  )}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

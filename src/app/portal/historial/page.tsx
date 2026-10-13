"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Calendar as CalendarIcon, MapPin, Clock as ClockIcon, ShieldCheck, WifiOff, AlertCircle, RefreshCw } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";

/**
 * `tipo` guarda la clave cruda ("inicio_colacion"). Se mostraba con la clase
 * `capitalize` de Tailwind, que solo sube la primera letra y deja el guion
 * bajo: el trabajador leía literalmente "Inicio_colacion".
 */
const ETIQUETA_MARCA: Record<string, string> = {
  entrada: "Entrada",
  salida: "Salida",
  inicio_colacion: "Inicio colación",
  fin_colacion: "Fin colación",
};

const etiquetaMarca = (tipo: string) =>
  ETIQUETA_MARCA[tipo] ?? tipo.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function HistorialPage() {
  const { user, cargando: cargandoSesion, authFetch, salir } = usePortalSession();
  const router = useRouter();

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);
  
  const [historial, setHistorial] = useState<any[]>([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Antes esta función tenía dos `if` sin `else` y un `catch` que solo hacía
   * `console.error`. Si la API respondía 500, o la sesión había expirado
   * (`authFetch` lanza en ese caso), no pasaba nada: `historial` quedaba vacío
   * y la pantalla mostraba "Aún no has registrado marcas de asistencia".
   * Le decía a un trabajador que nunca marcó cuando lo que falló fue el
   * servidor — en una app de control horario eso no es un detalle.
   */
  const cargarHistorial = async () => {
    try {
      setCargandoHistorial(true);
      setError(null);
      const res = await authFetch("/api/portal/asistencia");

      if (res.status === 401) {
        await salir();
        router.replace("/portal/login");
        return;
      }
      if (!res.ok) {
        const cuerpo = await res.json().catch(() => ({}));
        throw new Error(cuerpo?.error ?? "No se pudo cargar tu historial.");
      }

      const data = await res.json();
      setHistorial(data.marcajes ?? []);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se pudo cargar tu historial.");
    } finally {
      setCargandoHistorial(false);
    }
  };

  useEffect(() => {
    if (cargandoSesion || !user) return;
    cargarHistorial();
  }, [cargandoSesion, user]);

  if (cargandoSesion) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--pt-accent)]" />
      </div>
    );
  }

  // El redirect vive en un efecto (ver arriba), no en el render: llamar a
  // `router.replace` durante el render actualiza otro componente mientras
  // este se está renderizando, y React lo reporta como error en consola.
  if (!user) return null;

  // Agrupar historial por día
  const marcajesPorDia = historial.reduce((acc, marca) => {
    const d = new Date(Number(marca.timestamp));
    const fechaKey = format(d, "yyyy-MM-dd");
    if (!acc[fechaKey]) acc[fechaKey] = [];
    acc[fechaKey].push(marca);
    return acc;
  }, {} as Record<string, any[]>);

  const diasOrdenados = Object.keys(marcajesPorDia).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

  return (
    <div className="flex-1 flex flex-col min-h-[100dvh]">
      
      {/* Header Premium */}
      <div className="pt-card pt-12 pb-20 px-6 flex flex-col items-center text-[var(--pt-text)] border-b border-[var(--pt-border)] relative">
        <div className="absolute top-0 right-0 w-6 h-6 border-t border-r border-[var(--pt-accent)]" />
        <div className="absolute bottom-0 left-0 w-6 h-6 border-b border-l border-[var(--pt-accent)]" />
        
        <div className="relative z-10 w-full flex items-center justify-between mb-6">
          <div className="text-[12px] font-mono font-bold tracking-widest uppercase text-[var(--pt-text-muted)]">
            [ HISTORIAL ]
          </div>
          <div className="flex items-center gap-1.5 bg-[var(--pt-accent-soft)] border border-[var(--pt-accent-ring)] px-3 py-1 text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-accent)]">
            <ClockIcon size={14} strokeWidth={2} />
            REGISTRO
          </div>
        </div>
        
        <div className="relative z-10 flex flex-col items-center mb-4 text-center">
          <h1 className="text-[32px] sm:text-[40px] font-black font-sora tracking-widest uppercase leading-tight">
            MI ACTIVIDAD
          </h1>
          <p className="text-[var(--pt-text-muted)] font-mono text-[12px] mt-2 uppercase tracking-wide">
            REVISA TUS MARCAS DE ASISTENCIA REGISTRADAS.
          </p>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 px-5 mt-8 pb-32">
        <AnimatePresence mode="wait">
          
          {(
            <motion.div 
              key="tab-asistencia"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="space-y-6 max-w-2xl mx-auto"
            >
              {cargandoHistorial ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <Loader2 className="animate-spin text-[var(--pt-accent)]" size={32} />
                  <span className="text-[var(--pt-text-muted)] font-medium">Cargando historial...</span>
                </div>
              ) : error ? (
                /* "Falló la carga" y "no tienes marcas" son cosas distintas y
                   ahora se ven distintas. */
                <div role="alert" className="bg-[var(--pt-danger-soft)] border border-[var(--pt-danger-border)] p-10 text-center flex flex-col items-center">
                  <div className="w-16 h-16 bg-[var(--pt-bg)] border border-[var(--pt-danger-border)] flex items-center justify-center mb-4">
                    <AlertCircle size={28} className="text-[var(--pt-danger)]" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-[15px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-2">ERROR DE LECTURA</h3>
                  <p className="text-[11px] font-mono uppercase tracking-wide text-[var(--pt-text-soft)] max-w-sm leading-relaxed">{error}</p>
                  <button
                    onClick={() => void cargarHistorial()}
                    className="mt-5 inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-danger)] px-5 py-2.5 transition-colors"
                  >
                    <RefreshCw size={14} /> REINTENTAR
                  </button>
                </div>
              ) : diasOrdenados.length === 0 ? (
                <div className="pt-card border border-dashed border-[var(--pt-border)] p-10 text-center flex flex-col items-center relative">
                  <div className="w-16 h-16 bg-[var(--pt-bg)] border border-[var(--pt-border)] flex items-center justify-center mb-4">
                    <ClockIcon size={28} className="text-[var(--pt-text-muted)]" strokeWidth={1.5} />
                  </div>
                  <h3 className="text-[14px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] mb-2">SIN REGISTROS</h3>
                  <p className="text-[var(--pt-text-muted)] text-[11px] font-mono uppercase tracking-wide max-w-sm">AÚN NO HAS REGISTRADO MARCAS DE ASISTENCIA.</p>
                  <Link
                    href="/portal/asistencia"
                    className="mt-5 inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[#000] bg-[var(--pt-accent)] hover:bg-[var(--pt-accent-hover)] px-5 py-2.5 transition-colors"
                  >
                    <ClockIcon size={14} /> IR A MARCAR ASISTENCIA
                  </Link>
                </div>
              ) : (
                diasOrdenados.map((fecha) => (
                  <div key={fecha} className="pt-card border border-[var(--pt-border)] mb-4">
                    <div className="bg-[var(--pt-bg)] px-5 py-4 border-b border-[var(--pt-border)] flex items-center justify-between">
                      <h3 className="text-[12px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text)] flex items-center gap-2">
                        <CalendarIcon size={14} className="text-[var(--pt-text-muted)]" />
                        {isSameDay(new Date(fecha + "T12:00:00"), new Date()) 
                          ? "HOY" 
                          : format(new Date(fecha + "T12:00:00"), "dd/MM/yyyy", { locale: es })}
                      </h3>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--pt-text-muted)] pt-card px-2.5 py-1 border border-[var(--pt-border)]">
                        {marcajesPorDia[fecha].length} MARCA{marcajesPorDia[fecha].length !== 1 ? 'S' : ''}
                      </span>
                    </div>
                    
                    <div className="p-0">
                      {marcajesPorDia[fecha].map((marca: any, index: number) => {
                        const esEntrada = marca.tipo === "entrada";
                        const isOffline = !!marca.timestampOffline;
                        const isBorderBottom = index !== marcajesPorDia[fecha].length - 1;
                        return (
                          <div key={marca.id || index} className={`flex items-center gap-4 p-4 hover:bg-[var(--pt-bg)] transition-colors ${isBorderBottom ? 'border-b border-[var(--pt-border-subtle)]' : ''}`}>
                            <div className={`w-10 h-10 flex items-center justify-center shrink-0 border ${
                              esEntrada 
                                ? "bg-[var(--pt-ok-soft)] text-[var(--pt-ok)] border-[var(--pt-ok-border)]" 
                                : "bg-[var(--pt-accent-soft)] text-[var(--pt-accent)] border-[var(--pt-accent-ring)]"
                            }`}>
                              {esEntrada ? <ClockIcon size={18} strokeWidth={1.5} /> : <ClockIcon size={18} strokeWidth={1.5} className="rotate-180" />}
                            </div>
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-[13px] font-mono font-bold uppercase tracking-wider text-[var(--pt-text)]">{etiquetaMarca(marca.tipo)}</span>
                                {isOffline && (
                                  <span className="bg-[var(--pt-warn-soft)] text-[var(--pt-warn)] border border-[var(--pt-warn-border)] text-[9.5px] font-mono font-bold px-2 py-0.5 uppercase tracking-widest flex items-center gap-1">
                                    <WifiOff size={10} /> OFFLINE
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-mono uppercase tracking-widest text-[var(--pt-text-muted)] mt-1">
                                <div className="flex items-center gap-1.5">
                                  <ClockIcon size={12} className="text-[var(--pt-text-muted)]" />
                                  {format(new Date(Number(marca.timestamp)), "HH:mm")} HRS
                                </div>
                                {marca.geolocalizacion && (
                                  <div className="flex items-center gap-1.5">
                                    <MapPin size={12} className="text-[var(--pt-text-muted)]" />
                                    CON GPS
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          )}

          {/* Acá había una pestaña "Mis Turnos" con el turno, el horario y la
              colación escritos a mano en el JSX ("Administrativo Diurno",
              "08:00 - 18:00 hrs", "60 minutos libres"): sin fetch, sin API y sin
              relación alguna con el turno real del trabajador. A alguien en faena
              con turno 7x7 le afirmaba que tenía horario de oficina. Se elimina
              hasta que exista un endpoint de turnos de verdad. */}

        </AnimatePresence>
      </div>
    </div>
  );
}

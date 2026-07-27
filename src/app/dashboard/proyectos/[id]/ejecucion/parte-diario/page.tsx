"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, TrendingUp, Cloud, ChevronRight, CheckCircle2,
  AlertTriangle, Clock, Save, Calendar,
} from "lucide-react";
import { AsistenciaTab } from "./components/AsistenciaTab";
import { AvanceTab }     from "./components/AvanceTab";
import { ClimaTab }      from "./components/ClimaTab";
import { useParteDiarioStore, TrabajadorParteDiario, PartidaAvance, CondicionClima } from "./store";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { guardarParteDiario } from "@/lib/services/parteDiarioService";
import { uploadParteDiarioFoto } from "@/lib/services/storageService";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { CubicacionRepository } from "@/lib/repositories/CubicacionRepository";

// ── Tipos ────────────────────────────────────────────────────────────────────
type TabId = "asistencia" | "avance" | "clima";

interface Tab {
  id:    TabId;
  label: string;
  icon:  React.ReactNode;
  badge?: string;
}

const projectRepo = new ProjectRepository();

/** Etiqueta compacta del clima seleccionado para el KPI del header. */
const CLIMA_KPI: Record<CondicionClima, string> = {
  despejado: "☀️",
  parcialmente_nublado: "⛅",
  nublado: "☁️",
  lluvia_leve: "🌦️",
  lluvia_fuerte: "🌧️",
  viento_fuerte: "💨",
  tormenta: "⛈️",
  neblina: "🌫️",
};

const hoy = new Date();
const fechaHoy = hoy.toLocaleDateString("es-CL", {
  weekday: "long", day: "numeric", month: "long",
});

// ── Tabs ─────────────────────────────────────────────────────────────────────
const TABS: Tab[] = [
  { id: "asistencia", label: "Asistencia", icon: <Users  size={18} /> },
  { id: "avance",     label: "Avance",     icon: <TrendingUp size={18} /> },
  { id: "clima",      label: "Clima",      icon: <Cloud  size={18} /> },
];

// ── Estilos compartidos (Mobile-First, touch-safe, CSS vars) ─────────────────
export const TOUCH_BTN: React.CSSProperties = {
  minHeight: "52px",
  borderRadius: "12px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 700,
  fontSize: "14px",
  letterSpacing: "0.01em",
  transition: "transform 0.1s ease, opacity 0.15s ease",
  border: "none",
  userSelect: "none",
  WebkitTapHighlightColor: "transparent",
};

// ── Página principal ──────────────────────────────────────────────────────────
export default function ParteDiarioPage({ params }: { params: Promise<{ id: string }> }) {
  const [tabActivo, setTabActivo] = useState<TabId>("asistencia");
  const [guardado, setGuardado] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [proyectoNombre, setProyectoNombre] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const store = useParteDiarioStore();

  const { id: proyectoId } = React.use(params);
  const { sesion, loading: authLoading } = useAuth();
  const empresaId = sesion?.organizationId ?? "";

  React.useEffect(() => {
    if (!empresaId) return;
    // 0. Datos del proyecto (nombre real para el header)
    projectRepo.getById(proyectoId)
      .then((p) => {
        setProyectoNombre(p?.nombre ?? "Proyecto sin nombre");
        if (p?.lat && p?.lng) {
          setCoords({ lat: Number(p.lat), lng: Number(p.lng) });
        }
      })
      .catch(() => setProyectoNombre("Proyecto"));

    // 1. Trabajadores asignados al proyecto
    RRHHDocumentosRepository.listTrabajadoresPorProyecto(empresaId, proyectoId)
      .then((data) => {
        const workers: TrabajadorParteDiario[] = data.map((d) => ({
          id: d.id,
          nombre: `${d.nombres} ${d.apellidos}`.trim() || "Sin Nombre",
          rut: d.rut || "S/R",
          cargo: d.cargoId || "Operario",
          estado: "presente" // Default del día
        }));
        store.hidratarTrabajadores(workers);
      })
      .catch((err) => console.error("Error cargando trabajadores para el parte diario:", err));

    // 2. Suscripción a Partidas del Proyecto
    const unsubPartidas = CubicacionRepository.subscribePartidas(empresaId, proyectoId, (partsData) => {
      const parts: PartidaAvance[] = partsData.map(d => {
        return {
          id: d.id || "",
          nombre: d.descripcion || "Sin nombre",
          unidad: String(d.unidad || "un"),
          cantidadTotal: d.cantidad || 0,
          cantidadAcumulada: d.cantidadEjecutada || 0,
          cantidadHoy: 0,
          especialidad: (d as any).especialidad || "Estructura"
        };
      });
      store.hidratarPartidas(parts);
    });

    return () => {
      unsubPartidas();
    };
  }, [empresaId, proyectoId, store]);

  const handleGuardar = async () => {
    setIsSubmitting(true);
    try {
      const isOnline = typeof navigator !== "undefined" && navigator.onLine;
      let fotosUrls: string[] = [];

      // Si hay conexión, subimos las fotos primero
      if (isOnline) {
        if (store.fotos.length > 0) {
          toast.loading("Subiendo fotografías...");
          // Subida concurrente de fotos
          const uploadPromises = store.fotos.map(async (foto) => {
            if (!foto.file) return null;
            return uploadParteDiarioFoto(
              empresaId,
              proyectoId,
              new Date().toISOString().split("T")[0],
              foto.id,
              foto.file
            );
          });
          const results = await Promise.all(uploadPromises);
          fotosUrls = results.filter((url) => url !== null) as string[];
          toast.dismiss();
        }
      } else if (store.fotos.length > 0) {
        // Modo Offline con fotos pendientes
        toast.warning(
          "Sin conexión: Las fotos no se pueden subir offline. Se guardará solo el reporte de texto/asistencia en cola."
        );
      }

      // Preparamos payload
      const payload = {
        asistencia: store.trabajadores.map((t) => ({
          trabajadorId: t.id,
          nombre: t.nombre,
          rut: t.rut,
          cargo: t.cargo,
          estado: t.estado,
        })),
        avance: store.partidas.map((p) => ({
          partidaId: p.id,
          nombre: p.nombre,
          unidad: p.unidad,
          cantidadHoy: p.cantidadHoy,
        })),
        clima: {
          condicion: store.climaSeleccionado,
          fotosUrls,
          novedades: store.novedades,
        },
      };

      toast.loading("Guardando parte diario...");
      await guardarParteDiario(
        empresaId,
        proyectoId,
        new Date().toISOString().split("T")[0],
        payload
      );
      
      toast.dismiss();
      toast.success(isOnline ? "Parte diario guardado exitosamente." : "Parte diario encolado. Se sincronizará al recuperar conexión.");
      
      setGuardado(true);
      setTimeout(() => setGuardado(false), 2500);
      
      // Limpiar fotos luego de guardar
      useParteDiarioStore.getState().reset();
    } catch (error) {
      toast.dismiss();
      toast.error("Hubo un error al guardar el parte diario.");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "transparent", color: "var(--text-primary)" }}
    >
      {/* ── Header sticky ────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-30 px-4 pt-4 pb-2"
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        {/* Fecha + proyecto */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <Calendar size={12} style={{ color: "var(--primary)" }} />
              <p style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Parte Diario
              </p>
            </div>
            <h1 style={{ fontSize: "17px", fontWeight: 900, color: "var(--text-primary)", lineHeight: 1.2 }}>
              {proyectoNombre ?? "Cargando…"}
            </h1>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "2px", textTransform: "capitalize" }}>
              {fechaHoy}
            </p>
          </div>

          {/* Botón Guardar */}
          <motion.button
            whileTap={{ scale: 0.93 }}
            onClick={handleGuardar}
            style={{
              ...TOUCH_BTN,
              minWidth: "100px",
              padding: "0 16px",
              gap: "6px",
              background: guardado
                ? "rgba(22,163,74,0.12)"
                : "var(--primary)",
              color: guardado ? "#16A34A" : "var(--text-inverse)",
              border: guardado ? "1px solid rgba(22,163,74,0.3)" : "none",
              fontSize: "13px",
              flexShrink: 0,
            }}
          >
            {guardado ? (
              <><CheckCircle2 size={15} /> Guardado</>
            ) : isSubmitting ? (
              <><motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}><Clock size={15} /></motion.div> Guardando...</>
            ) : (
              <><Save size={15} /> Guardar</>
            )}
          </motion.button>
        </div>

        {/* KPI strip — derivado del estado real del parte, nunca hardcodeado */}
        <div className="flex gap-2 mb-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {(() => {
            const presentes = store.trabajadores.filter((t) => t.estado === "presente").length;
            const ausentes = store.trabajadores.length - presentes;
            const totalCant = store.partidas.reduce((s, p) => s + p.cantidadTotal, 0);
            const acumCant = store.partidas.reduce((s, p) => s + p.cantidadAcumulada + p.cantidadHoy, 0);
            const avance = totalCant > 0 ? `${Math.min(100, Math.round((acumCant / totalCant) * 100))}%` : "—";
            const clima = store.climaSeleccionado ? CLIMA_KPI[store.climaSeleccionado] : "—";
            return [
              { label: "Pres.",  val: String(presentes), color: "#2D6BE4" },
              { label: "Ausen.", val: String(ausentes),  color: "#DC2626" },
              { label: "Avance", val: avance,            color: "#16A34A" },
              { label: "Clima",  val: clima,             color: "#F59E0B" },
            ];
          })().map((k) => (
            <div
              key={k.label}
              className="flex-shrink-0 rounded-xl px-3 py-2 flex flex-col items-center"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                minWidth: "68px",
              }}
            >
              <span style={{ fontSize: "18px", fontWeight: 900, color: k.color, fontFamily: "var(--font-jetbrains)" }}>
                {k.val}
              </span>
              <span style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                {k.label}
              </span>
            </div>
          ))}
        </div>

        {/* Tab bar */}
        <div
          className="flex gap-1 rounded-xl p-1"
          style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}
          role="tablist"
        >
          {TABS.map((tab) => {
            const activo = tabActivo === tab.id;
            return (
              <motion.button
                key={tab.id}
                role="tab"
                aria-selected={activo}
                whileTap={{ scale: 0.96 }}
                onClick={() => setTabActivo(tab.id)}
                style={{
                  flex: 1,
                  minHeight: "44px",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  fontSize: "13px",
                  fontWeight: activo ? 800 : 500,
                  cursor: "pointer",
                  border: "none",
                  transition: "all 0.18s ease",
                  background: activo ? "var(--primary)" : "transparent",
                  color: activo ? "#fff" : "var(--text-muted)",
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                {tab.icon}
                <span className="hidden sm:inline">{tab.label}</span>
                {tab.id === "asistencia" && activo && store.trabajadores.length > 0 && (
                  <span style={{ background: "rgba(255,255,255,0.25)", borderRadius: "20px", fontSize: "10px", padding: "1px 6px", fontWeight: 700 }}>
                    {store.trabajadores.length}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      </header>

      {/* ── Contenido ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-auto px-4 py-4">
        <AnimatePresence mode="wait" initial={false}>
          {tabActivo === "asistencia" && (
            <motion.div key="asistencia" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <AsistenciaTab />
            </motion.div>
          )}
          {tabActivo === "avance" && (
            <motion.div key="avance" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <AvanceTab />
            </motion.div>
          )}
          {tabActivo === "clima" && (
            <motion.div key="clima" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.15 }}>
              <ClimaTab coords={coords} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Footer ────────────────────────────────────────────────────────────── */}
      <footer
        className="sticky bottom-0 px-4 py-3 flex items-center justify-between"
        style={{ background: "var(--bg-surface)", borderTop: "1px solid var(--border-default)", backdropFilter: "blur(12px)" }}
      >
        <div className="flex items-center gap-1.5">
          <Clock size={12} style={{ color: "var(--text-muted)" }} />
          <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "var(--font-jetbrains)" }}>
            {hoy.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertTriangle size={11} style={{ color: "#F59E0B" }} />
          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Sin conexión · se sincroniza al reconectar</span>
        </div>
        <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
      </footer>
    </div>
  );
}

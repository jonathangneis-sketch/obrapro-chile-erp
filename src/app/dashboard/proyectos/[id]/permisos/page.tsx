"use client";
import { toast } from "sonner";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ChevronLeft,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  FileText,
  Building2,
  Scale,
  MapPin,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  tramitesService,
  Tramite,
  EstadoTramite,
} from "@/lib/services/tramitesService";
import { useAuth } from "@/contexts/AuthContext";
import { TechnicalGlass, StatusBadge } from "@/components/kernel/BaseElements";

let _uid = 0;
function uid() {
  return `tramite_${Date.now()}_${++_uid}`;
}

const ESTADOS: Record<
  EstadoTramite,
  { label: string; color: string; bg: string; icon: React.ElementType }
> = {
  pendiente: {
    label: "Pendiente",
    color: "var(--status-warning)",
    bg: "color-mix(in srgb, var(--status-warning) 12%, transparent)",
    icon: Clock,
  },
  en_tramitacion: {
    label: "En Tramitación",
    color: "var(--status-info)",
    bg: "color-mix(in srgb, var(--status-info) 12%, transparent)",
    icon: FileText,
  },
  aprobado: {
    label: "Aprobado",
    color: "var(--status-success)",
    bg: "color-mix(in srgb, var(--status-success) 12%, transparent)",
    icon: CheckCircle2,
  },
  rechazado: {
    label: "Rechazado",
    color: "var(--status-error)",
    bg: "color-mix(in srgb, var(--status-error) 12%, transparent)",
    icon: XCircle,
  },
};

const ENTIDADES = [
  "DOM",
  "SEC",
  "SEREMI MINVU",
  "SEREMI Salud",
  "SASIPA",
  "Dirección de Obras",
  "SII",
  "Otra",
];

const TRAMITES_TIPO = [
  "Permiso de Edificación (F.15-1)",
  "Recepción Final de Obras (F.15)",
  "Certificado de Informaciones Previas (CIP)",
  "Permiso SEC — Instalaciones Eléctricas",
  "Permiso SEC — Gas",
  "Anteproyecto DOM",
  "Certificado de Número Municipal",
  "Informe Sanitario",
  "Otro trámite",
];

function nuevaTramite(proyectoId: string): Tramite {
  return {
    id: uid(),
    proyectoId,
    nombre: "Permiso de Edificación (F.15-1)",
    entidad: "DOM",
    estado: "pendiente",
    fechaIngreso: new Date().toISOString().split("T")[0],
    fechaVencimiento: "",
    numero: "",
    notas: "",
  };
}

export default function PermisosPage() {
  const { user } = useAuth();
  const { proyectoActivo, proyectoId } = useProyectoActivo();
  const [tramites, setTramites] = useState<Tramite[]>([]);
  const [cargando, setCargando] = useState(true);
  const [expandido, setExpandido] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Cargar desde Firestore
  useEffect(() => {
    if (!proyectoId || !user) {
      setTimeout(() => setCargando(false), 0);
      return;
    }
    const load = async () => {
      setCargando(true);
      try {
        const data = await tramitesService.listByProyecto(proyectoId);
        setTramites(data);
      } catch (err) {
        console.error("Error al cargar trámites:", err);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setCargando(false);
      }
    };
    load();
  }, [proyectoId, user]);

  // Último estado conocido, para guardar sin ejecutar efectos dentro de setState.
  const tramitesRef = useRef<Tramite[]>([]);
  tramitesRef.current = tramites;
  // Un temporizador por trámite: con uno solo compartido, editar el trámite A y
  // luego el B dentro de 1,5 s descartaba el guardado de A.
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const guardarTramite = useCallback(async (t: Tramite) => {
    setGuardando(true);
    try {
      await tramitesService.save(t);
    } catch (err) {
      console.error("Error al guardar trámite:", err);
      toast.error("No se pudo guardar el trámite. Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  }, []);

  const agregar = useCallback(async () => {
    if (!proyectoId) return;
    const t = nuevaTramite(proyectoId);
    setTramites((prev) => [...prev, t]);
    setExpandido(t.id);
    try {
      setGuardando(true);
      await tramitesService.save(t);
    } catch (err) {
      console.error("Error al crear trámite:", err);
      // No dejar en pantalla un trámite que no existe en la base de datos.
      setTramites((prev) => prev.filter((x) => x.id !== t.id));
      setExpandido(null);
      toast.error("No se pudo crear el trámite. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  }, [proyectoId]);

  const actualizar = useCallback(
    (id: string, campo: keyof Tramite, valor: unknown) => {
      setTramites((prev) =>
        prev.map((t) => (t.id === id ? { ...t, [campo]: valor } : t)),
      );
      const previo = timersRef.current.get(id);
      if (previo) clearTimeout(previo);
      timersRef.current.set(
        id,
        setTimeout(() => {
          timersRef.current.delete(id);
          const t = tramitesRef.current.find((x) => x.id === id);
          if (t) void guardarTramite(t);
        }, 1500),
      );
    },
    [guardarTramite],
  );

  const eliminar = useCallback(async (id: string) => {
    const previo = tramitesRef.current.find((t) => t.id === id);
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setTramites((prev) => prev.filter((t) => t.id !== id));
    setExpandido(null);
    try {
      setGuardando(true);
      await tramitesService.delete(id);
    } catch (err) {
      console.error("Error al eliminar trámite:", err);
      if (previo) setTramites((prev) => [...prev, previo]);
      toast.error("No se pudo eliminar el trámite.");
    } finally {
      setGuardando(false);
    }
  }, []);

  const kpis = [
    {
      label: "Total Trámites",
      valor: tramites.length,
      color: "var(--status-info)",
    },
    {
      label: "Aprobados",
      valor: tramites.filter((t) => t.estado === "aprobado").length,
      color: "var(--status-success)",
    },
    {
      label: "En Tramitación",
      valor: tramites.filter((t) => t.estado === "en_tramitacion").length,
      color: "var(--status-info)",
    },
    {
      label: "Pendientes",
      valor: tramites.filter((t) => t.estado === "pendiente").length,
      color: "var(--status-warning)",
    },
  ];

  return (
    <div
      className="min-h-full p-4 @3xl:p-8 pb-24"
      style={{ background: "transparent" }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 mb-8 flex-wrap">
        <Link
          href={`/dashboard/proyectos/${proyectoId}`}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            color: "var(--text-secondary)",
          }}
        >
          <ChevronLeft size={14} /> Dashboard
        </Link>
        <div
          className="h-4 w-px"
          style={{ background: "var(--border-default)" }}
        />
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <ShieldCheck size={16} className="shrink-0" style={{ color: "var(--status-success)" }} />
          <span
            className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: "var(--text-tertiary)" }}
          >
            Permisos y Normativa
          </span>
          {proyectoActivo?.nombre && (
            <span
              className="text-[10px] font-semibold"
              style={{ color: "var(--text-secondary)" }}
            >
              · {proyectoActivo.nombre}
            </span>
          )}
        </div>

        {guardando && (
          <div className="ml-auto flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ background: "var(--status-warning)" }}
            />
            <span
              className="text-[9.5px] font-black uppercase tracking-widest"
              style={{ color: "var(--text-tertiary)" }}
            >
              Sincronizando Firestore...
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="min-w-0">
          <h1
            className="text-2xl font-black tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Expediente DOM
          </h1>
          <p
            className="text-xs mt-0.5"
            style={{ color: "var(--text-secondary)" }}
          >
            Control normativo centralizado Ley 20.016
          </p>
        </div>
        <button
          onClick={agregar}
          disabled={!proyectoId || cargando}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--brand-primary)", color: "#fff" }}
        >
          <Plus size={13} /> Nuevo Trámite
        </button>
      </div>

      <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-3 mb-6">
        {kpis.map((k, i) => (
          <div key={k.label} style={{ animationDelay: `${i * 50}ms` }}>
            <TechnicalGlass className="p-4 h-full min-w-0 break-words">
              <p
                className="text-[9.5px] font-black uppercase tracking-widest mb-2"
                style={{ color: "var(--text-tertiary)" }}
              >
                {k.label}
              </p>
              <p
                className="text-2xl font-black"
                style={{
                  color: k.color,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              >
                {k.valor}
              </p>
            </TechnicalGlass>
          </div>
        ))}
      </div>

      {!cargando && !proyectoId && (
        <TechnicalGlass className="py-16 text-center">
          <AlertTriangle
            size={36}
            className="mx-auto mb-4 opacity-30"
            style={{ color: "var(--status-warning)" }}
          />
          <p
            className="text-xs font-black uppercase tracking-widest mb-2"
            style={{ color: "var(--status-warning)" }}
          >
            Sin proyecto activo
          </p>
          <Link
            href="/dashboard/proyectos"
            className="inline-block px-4 py-2 mt-2 rounded-lg text-[10px] font-black uppercase tracking-widest bg-[var(--status-info)] text-[var(--text-primary)] hover:brightness-110 transition-colors"
          >
            Ir a Proyectos →
          </Link>
        </TechnicalGlass>
      )}

      {!cargando && proyectoId && tramites.length === 0 && (
        <TechnicalGlass className="py-16 text-center">
          <ShieldCheck
            size={36}
            className="mx-auto mb-4 opacity-20"
            style={{ color: "var(--text-tertiary)" }}
          />
          <p
            className="text-xs font-black uppercase tracking-widest mb-2"
            style={{ color: "var(--text-tertiary)" }}
          >
            Expediente Vacío
          </p>
          <p
            className="text-[11px] mb-4"
            style={{ color: "var(--text-secondary)" }}
          >
            Abre el primer trámite municipal o certificado de especialidad
          </p>
          <button
            onClick={agregar}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest bg-[var(--status-info)] text-[var(--text-primary)] hover:brightness-110 transition-colors"
          >
            <Plus size={12} /> Agregar Trámite
          </button>
        </TechnicalGlass>
      )}

      <div className="space-y-2">
        <AnimatePresence>
          {tramites.map((t, i) => {
            const est = ESTADOS[t.estado];
            const EIcon = est.icon;
            const isOpen = expandido === t.id;

            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-xl border overflow-hidden transition-all shadow-sm"
                style={{
                  background: "var(--bg-elevated)",
                  borderColor: isOpen
                    ? "var(--border-focus)"
                    : "var(--border-default)",
                }}
              >
                <div
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[var(--bg-base)]/5 dark:hover:bg-[var(--bg-surface)]/5 transition-colors"
                  onClick={() => setExpandido(isOpen ? null : t.id)}
                >
                  <div
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg flex-shrink-0"
                    style={{ background: est.bg }}
                  >
                    <EIcon size={11} style={{ color: est.color }} />
                    <span
                      className="text-[9.5px] font-black uppercase tracking-widest"
                      style={{ color: est.color }}
                    >
                      {est.label}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className="text-xs font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {t.nombre}
                    </p>
                    <p
                      className="text-[9.5px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {t.entidad}
                      {t.numero ? ` · N° ${t.numero}` : ""}
                    </p>
                  </div>

                  {t.fechaIngreso && (
                    <span
                      className="text-[9.5px] flex-shrink-0 hidden md:block"
                      style={{
                        color: "var(--text-tertiary)",
                        fontFamily: "JetBrains Mono",
                      }}
                    >
                      IN: {t.fechaIngreso}
                    </span>
                  )}

                  {isOpen ? (
                    <ChevronUp
                      size={14}
                      style={{ color: "var(--text-tertiary)" }}
                    />
                  ) : (
                    <ChevronDown
                      size={14}
                      style={{ color: "var(--text-tertiary)" }}
                    />
                  )}
                </div>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div
                        className="px-4 pb-4 pt-2 border-t grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-3 gap-4 [&>div]:min-w-0"
                        style={{ borderColor: "var(--border-default)" }}
                      >
                        <div className="@md:col-span-2 flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Trámite
                          </label>
                          <select
                            value={t.nombre}
                            onChange={(e) =>
                              actualizar(t.id, "nombre", e.target.value)
                            }
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {TRAMITES_TIPO.map((n) => (
                              <option key={n} value={n}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Estado
                          </label>
                          <select
                            value={t.estado}
                            onChange={(e) =>
                              actualizar(
                                t.id,
                                "estado",
                                e.target.value as EstadoTramite,
                              )
                            }
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: ESTADOS[t.estado].color,
                            }}
                          >
                            {(
                              Object.entries(ESTADOS) as [
                                EstadoTramite,
                                (typeof ESTADOS)[EstadoTramite],
                              ][]
                            ).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Entidad Revisora
                          </label>
                          <select
                            value={t.entidad}
                            onChange={(e) =>
                              actualizar(t.id, "entidad", e.target.value)
                            }
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {ENTIDADES.map((e) => (
                              <option key={e} value={e}>
                                {e}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            N° Expediente
                          </label>
                          <input
                            value={t.numero}
                            onChange={(e) =>
                              actualizar(t.id, "numero", e.target.value)
                            }
                            placeholder="Ej: 2024-000123"
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Ingreso DOM
                          </label>
                          <input
                            type="date"
                            value={t.fechaIngreso}
                            onChange={(e) =>
                              actualizar(t.id, "fechaIngreso", e.target.value)
                            }
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>

                        <div className="@md:col-span-2 @3xl:col-span-3 flex flex-col gap-1.5">
                          <label
                            className="text-[9.5px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-tertiary)" }}
                          >
                            Registro de Observaciones
                          </label>
                          <textarea
                            value={t.notas}
                            onChange={(e) =>
                              actualizar(t.id, "notas", e.target.value)
                            }
                            rows={3}
                            placeholder="Detalle de documentos faltantes, actas de inspección, profesionales a cargo..."
                            className="rounded-lg px-3 py-2 text-xs font-semibold focus:outline-none resize-none focus:ring-1 focus:ring-[var(--status-info)]"
                            style={{
                              background: "var(--bg-base)",
                              border: "1px solid var(--border-default)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>

                        <div className="@md:col-span-2 @3xl:col-span-3 flex justify-end">
                          <button
                            onClick={() => eliminar(t.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9.5px] font-black uppercase tracking-widest transition-all hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]"
                            style={{ color: "var(--status-error)" }}
                          >
                            <Trash2 size={11} /> Eliminar Expediente
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {tramites.length > 0 && (
        <TechnicalGlass className="mt-8 p-5">
          <p
            className="text-[9.5px] font-black uppercase tracking-widest mb-3"
            style={{ color: "var(--text-tertiary)" }}
          >
            Base Normativa
          </p>
          <div className="flex flex-wrap gap-4">
            {[
              { icon: FileText, label: "Ley 20.016" },
              { icon: Scale, label: "OGUC 2026" },
              { icon: Building2, label: "LGUC" },
            ].map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-widest"
                style={{ color: "var(--brand-primary)" }}
              >
                <Icon size={11} /> {label}
              </span>
            ))}
          </div>
        </TechnicalGlass>
      )}
    </div>
  );
}

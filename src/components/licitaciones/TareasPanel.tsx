"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckSquare, Square, Plus, Clock, AlertTriangle,
  User, ChevronDown, Trash2, Target, Zap, ClipboardList,
} from "lucide-react";
import {
  useLicitacionesStore,
  type TareaLicitacion,
  type EtapaLicitacion,
} from "@/lib/stores/useLicitacionesStore";

interface TareasPanelProps {
  oportunidadId: string;
  etapa: EtapaLicitacion;
  fechaCierre: string;
}

const AREAS_COLOR: Record<TareaLicitacion["area"], string> = {
  tecnica: "text-blue-600 bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/40",
  economica: "text-violet-600 bg-violet-50 dark:bg-violet-950/30 border-violet-200 dark:border-violet-900/40",
  legal: "text-amber-600 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/40",
  administrativa: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40",
};

const PRIORIDAD_COLOR: Record<TareaLicitacion["prioridad"], string> = {
  alta: "bg-rose-500",
  media: "bg-amber-500",
  baja: "bg-zinc-400",
};

// Tareas automáticas al pasar a cada etapa
const TAREAS_AUTOMATICAS: Record<string, Omit<TareaLicitacion, "id">[]> = {
  "En Estudio Técnico": [
    { titulo: "Descargar y leer bases técnicas y administrativas", area: "tecnica", prioridad: "alta", completada: false },
    { titulo: "Revisar aclaraciones y foro público del organismo", area: "tecnica", prioridad: "alta", completada: false },
    { titulo: "Calcular cubicación y costo directo (APU)", area: "economica", prioridad: "alta", completada: false },
    { titulo: "Verificar vigencia de documentos (F30-1, Patente, Vigencia Sociedad)", area: "administrativa", prioridad: "alta", completada: false },
    { titulo: "Validar habilitaciones del organismo (MOP, SERVIU, Municipio)", area: "legal", prioridad: "media", completada: false },
  ],
  "Aprobadas / Costeadas": [
    { titulo: "Redactar propuesta técnica punto a punto (espejo a bases)", area: "tecnica", prioridad: "alta", completada: false },
    { titulo: "Completar Anexo Económico en formato exacto de las bases", area: "economica", prioridad: "alta", completada: false },
    { titulo: "Solicitar Boleta de Seriedad a Finanzas", area: "administrativa", prioridad: "alta", completada: false },
    { titulo: "Preparar CVs de profesionales clave (Residente, Prevencionista)", area: "tecnica", prioridad: "media", completada: false },
    { titulo: "Redactar Carta Gantt y cronograma", area: "tecnica", prioridad: "media", completada: false },
    { titulo: "Recopilar certificados de obras ejecutadas (actas, OC previas)", area: "administrativa", prioridad: "media", completada: false },
  ],
  "Cargadas / Enviadas": [
    { titulo: "Cargar TODOS los documentos en Mercado Público (4h antes del cierre)", area: "administrativa", prioridad: "alta", completada: false },
    { titulo: "Verificar que la oferta técnica y económica estén completas", area: "tecnica", prioridad: "alta", completada: false },
    { titulo: "Confirmar recepción de la oferta en la plataforma", area: "administrativa", prioridad: "alta", completada: false },
    { titulo: "Registrar número de folio de la oferta enviada", area: "legal", prioridad: "media", completada: false },
  ],
};

function diasHasta(fechaISO: string): number {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(fechaISO);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

export default function TareasPanel({
  oportunidadId,
  etapa,
  fechaCierre,
}: TareasPanelProps) {
  const { oportunidades, addTarea, toggleTarea } = useLicitacionesStore();
  const op = oportunidades.find((o) => o.id === oportunidadId);
  const tareas = op?.tareas || [];

  const [showForm, setShowForm] = useState(false);
  const [nuevaTarea, setNuevaTarea] = useState<Omit<TareaLicitacion, "id">>({
    titulo: "",
    area: "tecnica",
    prioridad: "media",
    completada: false,
  });

  const diasAlCierre = diasHasta(fechaCierre);
  const completadas = tareas.filter((t) => t.completada).length;
  const totalTareas = tareas.length;
  const pct = totalTareas > 0 ? Math.round((completadas / totalTareas) * 100) : 0;
  const tareasVencidas = tareas.filter(
    (t) => !t.completada && t.vencimiento && diasHasta(t.vencimiento) < 0
  ).length;
  const tareasUrgentes = tareas.filter(
    (t) => !t.completada && t.vencimiento && diasHasta(t.vencimiento) <= 2 && diasHasta(t.vencimiento) >= 0
  ).length;

  const handleAgregarAutomaticas = () => {
    const plantillas = TAREAS_AUTOMATICAS[etapa] || [];
    plantillas.forEach((t, i) => {
      addTarea(oportunidadId, {
        ...t,
        id: `auto-${etapa}-${i}-${Date.now()}`,
      });
    });
  };

  const handleAgregarTarea = () => {
    if (!nuevaTarea.titulo.trim()) return;
    addTarea(oportunidadId, {
      ...nuevaTarea,
      id: `manual-${Date.now()}`,
    });
    setNuevaTarea({ titulo: "", area: "tecnica", prioridad: "media", completada: false });
    setShowForm(false);
  };

  // Agrupar tareas por área
  const areas: TareaLicitacion["area"][] = ["administrativa", "tecnica", "economica", "legal"];
  const tareasPorArea = areas.map((area) => ({
    area,
    items: tareas.filter((t) => t.area === area),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      {/* Header con progreso */}
      <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <ClipboardList size={18} className="text-violet-500" />
              Gestión de Tareas
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              {completadas}/{totalTareas} completadas
              {tareasVencidas > 0 && (
                <span className="ml-2 text-rose-500 font-bold">
                  • {tareasVencidas} vencida{tareasVencidas > 1 ? "s" : ""}
                </span>
              )}
              {tareasUrgentes > 0 && (
                <span className="ml-2 text-amber-500 font-bold">
                  • {tareasUrgentes} urgente{tareasUrgentes > 1 ? "s" : ""}
                </span>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-zinc-400 uppercase mb-1">Cierre en</p>
            <p
              className={`text-2xl font-black font-mono ${
                diasAlCierre <= 1
                  ? "text-rose-500"
                  : diasAlCierre <= 3
                  ? "text-amber-500"
                  : "text-zinc-900 dark:text-white"
              }`}
            >
              {diasAlCierre < 0 ? "Cerrada" : `${diasAlCierre}d`}
            </p>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="space-y-1.5">
          <div className="h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full transition-all ${
                pct >= 100
                  ? "bg-emerald-500"
                  : pct >= 60
                  ? "bg-blue-500"
                  : pct >= 30
                  ? "bg-amber-500"
                  : "bg-rose-500"
              }`}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
          <p className="text-[10px] font-bold text-zinc-400">{pct}% completado</p>
        </div>

        {/* Alertas temporales */}
        {[72, 48, 24, 4].map((h) => {
          if (diasAlCierre * 24 <= h && diasAlCierre * 24 > h - 24) {
            return (
              <div key={h} className="mt-4 flex items-center gap-2 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-lg p-3">
                <AlertTriangle size={14} className="text-rose-500 shrink-0" />
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  ⚠ Cierre en aprox. {h}h — Verifica que la oferta esté lista para cargar
                </p>
              </div>
            );
          }
          return null;
        })}
      </div>

      {/* Botones de acción */}
      <div className="flex gap-3">
        <button
          onClick={handleAgregarAutomaticas}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm rounded-xl transition-colors shadow-sm"
        >
          <Zap size={16} />
          Generar Tareas para &quot;{etapa}&quot;
        </button>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 py-2.5 px-4 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-bold text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 transition-colors"
        >
          <Plus size={16} />
          Manual
        </button>
      </div>

      {/* Formulario nueva tarea */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-3"
          >
            <input
              type="text"
              placeholder="Título de la tarea..."
              value={nuevaTarea.titulo}
              onChange={(e) => setNuevaTarea({ ...nuevaTarea, titulo: e.target.value })}
              className="w-full px-3 py-2.5 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={nuevaTarea.area}
                onChange={(e) =>
                  setNuevaTarea({
                    ...nuevaTarea,
                    area: e.target.value as TareaLicitacion["area"],
                  })
                }
                className="px-3 py-2 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-bold focus:outline-none"
              >
                <option value="tecnica">Técnica</option>
                <option value="economica">Económica</option>
                <option value="legal">Legal</option>
                <option value="administrativa">Administrativa</option>
              </select>
              <select
                value={nuevaTarea.prioridad}
                onChange={(e) =>
                  setNuevaTarea({
                    ...nuevaTarea,
                    prioridad: e.target.value as TareaLicitacion["prioridad"],
                  })
                }
                className="px-3 py-2 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs font-bold focus:outline-none"
              >
                <option value="alta">🔴 Alta</option>
                <option value="media">🟡 Media</option>
                <option value="baja">⚪ Baja</option>
              </select>
              <input
                type="date"
                value={nuevaTarea.vencimiento || ""}
                onChange={(e) =>
                  setNuevaTarea({ ...nuevaTarea, vencimiento: e.target.value })
                }
                className="px-3 py-2 bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl text-xs focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAgregarTarea}
                className="flex-1 py-2 bg-zinc-900 dark:bg-white text-white dark:text-black font-bold text-sm rounded-xl hover:bg-black dark:hover:bg-zinc-200 transition-colors"
              >
                Agregar Tarea
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="py-2 px-4 text-zinc-500 hover:text-zinc-700 font-bold text-sm transition-colors"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista por área */}
      {tareasPorArea.length === 0 ? (
        <div className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center">
          <Target size={32} className="text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-500">Sin tareas registradas</p>
          <p className="text-xs text-zinc-400 mt-1">
            Genera las tareas automáticas para la etapa actual
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tareasPorArea.map(({ area, items }) => {
            const areaLabel = {
              tecnica: "🔵 Técnica",
              economica: "🟣 Económica",
              legal: "🟡 Legal",
              administrativa: "🟢 Administrativa",
            }[area];

            return (
              <div key={area}>
                <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 px-1">
                  {areaLabel}
                </h4>
                <div className="space-y-2">
                  {items.map((tarea) => {
                    const diasV = tarea.vencimiento
                      ? diasHasta(tarea.vencimiento)
                      : null;
                    const isVencida = diasV !== null && diasV < 0 && !tarea.completada;
                    const isUrgente = diasV !== null && diasV <= 2 && diasV >= 0 && !tarea.completada;

                    return (
                      <motion.div
                        key={tarea.id}
                        layout
                        className={`flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer group ${
                          tarea.completada
                            ? "bg-zinc-50 dark:bg-zinc-900/20 border-zinc-100 dark:border-zinc-900 opacity-60"
                            : isVencida
                            ? "bg-rose-50 dark:bg-rose-950/10 border-rose-200 dark:border-rose-900/40"
                            : isUrgente
                            ? "bg-amber-50 dark:bg-amber-950/10 border-amber-200 dark:border-amber-900/40"
                            : "bg-white dark:bg-[#0A0A0A] border-zinc-200 dark:border-zinc-800 hover:border-violet-300 dark:hover:border-violet-800"
                        }`}
                        onClick={() => toggleTarea(oportunidadId, tarea.id)}
                      >
                        {/* Checkbox visual */}
                        <div className={`shrink-0 mt-0.5 transition-colors ${tarea.completada ? "text-emerald-500" : "text-zinc-300 dark:text-zinc-600 group-hover:text-violet-500"}`}>
                          {tarea.completada ? (
                            <CheckSquare size={18} />
                          ) : (
                            <Square size={18} />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-bold leading-snug ${tarea.completada ? "line-through text-zinc-400" : "text-zinc-900 dark:text-zinc-100"}`}>
                            {tarea.titulo}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${AREAS_COLOR[tarea.area]}`}>
                              {tarea.area}
                            </span>
                            {tarea.vencimiento && (
                              <span className={`text-[10px] font-bold flex items-center gap-1 ${isVencida ? "text-rose-500" : isUrgente ? "text-amber-500" : "text-zinc-400"}`}>
                                <Clock size={10} />
                                {isVencida
                                  ? `Venció hace ${Math.abs(diasV!)}d`
                                  : diasV === 0
                                  ? "Hoy"
                                  : `${diasV}d`}
                              </span>
                            )}
                            {tarea.responsable && (
                              <span className="text-[10px] text-zinc-400 flex items-center gap-1">
                                <User size={10} /> {tarea.responsable}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Dot de prioridad */}
                        <div
                          className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${PRIORIDAD_COLOR[tarea.prioridad]}`}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

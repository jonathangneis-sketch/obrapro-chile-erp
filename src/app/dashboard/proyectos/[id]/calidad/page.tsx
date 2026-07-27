"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { QualityRepository } from "@/lib/repositories/QualityRepository";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardCheck,
  Plus,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  BarChart,
  User,
} from "lucide-react";
import { toast } from "sonner";

type ChecklistItem = {
  id: string;
  texto: string;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
};

type EtapaConstructiva =
  | "Fundaciones"
  | "Estructura"
  | "Terminaciones"
  | "Otra";

interface QualityChecklist {
  id: string;
  nombre: string;
  etapa: EtapaConstructiva;
  responsable: string;
  proyectoId: string;
  organizationId: string;
  items: ChecklistItem[];
  creadoEn: string;
  creadoPor: string;
}

export default function CalidadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = use(params);
  const { user, sesion, isAnonymous } = useAuth();

  const [checklists, setChecklists] = useState<QualityChecklist[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [filtroEtapa, setFiltroEtapa] = useState<EtapaConstructiva | "TODAS">(
    "TODAS",
  );
  const [filtroEstadoItem, setFiltroEstadoItem] = useState<
    "TODOS" | "PENDIENTE" | "APROBADO" | "RECHAZADO"
  >("TODOS");

  // Modal Nuevo
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nombre: "",
    etapa: "Fundaciones" as EtapaConstructiva,
    responsable: "",
  });

  const fetchData = useCallback(async () => {
    if (!sesion?.organizationId || !projectId || isAnonymous) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const docsData = await QualityRepository.getChecklists(
        sesion.organizationId,
        projectId,
      );
      const docs = docsData as QualityChecklist[];

      setChecklists(docs);
    } catch (err) {
      console.error("Error cargando checklists de calidad:", err);
      toast.error("Error al cargar la gestión de calidad");
    } finally {
      setLoading(false);
    }
  }, [sesion?.organizationId, projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !projectId) return;

    setSaving(true);
    try {
      // Items por defecto según etapa (ejemplo simple)
      const defaultItems: ChecklistItem[] = [
        {
          id: crypto.randomUUID(),
          texto: "Revisión de planos",
          estado: "PENDIENTE",
        },
        {
          id: crypto.randomUUID(),
          texto: "Inspección visual de materiales",
          estado: "PENDIENTE",
        },
        {
          id: crypto.randomUUID(),
          texto: "Firma de aprobación de ITO",
          estado: "PENDIENTE",
        },
      ];

      const docData = {
        ...form,
        proyectoId: projectId,
        organizationId: sesion.organizationId,
        items: defaultItems,
        creadoPor: user?.uid || "unknown",
        creadoEn: new Date().toISOString(),
      };

      const docRef = await QualityRepository.addChecklist(docData);

      setChecklists([
        { id: docRef.id, ...docData } as QualityChecklist,
        ...checklists,
      ]);
      setShowModal(false);
      setForm({ nombre: "", etapa: "Fundaciones", responsable: "" });
      toast.success("Checklist creado exitosamente");
    } catch (err) {
      console.error(err);
      toast.error("Error al crear el checklist");
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstadoItem = async (
    checklistId: string,
    itemId: string,
    nuevoEstado: ChecklistItem["estado"],
  ) => {
    try {
      const checklist = checklists.find((c) => c.id === checklistId);
      if (!checklist) return;

      const newItems = checklist.items.map((item) =>
        item.id === itemId ? { ...item, estado: nuevoEstado } : item,
      );

      await QualityRepository.updateChecklist(checklistId, { items: newItems });

      setChecklists(
        checklists.map((c) =>
          c.id === checklistId ? { ...c, items: newItems } : c,
        ),
      );
    } catch (error) {
      console.error("Error actualizando item:", error);
      toast.error("No se pudo actualizar el estado");
    }
  };

  // KPIs
  const todosLosItems = checklists.flatMap((c) => c.items);
  const totalItems = todosLosItems.length;
  const itemsAprobados = todosLosItems.filter(
    (i) => i.estado === "APROBADO",
  ).length;
  const itemsRechazados = todosLosItems.filter(
    (i) => i.estado === "RECHAZADO",
  ).length;
  const porcentajeAprobacion =
    totalItems > 0 ? Math.round((itemsAprobados / totalItems) * 100) : 0;

  // Filtrado de checklists
  const checklistsFiltrados = checklists.filter((c) => {
    if (filtroEtapa !== "TODAS" && c.etapa !== filtroEtapa) return false;

    // Si filtramos por estado de item, el checklist debe tener al menos un item con ese estado
    if (filtroEstadoItem !== "TODOS") {
      const tieneItemConEstado = c.items.some(
        (item) => item.estado === filtroEstadoItem,
      );
      if (!tieneItemConEstado) return false;
    }

    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <div className="text-[var(--text-muted)] text-sm font-medium animate-pulse">
          Cargando gestión de calidad...
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 bg-transparent min-h-screen">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div>
          <h1 className="font-['Sora'] text-2xl md:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            Gestión de Calidad
          </h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1.5 flex items-center gap-2">
            <ClipboardCheck size={14} /> Control de procesos constructivos y
            protocolos
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--text-primary)] px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm"
        >
          <Plus size={16} /> Nuevo Checklist
        </button>
      </motion.div>

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-[var(--primary-muted)] flex items-center justify-center text-[var(--primary)]">
              <BarChart size={20} />
            </div>
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Índice de Aprobación
            </span>
          </div>
          <div className="text-3xl font-['JetBrains_Mono'] font-bold text-[var(--text-primary)] mt-1">
            {porcentajeAprobacion}%
          </div>
          <div className="w-full bg-[var(--bg-elevated)] h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="h-full bg-[var(--primary)] rounded-full"
              style={{ width: `${porcentajeAprobacion}%` }}
            />
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-[var(--status-success)]/10 flex items-center justify-center text-[var(--status-success)]">
              <CheckCircle2 size={20} />
            </div>
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Items Aprobados
            </span>
          </div>
          <div className="text-3xl font-['JetBrains_Mono'] font-bold text-[var(--text-primary)] mt-1">
            {itemsAprobados}{" "}
            <span className="text-sm text-[var(--text-muted)] font-sans">
              / {totalItems}
            </span>
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-[var(--status-error)]/10 flex items-center justify-center text-[var(--status-error)]">
              <XCircle size={20} />
            </div>
            <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
              Rechazados / NC
            </span>
          </div>
          <div className="text-3xl font-['JetBrains_Mono'] font-bold text-[var(--status-error)] mt-1">
            {itemsRechazados}
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 mb-6 flex flex-col sm:flex-row gap-4 items-center">
        <div className="flex items-center gap-2 text-[var(--text-muted)] text-sm font-semibold">
          <Filter size={16} /> Filtros:
        </div>
        <select
          value={filtroEtapa}
          onChange={(e) => setFiltroEtapa(e.target.value as any)}
          className="bg-transparent border border-[var(--border-default)] text-[var(--text-primary)] text-sm rounded-lg px-3 py-2 outline-none focus:border-[var(--primary)] min-w-[160px]"
        >
          <option value="TODAS">Todas las Etapas</option>
          <option value="Fundaciones">Fundaciones</option>
          <option value="Estructura">Estructura</option>
          <option value="Terminaciones">Terminaciones</option>
          <option value="Otra">Otra</option>
        </select>

        <select
          value={filtroEstadoItem}
          onChange={(e) => setFiltroEstadoItem(e.target.value as any)}
          className="bg-transparent border border-[var(--border-default)] text-[var(--text-primary)] text-sm rounded-lg px-3 py-2 outline-none focus:border-[var(--primary)] min-w-[160px]"
        >
          <option value="TODOS">Cualquier Estado</option>
          <option value="PENDIENTE">Contiene Pendientes</option>
          <option value="RECHAZADO">Contiene Rechazados</option>
          <option value="APROBADO">Solo Aprobados</option>
        </select>
      </div>

      {/* Lista de Checklists */}
      {checklistsFiltrados.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="p-16 text-center bg-[var(--bg-surface)] border border-dashed border-[var(--border-strong)] rounded-2xl"
        >
          <ClipboardCheck
            size={48}
            className="mx-auto mb-4 text-[var(--text-muted)] opacity-50"
          />
          <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
            No hay Checklists
          </h3>
          <p className="text-sm text-[var(--text-muted)]">
            No se encontraron protocolos de calidad con los filtros actuales.
          </p>
        </motion.div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
          {checklistsFiltrados.map((checklist, index) => (
            <motion.div
              key={checklist.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.05 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden flex flex-col shadow-sm"
            >
              <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-base font-bold text-[var(--text-primary)] leading-tight">
                    {checklist.nombre}
                  </h3>
                  <span className="bg-transparent border border-[var(--border-default)] text-[var(--text-secondary)] text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider">
                    {checklist.etapa}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs font-medium text-[var(--text-muted)]">
                  <span className="flex items-center gap-1.5">
                    <User size={14} /> {checklist.responsable}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock size={14} />{" "}
                    {new Date(checklist.creadoEn).toLocaleDateString("es-CL")}
                  </span>
                </div>
              </div>

              <div className="p-0 flex-1 bg-transparent/50">
                {checklist.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-3 p-4 border-b border-[var(--border-subtle)] last:border-b-0 transition-colors ${item.estado === "RECHAZADO" ? "bg-[var(--status-error)]/5" : ""}`}
                  >
                    <span
                      className={`text-sm flex-1 ${item.estado === "APROBADO" ? "text-[var(--text-muted)] line-through" : "text-[var(--text-primary)] font-medium"}`}
                    >
                      {item.texto}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 bg-[var(--bg-surface)] p-1 rounded-lg border border-[var(--border-subtle)] shadow-sm">
                      <button
                        onClick={() =>
                          cambiarEstadoItem(checklist.id, item.id, "APROBADO")
                        }
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${item.estado === "APROBADO" ? "bg-[var(--status-success)] text-[var(--text-primary)]" : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"}`}
                        title="Aprobar"
                      >
                        <CheckCircle2 size={16} />
                      </button>
                      <button
                        onClick={() =>
                          cambiarEstadoItem(checklist.id, item.id, "RECHAZADO")
                        }
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${item.estado === "RECHAZADO" ? "bg-[var(--status-error)] text-[var(--text-primary)]" : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"}`}
                        title="Rechazar"
                      >
                        <XCircle size={16} />
                      </button>
                      <button
                        onClick={() =>
                          cambiarEstadoItem(checklist.id, item.id, "PENDIENTE")
                        }
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${item.estado === "PENDIENTE" ? "bg-[var(--bg-elevated)] text-[var(--text-primary)] font-bold" : "text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"}`}
                        title="Pendiente"
                      >
                        <Clock size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal Nuevo Checklist */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="absolute inset-0 bg-[var(--bg-base)]/40 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-[var(--bg-surface)] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-subtle)] flex flex-col"
            >
              <form onSubmit={handleSave} className="flex flex-col">
                <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                  <h2 className="text-lg font-bold text-[var(--text-primary)]">
                    Nuevo Protocolo / Checklist
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-transparent text-[var(--text-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Nombre del Protocolo
                    </label>
                    <input
                      type="text"
                      required
                      value={form.nombre}
                      onChange={(e) =>
                        setForm({ ...form, nombre: e.target.value })
                      }
                      placeholder="Ej. Recepción Enfierradura Losa"
                      className="w-full px-3.5 py-2.5 bg-transparent border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Etapa Constructiva
                    </label>
                    <select
                      required
                      value={form.etapa}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          etapa: e.target.value as EtapaConstructiva,
                        })
                      }
                      className="w-full px-3.5 py-2.5 bg-transparent border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                    >
                      <option value="Fundaciones">Fundaciones</option>
                      <option value="Estructura">Estructura</option>
                      <option value="Terminaciones">Terminaciones</option>
                      <option value="Otra">Otra</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Responsable / Supervisor
                    </label>
                    <input
                      type="text"
                      required
                      value={form.responsable}
                      onChange={(e) =>
                        setForm({ ...form, responsable: e.target.value })
                      }
                      placeholder="Nombre del profesional"
                      className="w-full px-3.5 py-2.5 bg-transparent border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                    />
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-5 py-2.5 bg-transparent border border-[var(--border-default)] rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 bg-[var(--primary)] text-[var(--text-primary)] rounded-xl text-sm font-bold shadow-sm hover:bg-[var(--primary-hover)] disabled:opacity-70 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? "Guardando..." : "Crear Protocolo"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

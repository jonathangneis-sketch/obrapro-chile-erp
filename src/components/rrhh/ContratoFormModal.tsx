"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, FileSignature, Save, Briefcase, FileText, AlertCircle, Calendar, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";

/** Contrato de trabajo — colección plana "contratos_trabajo" (ver RRHHDocumentosRepository). */

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved?: () => void;
}

const TIPO_CONTRATO_OPTS: { value: Trabajador["tipoContrato"]; label: string }[] = [
  { value: "plazo_fijo", label: "Directo (Plazo Fijo)" },
  { value: "indefinido", label: "Directo (Indefinido)" },
  { value: "por_faena", label: "Directo (Por Obra/Faena)" },
  { value: "subcontrato", label: "Subcontrato" },
];

export default function ContratoFormModal({ isOpen, organizationId, onClose, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [loadingOpts, setLoadingOpts] = useState(false);

  const [trabajadorId, setTrabajadorId] = useState("");
  const [tipoContrato, setTipoContrato] = useState<Trabajador["tipoContrato"]>("indefinido");
  const [proyectoId, setProyectoId] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaTermino, setFechaTermino] = useState("");
  const [sueldoBase, setSueldoBase] = useState("");
  const [bonoColacion, setBonoColacion] = useState("");
  const [bonoMovilizacion, setBonoMovilizacion] = useState("");
  const [viaticos, setViaticos] = useState("");
  const [codigoPrevired, setCodigoPrevired] = useState("");
  const [estadoContrato, setEstadoContrato] = useState<ContratoTrabajo["estadoContrato"]>("borrador");
  const [clausulas, setClausulas] = useState("");

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    setLoadingOpts(true);
    Promise.all([
      RRHHDocumentosRepository.listTrabajadoresActivos(organizationId),
      new ProjectRepository().listByOrganization(organizationId),
    ])
      .then(([trabs, projs]) => {
        setTrabajadores(trabs);
        setProyectos(projs.map((p) => ({ id: p.id, nombre: p.nombre })));
      })
      .catch((err) => {
        console.error("Error cargando datos del formulario:", err);
        toast.error("No se pudieron cargar trabajadores y proyectos.");
      })
      .finally(() => setLoadingOpts(false));
  }, [isOpen, organizationId]);

  const trabajador = useMemo(
    () => trabajadores.find((t) => t.id === trabajadorId) ?? null,
    [trabajadores, trabajadorId],
  );
  const proyecto = useMemo(
    () => proyectos.find((p) => p.id === proyectoId) ?? null,
    [proyectos, proyectoId],
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !trabajador || !fechaInicio) {
      toast.error("Selecciona el trabajador y la fecha de inicio.");
      return;
    }
    const sueldo = Number(sueldoBase);
    if (!sueldo || sueldo <= 0) {
      toast.error("Ingresa un sueldo base válido.");
      return;
    }
    setSaving(true);
    try {
      const data: Omit<ContratoTrabajo, "id" | "organizationId"> = {
        trabajadorId: trabajador.id,
        trabajadorNombre: `${trabajador.nombres} ${trabajador.apellidos}`,
        trabajadorRut: trabajador.rut,
        cargo: trabajador.cargoId,
        tipoContrato,
        proyectoId: proyecto?.id,
        proyectoNombre: proyecto?.nombre,
        sueldoBase: sueldo,
        bonoColacion: bonoColacion ? Number(bonoColacion) : undefined,
        bonoMovilizacion: bonoMovilizacion ? Number(bonoMovilizacion) : undefined,
        viaticos: viaticos ? Number(viaticos) : undefined,
        codigoPrevired: codigoPrevired.trim(),
        estadoContrato,
        clausulas: clausulas || undefined,
        fechaInicio: Timestamp.fromDate(new Date(`${fechaInicio}T00:00:00`)),
        fechaTermino: fechaTermino ? Timestamp.fromDate(new Date(`${fechaTermino}T00:00:00`)) : undefined,
        firmado: false,
      };
      await RRHHDocumentosRepository.crearContrato(organizationId, data);
      toast.success(`Contrato de ${data.trabajadorNombre} generado. Queda "Por Firmar".`);
      setTrabajadorId("");
      setProyectoId("");
      setFechaInicio("");
      setFechaTermino("");
      setSueldoBase("");
      setBonoColacion("");
      setBonoMovilizacion("");
      setViaticos("");
      setCodigoPrevired("");
      setEstadoContrato("borrador");
      setClausulas("");
      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error("Error guardando contrato:", error);
      toast.error("No se pudo generar el contrato. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          {/* Backdrop con Blur Alta Gama */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />

          {/* Modal Central */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-4xl max-h-[90vh] bg-[var(--bg-surface)] rounded-[2rem] shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* Header del Modal */}
            <div className="flex items-center justify-between px-8 py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shadow-inner border border-[var(--primary)]/20">
                  <FileSignature size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)]">Generar Contrato</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Asignar trabajador a obra y definir cláusulas</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Formulario Interno */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-8 space-y-10">

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">

                  {/* COLUMNA IZQUIERDA: TRABAJADOR Y OBRA */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                      <FileText size={16} className="text-[var(--primary)]" />
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                        Asignación Base
                      </h3>
                    </div>

                    <div className="space-y-5">
                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Seleccionar Trabajador</label>
                        <select
                          required
                          value={trabajadorId}
                          onChange={(e) => setTrabajadorId(e.target.value)}
                          disabled={loadingOpts}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-50"
                        >
                          <option value="">
                            {loadingOpts ? "Cargando trabajadores activos…" : "Buscar por RUT o Nombre..."}
                          </option>
                          {trabajadores.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.rut} — {t.nombres} {t.apellidos} ({t.cargoId})
                            </option>
                          ))}
                        </select>
                        {!loadingOpts && trabajadores.length === 0 && (
                          <p className="text-[11px] text-amber-500 mt-1">No hay trabajadores activos registrados todavía.</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Tipo de Contrato</label>
                        <select
                          value={tipoContrato}
                          onChange={(e) => setTipoContrato(e.target.value as Trabajador["tipoContrato"])}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        >
                          {TIPO_CONTRATO_OPTS.map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Centro de Costo / Obra</label>
                        <select
                          value={proyectoId}
                          onChange={(e) => setProyectoId(e.target.value)}
                          disabled={loadingOpts}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-50"
                        >
                          <option value="">Sin proyecto asignado</option>
                          {proyectos.map((p) => (
                            <option key={p.id} value={p.id}>{p.nombre}</option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha de Inicio</label>
                          <div className="relative">
                            <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                            <input
                              type="date"
                              required
                              value={fechaInicio}
                              onChange={(e) => setFechaInicio(e.target.value)}
                              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha de Término</label>
                          <div className="relative">
                            <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
                            <input
                              type="date"
                              value={fechaTermino}
                              onChange={(e) => setFechaTermino(e.target.value)}
                              disabled={tipoContrato === "indefinido"}
                              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-40"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* COLUMNA DERECHA: BONOS Y CLÁUSULAS */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                      <Briefcase size={16} className="text-[var(--primary)]" />
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                        Condiciones Económicas
                      </h3>
                    </div>

                    <div className="space-y-5">
                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Sueldo Base ($)</label>
                        <input
                          type="number"
                          placeholder="Monto base legal..."
                          required
                          min={1}
                          value={sueldoBase}
                          onChange={(e) => setSueldoBase(e.target.value)}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Bono Colación ($)</label>
                          <input
                            type="number"
                            placeholder="Ej. 40000"
                            value={bonoColacion}
                            onChange={(e) => setBonoColacion(e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Bono Movilización ($)</label>
                          <input
                            type="number"
                            placeholder="Ej. 40000"
                            value={bonoMovilizacion}
                            onChange={(e) => setBonoMovilizacion(e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Viáticos ($)</label>
                          <input
                            type="number"
                            placeholder="Ej. 20000"
                            value={viaticos}
                            onChange={(e) => setViaticos(e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">Código Previred</label>
                          <input
                            type="text"
                            placeholder="Ej. 01"
                            required
                            value={codigoPrevired}
                            onChange={(e) => setCodigoPrevired(e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Estado del Contrato</label>
                        <select
                          value={estadoContrato}
                          onChange={(e) => setEstadoContrato(e.target.value as ContratoTrabajo["estadoContrato"])}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        >
                          <option value="borrador">Borrador</option>
                          <option value="vigente">Vigente</option>
                          <option value="terminado">Terminado</option>
                          <option value="finiquitado">Finiquitado</option>
                        </select>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">Cláusulas Especiales</label>
                        <textarea
                          placeholder="Jornada excepcional, pacto horas extras, desgaste de herramientas..."
                          rows={3}
                          value={clausulas}
                          onChange={(e) => setClausulas(e.target.value)}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all resize-none"
                        ></textarea>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ALERTA INFORMATIVA */}
                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle size={16} />
                  </div>
                  <div>
                    <h4 className="text-[13px] font-bold text-[var(--text-primary)]">Firma Electrónica</h4>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                      El contrato se guarda con estado “Por Firmar”. La generación del PDF oficial y la firma electrónica avanzada son un paso siguiente — hoy este formulario registra los datos legales base del contrato.
                    </p>
                  </div>
                </div>

              </div>

              {/* FOOTER DEL MODAL */}
              <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-6 sticky bottom-0 flex items-center justify-end gap-3 mt-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || !trabajadorId}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-white bg-[var(--primary)] hover:bg-blue-600 rounded-xl shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 min-w-[160px]"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {saving ? "Guardando…" : "Generar Contrato"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

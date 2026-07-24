"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Palmtree, Save, Loader2, AlertCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import type { Trabajador } from "@/types/rrhh";

/** Solicitud de vacaciones — colección plana "vacaciones" (ver RRHHDocumentosRepository). */
export interface SolicitudVacaciones {
  id: string;
  organizationId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  fechaInicio: Timestamp;
  fechaFin: Timestamp;
  diasSolicitados: number;
  estado: "Pendiente" | "Aprobado" | "Rechazado";
}

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

/** Cuenta días hábiles (lunes a viernes) entre dos fechas, ambas inclusive. */
function contarDiasHabiles(inicio: Date, fin: Date): number {
  if (fin < inicio) return 0;
  let dias = 0;
  const cursor = new Date(inicio);
  while (cursor <= fin) {
    const diaSemana = cursor.getDay();
    if (diaSemana !== 0 && diaSemana !== 6) dias++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return dias;
}

export default function VacacionSolicitudModal({ isOpen, organizationId, onClose, onSaved }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [loadingTrabajadores, setLoadingTrabajadores] = useState(false);
  const [saving, setSaving] = useState(false);

  const [trabajadorId, setTrabajadorId] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    setLoadingTrabajadores(true);
    RRHHDocumentosRepository.listTrabajadoresActivos(organizationId)
      .then(setTrabajadores)
      .catch((err) => {
        console.error("Error cargando trabajadores:", err);
        toast.error("No se pudo cargar la lista de trabajadores activos.");
      })
      .finally(() => setLoadingTrabajadores(false));
  }, [isOpen, organizationId]);

  const trabajador = useMemo(
    () => trabajadores.find((t) => t.id === trabajadorId) ?? null,
    [trabajadores, trabajadorId],
  );

  const diasSolicitados = useMemo(() => {
    if (!fechaInicio || !fechaFin) return 0;
    return contarDiasHabiles(new Date(`${fechaInicio}T00:00:00`), new Date(`${fechaFin}T00:00:00`));
  }, [fechaInicio, fechaFin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !trabajador || !fechaInicio || !fechaFin) {
      toast.error("Selecciona el trabajador y el rango de fechas.");
      return;
    }
    if (diasSolicitados <= 0) {
      toast.error("El rango de fechas no contiene días hábiles.");
      return;
    }
    setSaving(true);
    try {
      const data: Omit<SolicitudVacaciones, "id" | "organizationId"> = {
        trabajadorId: trabajador.id,
        trabajadorNombre: `${trabajador.nombres} ${trabajador.apellidos}`,
        trabajadorRut: trabajador.rut,
        fechaInicio: Timestamp.fromDate(new Date(`${fechaInicio}T00:00:00`)),
        fechaFin: Timestamp.fromDate(new Date(`${fechaFin}T00:00:00`)),
        diasSolicitados,
        estado: "Pendiente",
      };
      await RRHHDocumentosRepository.crearSolicitudVacaciones(organizationId, data);
      toast.success(`Solicitud de ${data.trabajadorNombre} registrada — pendiente de aprobación.`);
      setTrabajadorId("");
      setFechaInicio("");
      setFechaFin("");
      onSaved();
      onClose();
    } catch (error) {
      console.error("Error guardando solicitud de vacaciones:", error);
      toast.error("No se pudo guardar la solicitud. Revisa los datos e inténtalo de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-lg max-h-[90vh] bg-[var(--bg-surface)] rounded-[2rem] shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-8 py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border border-[var(--primary)]/20">
                  <Palmtree size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)]">Registrar Solicitud</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Feriado legal — Art. 67 CT</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="p-2.5 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-8 space-y-5">
                <div className="space-y-2">
                  <label className="text-[12px] font-bold text-[var(--text-secondary)]">Trabajador</label>
                  <select
                    required
                    value={trabajadorId}
                    onChange={(e) => setTrabajadorId(e.target.value)}
                    disabled={loadingTrabajadores}
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-50"
                  >
                    <option value="">
                      {loadingTrabajadores ? "Cargando trabajadores activos…" : "Seleccionar trabajador…"}
                    </option>
                    {trabajadores.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.rut} — {t.nombres} {t.apellidos}
                      </option>
                    ))}
                  </select>
                  {!loadingTrabajadores && trabajadores.length === 0 && (
                    <p className="text-[11px] text-amber-500 mt-1">No hay trabajadores activos registrados todavía.</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha Inicio</label>
                    <input
                      type="date"
                      required
                      value={fechaInicio}
                      onChange={(e) => setFechaInicio(e.target.value)}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[12px] font-bold text-[var(--text-secondary)]">Fecha Término</label>
                    <input
                      type="date"
                      required
                      value={fechaFin}
                      onChange={(e) => setFechaFin(e.target.value)}
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                    />
                  </div>
                </div>

                <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-5 flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[var(--text-primary)]">Días hábiles solicitados</span>
                  <span className="text-[24px] font-black font-mono text-[var(--primary)]">{diasSolicitados}</span>
                </div>

                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-3">
                  <AlertCircle size={16} className="text-[var(--primary)] shrink-0 mt-0.5" />
                  <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                    La solicitud queda <strong>Pendiente</strong> hasta que se apruebe o rechace desde la tabla. El cálculo de días hábiles excluye sábados y domingos — no descuenta feriados irrenunciables.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-6 sticky bottom-0 flex items-center justify-end gap-3 mt-auto">
                <button type="button" onClick={onClose} className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || !trabajadorId}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-white bg-[var(--primary)] hover:bg-blue-600 rounded-xl shadow-[0_4px_12px_rgba(37,99,235,0.3)] transition-all disabled:opacity-50 min-w-[160px]"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {saving ? "Guardando…" : "Registrar Solicitud"}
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

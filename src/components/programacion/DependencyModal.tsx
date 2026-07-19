import React, { useState, useEffect } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import type { Dependencia, TareaCalculada } from "@/lib/types/gantt";

interface DependencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  tareaId: string;
  dependenciasActuales: Dependencia[];
  todas: TareaCalculada[];
  onSave: (deps: Dependencia[]) => void;
}

export function DependencyModal({
  isOpen,
  onClose,
  tareaId,
  dependenciasActuales,
  todas,
  onSave,
}: DependencyModalProps) {
  const [localDeps, setLocalDeps] = useState<Dependencia[]>([]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => setLocalDeps([...dependenciasActuales]), 0);
    }
  }, [isOpen, dependenciasActuales]);

  if (!isOpen) return null;

  const opciones = todas.filter((t) => t.id !== tareaId);

  const addDep = () => {
    setLocalDeps([
      ...localDeps,
      { tareaId: opciones[0]?.id || "", tipo: "FS", desfase: 0 },
    ]);
  };

  const updateDep = (index: number, updates: Partial<Dependencia>) => {
    const arr = [...localDeps];
    arr[index] = { ...arr[index], ...updates };
    setLocalDeps(arr);
  };

  const removeDep = (index: number) => {
    setLocalDeps(localDeps.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    onSave(localDeps.filter((d) => d.tareaId !== ""));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center bg-[var(--bg-surface)]/40 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-lg bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        style={{ animation: "slideUp 0.3s ease-out" }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
          <div>
            <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
              Predecesoras
            </h3>
            <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
              Define qué tareas deben completarse antes.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-[var(--bg-surface)] rounded-full border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {localDeps.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm font-semibold text-[var(--text-muted)]">
                Sin predecesoras asignadas
              </p>
            </div>
          ) : (
            localDeps.map((dep, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row gap-3 items-start sm:items-center p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]"
              >
                <select
                  value={dep.tareaId}
                  onChange={(e) => updateDep(idx, { tareaId: e.target.value })}
                  className="flex-1 w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm font-semibold text-[var(--text-primary)] outline-none focus:border-blue-500"
                >
                  <option value="" disabled>
                    Selecciona tarea...
                  </option>
                  {opciones.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nombre}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <select
                    value={dep.tipo}
                    onChange={(e) =>
                      updateDep(idx, { tipo: e.target.value as "FS" | "SS" })
                    }
                    className="w-24 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm font-bold text-[var(--text-primary)] outline-none focus:border-blue-500"
                  >
                    <option value="FS">Fin-Inicio</option>
                    <option value="SS">Inicio-Inicio</option>
                  </select>

                  <div className="relative w-24">
                    <input
                      type="number"
                      value={dep.desfase}
                      onChange={(e) =>
                        updateDep(idx, { desfase: Number(e.target.value) })
                      }
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-3 pr-8 py-2 text-sm font-mono text-[var(--text-primary)] outline-none focus:border-blue-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">
                      d
                    </span>
                  </div>

                  <button
                    onClick={() => removeDep(idx)}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-auto"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}

          <button
            onClick={addDep}
            className="w-full py-3 flex items-center justify-center gap-2 border-2 border-dashed border-[var(--border-subtle)] rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all"
          >
            <Plus size={16} /> Añadir Predecesora
          </button>
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20 transition-all"
          >
            Guardar Cambios
          </button>
        </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `,
        }}
      />
    </div>
  );
}

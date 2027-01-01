"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BModal } from "@/components/b2b/B2BModal";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import type { NuevaTareaPlanSemanal, TareaGanttOpcion } from "./tipos";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  tareasGantt: TareaGanttOpcion[];
  onCrear: (input: NuevaTareaPlanSemanal) => Promise<void>;
}

function formInicial(): NuevaTareaPlanSemanal {
  return {
    tareaGanttId: "",
    nombreTarea: "",
    descripcion: "",
    cuadrilla: "",
    fechaInicioPropuesta: fechaISOChile(),
    fechaFinPropuesta: "",
  };
}

export function ModalNuevaTareaPlanSemanal({
  abierto,
  onCerrar,
  tareasGantt,
  onCrear,
}: Props) {
  const [form, setForm] = useState<NuevaTareaPlanSemanal>(formInicial);
  const [guardando, setGuardando] = useState(false);

  const cerrar = () => {
    setForm(formInicial());
    onCerrar();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nombreTarea.trim()) {
      toast.error("La tarea necesita un nombre.");
      return;
    }
    if (!form.fechaInicioPropuesta || !form.fechaFinPropuesta) {
      toast.error("Indica fecha de inicio y término propuestas.");
      return;
    }
    if (form.fechaFinPropuesta < form.fechaInicioPropuesta) {
      toast.error("La fecha de término no puede ser anterior al inicio.");
      return;
    }

    setGuardando(true);
    try {
      await onCrear(form);
      toast.success("Tarea creada.");
      cerrar();
    } catch (error) {
      console.error("Error creando tarjeta Lean", error);
      toast.error("No se pudo crear la tarea.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={cerrar}
      titulo="Nueva tarea"
      descripcion="La tarjeta entra al plan semanal en «Por hacer»."
      icono={Plus}
      tamano="md"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={cerrar}>
            Cancelar
          </B2BButton>
          <B2BButton
            type="submit"
            form="form-nueva-tarea-plan-semanal"
            cargando={guardando}
          >
            Crear tarea
          </B2BButton>
        </>
      }
    >
      <form
        id="form-nueva-tarea-plan-semanal"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <B2BField
          id="nueva-tarea-gantt"
          label="Vincular a tarea del Gantt (opcional)"
          help={
            tareasGantt.length === 0
              ? "Esta obra no tiene tareas en Programación todavía."
              : "Sirve para cruzarla en el Lookahead. El avance de la Carta Gantt sale del parte diario, no de esta tarjeta."
          }
        >
          <B2BSelect
            value={form.tareaGanttId}
            onChange={(e) => {
              const id = e.target.value;
              const tarea = tareasGantt.find((t) => t.id === id);
              setForm((prev) => ({
                ...prev,
                tareaGanttId: id,
                nombreTarea: prev.nombreTarea || tarea?.nombre || "",
              }));
            }}
          >
            <option value="">Sin vincular</option>
            {tareasGantt.map((tarea) => (
              <option key={tarea.id} value={tarea.id}>
                {tarea.nombre}
              </option>
            ))}
          </B2BSelect>
        </B2BField>

        <B2BField id="nueva-tarea-nombre" label="Nombre de la tarea" required>
          <B2BInput
            value={form.nombreTarea}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, nombreTarea: e.target.value }))
            }
            required
          />
        </B2BField>

        <B2BField id="nueva-tarea-descripcion" label="Descripción">
          <textarea
            id="nueva-tarea-descripcion"
            rows={3}
            className="w-full resize-none border border-[var(--text-primary)] bg-transparent px-4 py-2 text-caption text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]"
            value={form.descripcion}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, descripcion: e.target.value }))
            }
          />
        </B2BField>

        <B2BField id="nueva-tarea-cuadrilla" label="Cuadrilla">
          <B2BInput
            value={form.cuadrilla}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, cuadrilla: e.target.value }))
            }
          />
        </B2BField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <B2BField
            id="nueva-tarea-inicio"
            label="Inicio propuesto"
            required
          >
            <B2BInput
              type="date"
              value={form.fechaInicioPropuesta}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  fechaInicioPropuesta: e.target.value,
                }))
              }
              required
            />
          </B2BField>

          <B2BField
            id="nueva-tarea-termino"
            label="Término propuesto"
            required
          >
            <B2BInput
              type="date"
              value={form.fechaFinPropuesta}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  fechaFinPropuesta: e.target.value,
                }))
              }
              required
            />
          </B2BField>
        </div>
      </form>
    </B2BModal>
  );
}

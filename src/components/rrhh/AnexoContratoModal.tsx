"use client";

/**
 * OBRAPRO CHILE — Modal para crear y descargar un Anexo de Contrato.
 *
 * Flujo:
 *  1. Usuario rellena el formulario (tipo de modificación + campos relevantes).
 *  2. POST /api/rrhh/contratos/anexos  → crea el documento en Firestore.
 *  3. POST /api/rrhh/contratos/anexos/{id} → genera el PDF y lo devuelve.
 *  4. El PDF se abre en una nueva pestaña.
 */
import { useState } from "react";
import { X, Loader2, FileSignature, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { useAuth } from "@/contexts/AuthContext";
import type { TipoAnexo } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";
import { TIPO_ANEXO_LABELS } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";

interface AnexoContratoModalProps {
  trabajadorId: string;
  trabajadorNombre: string;
  contratoId: string;
  cargoActual?: string;
  sueldoActual?: number;
  onClose: () => void;
}

const TIPOS: TipoAnexo[] = [
  "cargo",
  "remuneracion",
  "jornada",
  "lugar",
  "plazo",
  "faena",
  "otro",
];

export default function AnexoContratoModal({
  trabajadorId,
  trabajadorNombre,
  contratoId,
  cargoActual,
  sueldoActual,
  onClose,
}: AnexoContratoModalProps) {
  const { sesion } = useAuth();
  const [tipo, setTipo] = useState<TipoAnexo>("cargo");
  const [fechaModificacion, setFechaModificacion] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [guardando, setGuardando] = useState(false);

  // Campos por tipo
  const [cargoNuevo, setCargoNuevo] = useState(cargoActual ?? "");
  const [funcionesNuevas, setFuncionesNuevas] = useState("");
  const [sueldoNuevo, setSueldoNuevo] = useState(
    sueldoActual?.toString() ?? "",
  );
  const [bonoColacionNuevo, setBonoColacionNuevo] = useState("");
  const [bonoMovilizacionNuevo, setBonoMovilizacionNuevo] = useState("");
  const [jornadaNueva, setJornadaNueva] = useState("");
  const [horasSemanalesNuevo, setHorasSemanalesNuevo] = useState("");
  const [horarioNuevo, setHorarioNuevo] = useState("");
  const [lugarNuevo, setLugarNuevo] = useState("");
  const [fechaTerminoNuevo, setFechaTerminoNuevo] = useState("");
  const [clausulaLibre, setClausulaLibre] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setGuardando(true);

    const payload = {
      organizationId: sesion.organizationId,
      trabajadorId,
      contratoId,
      tipo,
      fechaModificacion,
      cargoAnterior: cargoActual,
      cargoNuevo: tipo === "cargo" ? cargoNuevo : undefined,
      funcionesNuevas:
        tipo === "cargo" && funcionesNuevas ? funcionesNuevas : undefined,
      sueldoBaseAnterior: tipo === "remuneracion" ? sueldoActual : undefined,
      sueldoBaseNuevo:
        tipo === "remuneracion" && sueldoNuevo
          ? Number(sueldoNuevo)
          : undefined,
      bonoColacionNuevo:
        tipo === "remuneracion" && bonoColacionNuevo
          ? Number(bonoColacionNuevo)
          : undefined,
      bonoMovilizacionNuevo:
        tipo === "remuneracion" && bonoMovilizacionNuevo
          ? Number(bonoMovilizacionNuevo)
          : undefined,
      jornadaNueva: tipo === "jornada" ? jornadaNueva : undefined,
      horasSemanalesNuevo:
        tipo === "jornada" && horasSemanalesNuevo
          ? Number(horasSemanalesNuevo)
          : undefined,
      horarioNuevo:
        tipo === "jornada" && horarioNuevo ? horarioNuevo : undefined,
      lugarNuevo: tipo === "lugar" || tipo === "faena" ? lugarNuevo : undefined,
      fechaTerminoNuevo:
        tipo === "plazo" && fechaTerminoNuevo ? fechaTerminoNuevo : undefined,
      clausulaLibre: tipo === "otro" ? clausulaLibre : undefined,
      firmado: false,
    };

    // Abre la pestaña antes del fetch para evitar bloqueadores de popup
    const ventana = window.open("", "_blank");

    try {
      // 1. Crear el documento en Firestore
      const resCrear = await authFetch("/api/rrhh/contratos/anexos", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!resCrear.ok)
        throw new Error(
          await mensajeDeError(resCrear, "No se pudo guardar el anexo"),
        );
      const { id } = (await resCrear.json()) as { id: string };

      // 2. Generar el PDF
      const resGenerarr = await authFetch(
        `/api/rrhh/contratos/anexos/${encodeURIComponent(id)}`,
        {
          method: "POST",
        },
      );
      if (!resGenerarr.ok)
        throw new Error(
          await mensajeDeError(resGenerarr, "No se pudo generar el PDF"),
        );

      const blob = await resGenerarr.blob();
      const url = window.URL.createObjectURL(blob);
      if (ventana) ventana.location.href = url;
      else window.open(url, "_blank");

      toast.success("Anexo generado correctamente.");
      onClose();
    } catch (error) {
      ventana?.close();
      toast.error(
        error instanceof Error ? error.message : "Error al generar el anexo",
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[var(--border-default)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[var(--primary)] rounded-lg flex items-center justify-center">
              <FileSignature size={16} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Anexo de contrato
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {trabajadorNombre}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-5"
        >
          {/* Tipo de anexo */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Tipo de modificación
            </label>
            <div className="relative">
              <select
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoAnexo)}
                className="w-full appearance-none bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] pr-8 focus:outline-none focus:border-[var(--primary)]"
              >
                {TIPOS.map((t) => (
                  <option key={t} value={t}>
                    {TIPO_ANEXO_LABELS[t]}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-3 text-[var(--text-secondary)] pointer-events-none"
              />
            </div>
          </div>

          {/* Fecha de modificación */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Rige desde
            </label>
            <input
              type="date"
              value={fechaModificacion}
              onChange={(e) => setFechaModificacion(e.target.value)}
              required
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* Campos dinámicos por tipo */}
          {tipo === "cargo" && (
            <>
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Nuevo cargo
                </label>
                <input
                  type="text"
                  value={cargoNuevo}
                  onChange={(e) => setCargoNuevo(e.target.value)}
                  required
                  placeholder="ej. Maestro 1°"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Nuevas funciones{" "}
                  <span className="font-normal normal-case">(opcional)</span>
                </label>
                <textarea
                  value={funcionesNuevas}
                  onChange={(e) => setFuncionesNuevas(e.target.value)}
                  rows={3}
                  placeholder="Descripción de las funciones modificadas..."
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] resize-none"
                />
              </div>
            </>
          )}

          {tipo === "remuneracion" && (
            <>
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Nuevo sueldo base ($)
                </label>
                <input
                  type="number"
                  value={sueldoNuevo}
                  onChange={(e) => setSueldoNuevo(e.target.value)}
                  required
                  min={0}
                  placeholder="ej. 650000"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                    Colación ($) <span className="font-normal">(opc.)</span>
                  </label>
                  <input
                    type="number"
                    value={bonoColacionNuevo}
                    onChange={(e) => setBonoColacionNuevo(e.target.value)}
                    min={0}
                    placeholder="0"
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                    Movilización ($) <span className="font-normal">(opc.)</span>
                  </label>
                  <input
                    type="number"
                    value={bonoMovilizacionNuevo}
                    onChange={(e) => setBonoMovilizacionNuevo(e.target.value)}
                    min={0}
                    placeholder="0"
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>
            </>
          )}

          {tipo === "jornada" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                    Horas semanales
                  </label>
                  <input
                    type="number"
                    value={horasSemanalesNuevo}
                    onChange={(e) => setHorasSemanalesNuevo(e.target.value)}
                    required
                    min={1}
                    max={45}
                    placeholder="42"
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                    Distribución
                  </label>
                  <input
                    type="text"
                    value={jornadaNueva}
                    onChange={(e) => setJornadaNueva(e.target.value)}
                    required
                    placeholder="ej. Lunes a sábado"
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                  Nuevo horario <span className="font-normal">(opc.)</span>
                </label>
                <input
                  type="text"
                  value={horarioNuevo}
                  onChange={(e) => setHorarioNuevo(e.target.value)}
                  placeholder="ej. 07:30 a 17:00"
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </>
          )}

          {(tipo === "lugar" || tipo === "faena") && (
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                {tipo === "faena"
                  ? "Nombre de la obra / faena"
                  : "Nuevo lugar de trabajo"}
              </label>
              <input
                type="text"
                value={lugarNuevo}
                onChange={(e) => setLugarNuevo(e.target.value)}
                required
                placeholder="ej. Edificio Costanera Sur, Las Condes"
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          )}

          {tipo === "plazo" && (
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Nueva fecha de término
              </label>
              <input
                type="date"
                value={fechaTerminoNuevo}
                onChange={(e) => setFechaTerminoNuevo(e.target.value)}
                required
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          )}

          {tipo === "otro" && (
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                Texto de la modificación
              </label>
              <textarea
                value={clausulaLibre}
                onChange={(e) => setClausulaLibre(e.target.value)}
                required
                rows={5}
                placeholder="Describe la modificación convenida entre las partes..."
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] resize-none"
              />
            </div>
          )}

          <p className="text-[11px] text-[var(--text-secondary)] bg-[var(--bg-base)] rounded-lg px-3 py-2">
            Art. 5° inc. 3° CT — toda modificación contractual debe constar por
            escrito y ser firmada por ambas partes dentro de 5 días hábiles.
          </p>
        </form>

        {/* Footer */}
        <div className="p-6 border-t border-[var(--border-default)] flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            form=""
            onClick={(e) => {
              e.preventDefault();
              const form = (e.currentTarget as HTMLButtonElement)
                .closest(".flex-col")
                ?.querySelector("form");
              form?.requestSubmit();
            }}
            disabled={guardando}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[var(--primary)] text-white text-sm font-bold rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50"
          >
            {guardando ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Generando PDF...
              </>
            ) : (
              <>
                <FileSignature size={14} /> Generar Anexo PDF
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

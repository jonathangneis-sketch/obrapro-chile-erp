"use client";

/**
 * OBRAPRO CHILE — Modal para emitir la Carta de Aviso del Art. 162 CT.
 *
 * Flujo:
 *  1. Usuario rellena la causal, hechos y datos complementarios.
 *  2. POST /api/rrhh/cartas-aviso → crea el documento en Firestore.
 *  3. POST /api/rrhh/cartas-aviso/{id} → genera el PDF y lo devuelve.
 *  4. PDF se abre en nueva pestaña.
 */
import { useState } from "react";
import { X, Loader2, AlertTriangle, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { useAuth } from "@/contexts/AuthContext";
import type { CausalFiniquito } from "@/lib/domain/hr/finiquitoCalculos";
import { CAUSAL_FINIQUITO_LABELS } from "@/lib/domain/hr/finiquitoCalculos";

interface CartaAviso162ModalProps {
  trabajadorId: string;
  trabajadorNombre: string;
  sueldoBase?: number;
  onClose: () => void;
}

/** Causales que permiten emitir la carta de aviso (excluye 159 N°1 y N°2). */
const CAUSALES_CARTA: CausalFiniquito[] = [
  "159_4",
  "159_5",
  "159_6",
  "160",
  "160_1",
  "160_2",
  "160_3",
  "160_4",
  "160_5",
  "160_6",
  "160_7",
  "161",
  "161_2",
  "163_bis",
];

const REQUIERE_AVISO = new Set<CausalFiniquito>(["161", "161_2", "163_bis"]);

export default function CartaAviso162Modal({
  trabajadorId,
  trabajadorNombre,
  sueldoBase,
  onClose,
}: CartaAviso162ModalProps) {
  const { sesion } = useAuth();
  const [causal, setCausal] = useState<CausalFiniquito>("161");
  const [hechos, setHechos] = useState("");
  const [fechaTermino, setFechaTermino] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [pagaIndemnizacion, setPagaIndemnizacion] = useState(true);
  const [montoSustitutiva, setMontoSustitutiva] = useState(
    sueldoBase?.toString() ?? "",
  );
  const [cotizacionesPagadas, setCotizacionesPagadas] = useState(true);
  const [folioInspeccion, setFolioInspeccion] = useState("");
  const [guardando, setGuardando] = useState(false);

  const requiereAviso = REQUIERE_AVISO.has(causal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    if (!hechos.trim()) {
      toast.error("Debes indicar los hechos en que se funda la causal.");
      return;
    }

    setGuardando(true);
    const ventana = window.open("", "_blank");

    try {
      const payload = {
        organizationId: sesion.organizationId,
        trabajadorId,
        causal,
        hechos: hechos.trim(),
        fechaTermino,
        pagaIndemnizacionSustitutiva: requiereAviso
          ? pagaIndemnizacion
          : undefined,
        montoSustitutiva:
          requiereAviso && pagaIndemnizacion && montoSustitutiva
            ? Number(montoSustitutiva)
            : undefined,
        cotizacionesPagadas,
        folioInspeccion: folioInspeccion.trim() || undefined,
        firmado: false,
      };

      // 1. Crear en Firestore
      const resCrear = await authFetch("/api/rrhh/cartas-aviso", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!resCrear.ok)
        throw new Error(
          await mensajeDeError(resCrear, "No se pudo guardar la carta"),
        );
      const { id } = (await resCrear.json()) as { id: string };

      // 2. Generar PDF
      const resGenerar = await authFetch(
        `/api/rrhh/cartas-aviso/${encodeURIComponent(id)}`,
        { method: "POST" },
      );
      if (!resGenerar.ok)
        throw new Error(
          await mensajeDeError(resGenerar, "No se pudo generar el PDF"),
        );

      const blob = await resGenerar.blob();
      const url = window.URL.createObjectURL(blob);
      if (ventana) ventana.location.href = url;
      else window.open(url, "_blank");

      toast.success("Carta de aviso generada correctamente.");
      onClose();
    } catch (error) {
      ventana?.close();
      toast.error(
        error instanceof Error ? error.message : "Error al generar la carta",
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
            <div className="w-8 h-8 bg-[var(--status-error)] rounded-lg flex items-center justify-center">
              <AlertTriangle size={16} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Carta de aviso — Art. 162 CT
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
          id="carta-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-5"
        >
          {/* Causal */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Causal de término
            </label>
            <div className="relative">
              <select
                value={causal}
                onChange={(e) => setCausal(e.target.value as CausalFiniquito)}
                className="w-full appearance-none bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] pr-8 focus:outline-none focus:border-[var(--primary)]"
              >
                {CAUSALES_CARTA.map((c) => (
                  <option key={c} value={c}>
                    {CAUSAL_FINIQUITO_LABELS[c]}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-3 text-[var(--text-secondary)] pointer-events-none"
              />
            </div>
          </div>

          {/* Hechos */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Hechos en que se funda la causal{" "}
              <span className="text-[var(--status-error)]">*</span>
            </label>
            <textarea
              value={hechos}
              onChange={(e) => setHechos(e.target.value)}
              required
              rows={5}
              placeholder="Describe los hechos concretos que fundamentan la causal invocada..."
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] resize-none"
            />
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              Art. 162 inc. 1°: la carta debe indicar los hechos en que se funda
              la causal. Sin esta descripción el despido puede ser declarado
              injustificado.
            </p>
          </div>

          {/* Fecha de término */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Fecha efectiva de término
            </label>
            <input
              type="date"
              value={fechaTermino}
              onChange={(e) => setFechaTermino(e.target.value)}
              required
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* Aviso previo / sustitutiva (solo Art. 161) */}
          {requiereAviso && (
            <div className="space-y-3">
              <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                Aviso previo (Art. 162 inc. 4°)
              </label>
              <div className="flex gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={pagaIndemnizacion}
                    onChange={() => setPagaIndemnizacion(true)}
                    className="accent-[var(--primary)]"
                  />
                  <span className="text-sm text-[var(--text-primary)]">
                    Pagar indemnización sustitutiva
                  </span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={!pagaIndemnizacion}
                    onChange={() => setPagaIndemnizacion(false)}
                    className="accent-[var(--primary)]"
                  />
                  <span className="text-sm text-[var(--text-primary)]">
                    Dar aviso de 30 días
                  </span>
                </label>
              </div>
              {pagaIndemnizacion && (
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
                    Monto sustitutiva ($)
                  </label>
                  <input
                    type="number"
                    value={montoSustitutiva}
                    onChange={(e) => setMontoSustitutiva(e.target.value)}
                    min={0}
                    placeholder={sueldoBase?.toString() ?? "ej. 650000"}
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Cotizaciones pagadas */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
              Cotizaciones previsionales (Art. 162 inc. 5°)
            </label>
            <div className="flex gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={cotizacionesPagadas}
                  onChange={() => setCotizacionesPagadas(true)}
                  className="accent-[var(--primary)]"
                />
                <span className="text-sm text-[var(--text-primary)]">
                  Pagadas al día
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  checked={!cotizacionesPagadas}
                  onChange={() => setCotizacionesPagadas(false)}
                  className="accent-[var(--primary)]"
                />
                <span className="text-sm text-[var(--text-secondary)]">
                  Con morosidad
                </span>
              </label>
            </div>
            {!cotizacionesPagadas && (
              <p className="text-[11px] text-[var(--status-error)] mt-1 font-bold">
                ⚠ Con cotizaciones morosas el contrato no se da por terminado
                hasta que el empleador acredite el pago (Art. 162 inc. 5°).
              </p>
            )}
          </div>

          {/* Folio IT */}
          <div>
            <label className="block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5">
              Folio Inspección del Trabajo{" "}
              <span className="font-normal">(opc.)</span>
            </label>
            <input
              type="text"
              value={folioInspeccion}
              onChange={(e) => setFolioInspeccion(e.target.value)}
              placeholder="ej. 1234-2026"
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <p className="text-[11px] text-[var(--text-secondary)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] rounded-lg px-3 py-2">
            La carta debe entregarse al trabajador y enviarse a la Inspección
            del Trabajo dentro de los 3 días hábiles siguientes al despido (Art.
            162 CT).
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
            type="submit"
            form="carta-form"
            disabled={guardando}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[var(--status-error)] text-white text-sm font-bold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {guardando ? (
              <>
                <Loader2 size={14} className="animate-spin" /> Generando PDF...
              </>
            ) : (
              <>
                <AlertTriangle size={14} /> Emitir carta Art. 162
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";
import { claveContenidoApu } from "@/lib/apu/claveContenidoApu";
import {
  ajusteManoObraSospechoso,
  aplicarLeyesSociales,
  leyesSocialesDeApu,
  manoDeObraSinLeyes,
  sinLeyesDuplicadas,
} from "@/lib/apu/leyesSocialesDeApu";
import {
  formatCLP as formatCLPCanonical,
  formatCLPConDecimales as formatCLPExacto,
} from "@/lib/formato";

import { useState, useEffect, useRef } from "react";
import {
  APU,
  APUDetail,
  ResourceCategory,
  ResourceSnapshot,
} from "@/types/apu";
import {
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Send,
  Loader2,
} from "lucide-react";
import ResourcePickerModal from "./ResourcePickerModal";
import ProjectPickerModal from "./ProjectPickerModal";
import CalculadoraLeyesSociales from "./CalculadoraLeyesSociales";
import { toast } from "sonner";
import { enviarAPUAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import type { APUDetallado } from "@/lib/engines/apuEngine";
import { B2BButton } from "@/components/b2b/B2BButton";

interface APUCanvasProps {
  initialApu: APU;
}

export default function APUCanvas({ initialApu }: APUCanvasProps) {
  const [apu, setApu] = useState<APU>(() => {
    const { pct, supuesto } = leyesSocialesDeApu(initialApu.leyesSocialesPct);
    const corregido = sinLeyesDuplicadas(initialApu);
    return supuesto || corregido !== initialApu
      ? aplicarLeyesSociales(corregido, pct)
      : initialApu;
  });
  /** Las leyes sociales venían dos veces: se muestra corregido hasta que se guarde. */
  const [duplicadasSinGuardar, setDuplicadasSinGuardar] = useState(
    () => sinLeyesDuplicadas(initialApu) !== initialApu,
  );
  // Se apaga cuando la persona escribe el porcentaje.
  const [leyesSupuestas, setLeyesSupuestas] = useState(
    () => leyesSocialesDeApu(initialApu.leyesSocialesPct).supuesto,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProjectPickerOpen, setIsProjectPickerOpen] = useState(false);
  const [isSendingToBudget, setIsSendingToBudget] = useState(false);
  const [savingState, setSavingState] = useState<
    "IDLE" | "SAVING" | "SAVED" | "ERROR"
  >("IDLE");
  const [lastSavedTime, setLastSavedTime] = useState<string>("");

  // Huella del último contenido guardado (o cargado): el autoguardado solo corre si la
  // persona cambió algo. Sin esto, la respuesta del servidor (costo, fecha) modificaba
  // el estado y disparaba otro guardado cada ~1,5 s para siempre.
  const ultimaClaveGuardada = useRef(claveContenidoApu(apu));

  // Auto-Save Effect
  useEffect(() => {
    if (claveContenidoApu(apu) === ultimaClaveGuardada.current) return;

    const timer = setTimeout(() => {
      saveApu(apu);
    }, 1500); // Debounce 1.5s

    return () => clearTimeout(timer);
  }, [apu]);

  async function saveApu(currentApu: APU) {
    setSavingState("SAVING");
    try {
      // Get the auth token since this component doesn't useAuth we get it directly
      const { getAuth } = await import("firebase/auth");
      const auth = getAuth();
      const idToken = await auth.currentUser?.getIdToken();

      const response = await fetch(`/api/apus/${currentApu.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(currentApu),
      });

      if (!response.ok) {
        throw new Error("Failed to save APU");
      }

      const updatedApu = await response.json();
      // Lo que se envió ya está guardado: una edición posterior (otra huella) sí vuelve a guardar.
      ultimaClaveGuardada.current = claveContenidoApu(currentApu);
      setDuplicadasSinGuardar(false);

      setApu((prev) => ({
        ...prev,
        costoDirecto: updatedApu.costoDirecto,
        actualizadoEn: updatedApu.actualizadoEn,
      }));
      setSavingState("SAVED");
      setLastSavedTime(new Date().toLocaleTimeString());
      setTimeout(() => setSavingState("IDLE"), 3000);
    } catch (error) {
      console.error("Error saving APU:", error);
      setSavingState("ERROR");
    }
  }

  const handleSendToBudget = async (proyectoId: string, nombre: string) => {
    setIsProjectPickerOpen(false);
    setIsSendingToBudget(true);
    try {
      const detallado: APUDetallado = {
        id: apu.id,
        codigo: apu.codigo,
        descripcion: apu.descripcion,
        unidad: apu.unidad,
        cantidad: 1,
        materiales: apu.detalles
          .filter((d) => d.recurso.categoria === "MATERIAL")
          .map((d) => ({
            id: d.id,
            descripcion: d.recurso.descripcion,
            unidad: d.recurso.unidad,
            precioComercial: d.recurso.precioSnapshot,
            consumo: d.rendimiento * d.factorAjuste,
          })),
        manoObra: apu.detalles
          .filter((d) => d.recurso.categoria === "MANO_OBRA")
          .map((d) => ({
            id: d.id,
            cargo: d.recurso.descripcion,
            sueldoDiarioCLP: d.recurso.precioSnapshot,
            rendimientoHD: d.rendimiento * d.factorAjuste,
          })),
        herramientas: apu.detalles
          .filter(
            (d) =>
              d.recurso.categoria === "EQUIPO" ||
              d.recurso.categoria === "SUBCONTRATO",
          )
          .map((d) => ({
            id: d.id,
            descripcion: d.recurso.descripcion,
            precioHerramienta: d.recurso.precioSnapshot,
            factorDesgaste: d.rendimiento * d.factorAjuste,
          })),
      };

      const res = await enviarAPUAPresupuesto(
        proyectoId,
        detallado,
        apu.leyesSocialesPct,
      );
      toast.success(
        `APU enviado al presupuesto de "${nombre}" (${res.codigoAsignado})`,
      );
    } catch (err) {
      console.error(err);
      toast.error("Error al enviar el APU al presupuesto.");
    } finally {
      setIsSendingToBudget(false);
    }
  };

  const handleUpdateHeader = <K extends keyof APU>(field: K, value: APU[K]) => {
    // Cambiar las leyes sociales debe recalcular los subtotales de mano de obra
    // y el costo directo: nunca se guarda el porcentaje nuevo con los costos viejos.
    if (field === "leyesSocialesPct") {
      setApu((prev) => aplicarLeyesSociales(prev, value as number));
      return;
    }
    setApu((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddResource = (snapshot: ResourceSnapshot) => {
    const newDetail: APUDetail = {
      id: crypto.randomUUID(),
      recurso: snapshot,
      rendimiento: 1,
      factorAjuste: 1.0, // Starts at 1.00 (0% merma)
      subtotal: 0, // Will be calculated by server
    };

    // Optimistic calculation
    const factorLeyes =
      snapshot.categoria === "MANO_OBRA" ? 1 + apu.leyesSocialesPct : 1;
    newDetail.subtotal = Number(
      (
        newDetail.rendimiento *
        newDetail.factorAjuste *
        snapshot.precioSnapshot *
        factorLeyes
      ).toFixed(2),
    );

    setApu((prev) => ({
      ...prev,
      detalles: [...prev.detalles, newDetail],
      costoDirecto: Number((prev.costoDirecto + newDetail.subtotal).toFixed(2)),
    }));
    setIsModalOpen(false);
  };

  const handleUpdateDetail = (
    detailId: string,
    field: keyof APUDetail,
    value: number,
  ) => {
    setApu((prev) => {
      const newDetails = prev.detalles.map((d) => {
        if (d.id === detailId) {
          const updated = { ...d, [field]: value };
          // Optimistic subtotal calculation
          const factorLeyes =
            updated.recurso.categoria === "MANO_OBRA"
              ? 1 + prev.leyesSocialesPct
              : 1;
          updated.subtotal = Number(
            (
              updated.rendimiento *
              updated.factorAjuste *
              updated.recurso.precioSnapshot *
              factorLeyes
            ).toFixed(2),
          );
          return updated;
        }
        return d;
      });

      const newTotal = Number(
        newDetails.reduce((sum, d) => sum + d.subtotal, 0).toFixed(2),
      );

      return {
        ...prev,
        detalles: newDetails,
        costoDirecto: newTotal,
      };
    });
  };

  const handleDeleteDetail = (detailId: string) => {
    setApu((prev) => {
      const newDetails = prev.detalles.filter((d) => d.id !== detailId);
      const newTotal = Number(
        newDetails.reduce((sum, d) => sum + d.subtotal, 0).toFixed(2),
      );
      return { ...prev, detalles: newDetails, costoDirecto: newTotal };
    });
  };


  const renderCategory = (title: string, category: ResourceCategory) => {
    const items = apu.detalles.filter((d) => d.recurso.categoria === category);
    const categorySubtotal = items.reduce((sum, d) => sum + d.subtotal, 0);

    return (
      <div className="mb-6">
        <div
          className="flex flex-wrap justify-between items-center gap-2 px-4 @xl:px-6 py-4 rounded-t-2xl relative overflow-hidden"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-subtle)",
            borderBottom: "none",
          }}
        >
          <h3 className="font-extrabold text-caption uppercase tracking-[0.15em] text-[var(--text-primary)] relative z-10 flex items-center gap-2">
            {title}
          </h3>
          <span className="font-mono font-bold text-cuerpo text-[var(--text-primary)] relative z-10 bg-[var(--bg-base)] px-4 py-1 rounded-lg border border-[var(--border-subtle)] shadow-sm">
            {formatCLPCanonical(categorySubtotal)}
          </span>
        </div>
        <div
          className="rounded-b-2xl overflow-hidden shadow-sm"
          style={{ border: "1px solid var(--border-subtle)" }}
        >
          {items.length === 0 ? (
            <div
              className="p-4 text-center text-cuerpo"
              style={{
                color: "var(--text-muted)",
                background: "var(--bg-surface)",
              }}
            >
              No hay recursos en esta categoría.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-[var(--bg-base)] text-caption uppercase font-bold tracking-[0.2em] text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-6 py-4 w-1/3">Recurso (Snapshot)</th>
                    <th className="px-6 py-4 text-center">Unidad</th>
                    <th className="px-6 py-4 text-right">Rendimiento</th>
                    <th className="px-6 py-4 text-right">Ajuste (%)</th>
                    <th className="px-6 py-4 text-right">P. Unitario</th>
                    <th className="px-6 py-4 text-right">Subtotal</th>
                    <th className="px-6 py-4 text-center w-16"></th>
                  </tr>
                </thead>
                <tbody className="bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)]">
                  {items.map((detail) => (
                    <tr
                      key={detail.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background =
                          "var(--bg-elevated)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <td className="px-6 py-4">
                        <p className="font-bold text-caption text-[var(--text-primary)] mb-2">
                          {detail.recurso.descripcion}
                        </p>
                        <p className="text-caption font-mono text-[var(--text-muted)] bg-[var(--bg-base)] inline-block px-2 py-0.5 rounded">
                          {detail.recurso.codigo}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="text-caption font-medium text-[var(--text-secondary)] bg-[var(--bg-base)] px-2 py-1 rounded border border-[var(--border-default)]">
                          {detail.recurso.unidad}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <input
                          type="number"
                          min="0"
                          step="0.0001"
                          value={detail.rendimiento}
                          onChange={(e) =>
                            handleUpdateDetail(
                              detail.id,
                              "rendimiento",
                              Number(e.target.value),
                            )
                          }
                          className="w-24 text-right px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 transition-shadow bg-[var(--bg-elevated)] border border-[var(--border-default)] text-caption font-bold text-[var(--text-primary)] shadow-inner"
                        />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={Math.round((detail.factorAjuste - 1) * 100)}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            handleUpdateDetail(
                              detail.id,
                              "factorAjuste",
                              1 + val / 100,
                            );
                          }}
                          className="w-20 text-right px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 transition-shadow bg-[var(--bg-elevated)] border border-[var(--border-default)] text-caption font-bold text-[var(--text-primary)] shadow-inner"
                        />
                      </td>
                      <td className="px-6 py-4 text-right text-caption font-medium text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                        {formatCLPExacto(detail.recurso.precioSnapshot)}
                      </td>
                      <td className="px-6 py-4 text-right text-cuerpo font-black tracking-tight text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                        {formatCLPExacto(detail.subtotal)}
                      </td>
                      <td className="px-4 py-2 text-center">
                        <button
                          onClick={() => handleDeleteDetail(detail.id)}
                          className="p-1 min-h-9 min-w-9 @3xl:min-h-0 @3xl:min-w-0 inline-flex items-center justify-center transition-colors rounded"
                          style={{ color: "var(--text-muted)" }}
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.color = "#ef4444")
                          }
                          onMouseLeave={(e) =>
                            (e.currentTarget.style.color = "var(--text-muted)")
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)]">
      {/* HEADER */}
      <div className="p-4 @xl:p-6 shrink-0 z-10 bg-[var(--bg-surface)]/80 backdrop-blur-xl border-b border-[var(--border-subtle)] shadow-sm">
        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4 gap-6">
          <div className="@xl:col-span-2 @4xl:col-span-1">
            <label htmlFor="apucanvas-descripcion-de-la-partida" className="block text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Descripción de la Partida
            </label>
            <input id="apucanvas-descripcion-de-la-partida"
              type="text"
              value={apu.descripcion}
              onChange={(e) =>
                handleUpdateHeader("descripcion", e.target.value)
              }
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 px-4 py-2 rounded-xl font-bold transition-colors shadow-inner"
            />
          </div>
          <div>
            <label htmlFor="apucanvas-unidad" className="block text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Unidad
            </label>
            <input id="apucanvas-unidad"
              type="text"
              value={apu.unidad}
              onChange={(e) => handleUpdateHeader("unidad", e.target.value)}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 px-4 py-2 rounded-xl font-bold transition-colors shadow-inner text-center"
            />
          </div>
          <div>
            <label htmlFor="apucanvas-rendimiento-cant-dia"
              className="block text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2"
              title="Para Carta Gantt"
            >
              Rendimiento (Cant/Día)
            </label>
            <input id="apucanvas-rendimiento-cant-dia"
              type="number"
              min="0"
              step="0.01"
              value={apu.rendimientoDiario}
              onChange={(e) =>
                handleUpdateHeader("rendimientoDiario", Number(e.target.value))
              }
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 px-4 py-2 rounded-xl font-bold transition-colors shadow-inner text-right"
            />
          </div>
          <div>
            <label htmlFor="apucanvas-leyes-sociales"
              className="block text-caption font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2"
              title="Aplica sobre MO"
            >
              Leyes Sociales (%)
            </label>
            <input id="apucanvas-leyes-sociales"
              type="number"
              min="0"
              step="1"
              value={Math.round(apu.leyesSocialesPct * 100)}
              aria-describedby={
                leyesSupuestas || manoDeObraSinLeyes(apu) ? "apucanvas-leyes-aviso" : undefined
              }
              onChange={(e) => {
                setLeyesSupuestas(false);
                const pct = Number(e.target.value) / 100;
                setApu((prev) => aplicarLeyesSociales(prev, pct));
              }}
              className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 px-4 py-2 rounded-xl font-bold transition-colors shadow-inner text-right"
            />
            {(leyesSupuestas || manoDeObraSinLeyes(apu)) && (
              <p
                id="apucanvas-leyes-aviso"
                className="mt-2 text-caption font-semibold text-[var(--status-warning)]"
              >
                {leyesSupuestas
                  ? "Este APU no traía el porcentaje. Se usó el valor por defecto: revísalo."
                  : "En 0 %, la mano de obra queda sin leyes sociales y el costo sale más bajo."}
              </p>
            )}
          </div>
        </div>

        {(duplicadasSinGuardar || ajusteManoObraSospechoso(apu)) && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-4 border border-[var(--status-warning)] p-4 text-caption text-[var(--text-primary)]"
          >
            <p className="min-w-0 flex-1 basis-64">
              {duplicadasSinGuardar
                ? "Este APU tenía las leyes sociales contadas dos veces. El costo que ves ya está corregido: guárdalo y revisa los presupuestos donde lo usaste."
                : "Una línea de mano de obra tiene un ajuste de 40 % o más. Revisa que no sean leyes sociales contadas dos veces."}
            </p>
            {duplicadasSinGuardar && (
              <B2BButton onClick={() => void saveApu(apu)} disabled={savingState === "SAVING"}>
                Guardar corrección
              </B2BButton>
            )}
          </div>
        )}
        <div className="mt-4 @container">
          <CalculadoraLeyesSociales
            conCampo={false}
            value={apu.leyesSocialesPct}
            onChange={(pct) => {
              setLeyesSupuestas(false);
              setApu((prev) => aplicarLeyesSociales(prev, pct));
            }}
          />
        </div>

        <div className="flex flex-wrap justify-between items-center gap-4 mt-6 pt-6 border-t border-[var(--border-subtle)]/50">
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => setIsModalOpen(true)}
              className="text-caption px-6 py-2 rounded-full flex items-center gap-2 transition-transform font-bold shadow-sm bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 hover:bg-[var(--primary)]/20 hover:shadow-md hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              Inyectar Recurso desde Catálogo
            </button>
            <button
              onClick={() => setIsProjectPickerOpen(true)}
              disabled={isSendingToBudget}
              className="text-caption px-6 py-2 rounded-full flex items-center gap-2 transition-transform font-bold shadow-sm bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50"
            >
              {isSendingToBudget ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Enviar al Presupuesto Maestro
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-[var(--bg-elevated)] px-4 py-2 rounded-full border border-[var(--border-subtle)] shadow-inner">
            <div className="text-caption font-bold uppercase tracking-wider flex items-center gap-2 @md:min-w-[150px] justify-end text-[var(--text-muted)]">
              {savingState === "SAVING" && (
                <span className="text-[var(--primary)]">
                  Guardando...
                </span>
              )}
              {savingState === "SAVED" && (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-success)]" />
                  <span className="text-[var(--status-success)]">
                    Guardado {lastSavedTime}
                  </span>
                </>
              )}
              {savingState === "ERROR" && (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-[var(--status-error)]" />
                  <span className="text-[var(--status-error)]">
                    Error al guardar
                  </span>
                </>
              )}
            </div>
            <div className="w-px h-4 bg-[var(--border-default)]" />
            <B2BButton
              onClick={() => saveApu(apu)}
              tamano="sm" className="flex"
            >
              <Save className="w-3.5 h-3.5" />
              Forzar
            </B2BButton>
          </div>
        </div>
      </div>

      {/* CANVAS BODY */}
      <div
        className="flex-1 overflow-y-auto p-4 @xl:p-6"
        style={{ background: "var(--bg-surface)" }}
      >
        <div className="max-w-6xl mx-auto">
          {renderCategory("Materiales", "MATERIAL")}
          {renderCategory("Mano de Obra", "MANO_OBRA")}
          {renderCategory("Equipos y Herramientas", "EQUIPO")}
          {renderCategory("Subcontratos", "SUBCONTRATO")}
        </div>
      </div>

      {/* FOOTER */}
      <div className="p-4 @xl:p-6 shrink-0 flex flex-wrap justify-between items-center gap-4 z-20 bg-[var(--bg-surface)]/90 backdrop-blur-md border-t border-[var(--border-default)]">
        <div>
          <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] mb-2">
            Resumen de Costo Directo
          </p>
          <p className="text-caption font-bold text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-4 py-1 rounded-full border border-[var(--border-subtle)]">
            Leyes Sociales:{" "}
            <span className="text-[var(--text-primary)]">
              {Math.round(apu.leyesSocialesPct * 100)}%
            </span>{" "}
            s/Mano de Obra
          </p>
        </div>
        <div className="text-right flex flex-wrap items-center justify-end gap-x-6 gap-y-2 min-w-0">
          <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Total Partida
          </p>
          <p className="text-titulo @md:text-titulo font-black font-mono tracking-tighter text-[var(--status-success)] drop-shadow-sm break-all">
            {formatCLPCanonical(apu.costoDirecto)}
          </p>
        </div>
      </div>

      <ResourcePickerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelect={handleAddResource}
      />
      <ProjectPickerModal
        isOpen={isProjectPickerOpen}
        onClose={() => setIsProjectPickerOpen(false)}
        onSelect={handleSendToBudget}
      />
    </div>
  );
}

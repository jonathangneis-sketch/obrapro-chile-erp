"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  APU,
  APUDetail,
  ResourceCategory,
  ResourceSnapshot,
} from "@/types/apu";
import { Save, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import ResourcePickerModal from "./ResourcePickerModal";

interface APUCanvasProps {
  initialApu: APU;
}

export default function APUCanvas({ initialApu }: APUCanvasProps) {
  const [apu, setApu] = useState<APU>(initialApu);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savingState, setSavingState] = useState<
    "IDLE" | "SAVING" | "SAVED" | "ERROR"
  >("IDLE");
  const [lastSavedTime, setLastSavedTime] = useState<string>("");

  // Track first render to avoid auto-saving immediately on mount
  const isFirstRender = useRef(true);

  // Auto-Save Effect
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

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
          "Authorization": `Bearer ${idToken}`
        },
        body: JSON.stringify(currentApu),
      });

      if (!response.ok) {
        throw new Error("Failed to save APU");
      }

      const updatedApu = await response.json();
      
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleUpdateHeader = (field: keyof APU, value: any) => {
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
    newDetail.subtotal = Math.round(
      newDetail.rendimiento *
        newDetail.factorAjuste *
        snapshot.precioSnapshot *
        factorLeyes,
    );

    setApu((prev) => ({
      ...prev,
      detalles: [...prev.detalles, newDetail],
      costoDirecto: prev.costoDirecto + newDetail.subtotal,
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
          updated.subtotal = Math.round(
            updated.rendimiento *
              updated.factorAjuste *
              updated.recurso.precioSnapshot *
              factorLeyes,
          );
          return updated;
        }
        return d;
      });

      const newTotal = newDetails.reduce((sum, d) => sum + d.subtotal, 0);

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
      const newTotal = newDetails.reduce((sum, d) => sum + d.subtotal, 0);
      return { ...prev, detalles: newDetails, costoDirecto: newTotal };
    });
  };

  const inlineInputCls = "w-full bg-transparent focus:outline-none py-1";
  const inlineInputStyle = {
    color: "var(--text-primary)",
    borderBottom: "1px dashed var(--border-default)",
  };

  const renderCategory = (title: string, category: ResourceCategory) => {
    const items = apu.detalles.filter((d) => d.recurso.categoria === category);
    const categorySubtotal = items.reduce((sum, d) => sum + d.subtotal, 0);

    return (
      <div className="mb-6">
        <div
          className="flex justify-between items-center px-4 py-2 rounded-t-lg"
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            borderBottom: "none",
          }}
        >
          <h3
            className="font-semibold"
            style={{ color: "var(--text-primary)" }}
          >
            {title}
          </h3>
          <span
            className="font-mono font-medium"
            style={{ color: "var(--text-secondary)" }}
          >
            ${categorySubtotal.toLocaleString()}
          </span>
        </div>
        <div
          className="rounded-b-lg overflow-hidden"
          style={{ border: "1px solid var(--border-default)" }}
        >
          {items.length === 0 ? (
            <div
              className="p-4 text-center text-sm"
              style={{
                color: "var(--text-muted)",
                background: "var(--bg-surface)",
              }}
            >
              No hay recursos en esta categoría.
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead
                style={{
                  background: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <tr>
                  <th className="px-4 py-2 w-1/3">Recurso (Snapshot)</th>
                  <th className="px-4 py-2 text-center">Unidad</th>
                  <th className="px-4 py-2 text-right">Rendimiento</th>
                  <th className="px-4 py-2 text-right">Ajuste (%)</th>
                  <th className="px-4 py-2 text-right">P. Unitario</th>
                  <th className="px-4 py-2 text-right">Subtotal</th>
                  <th className="px-4 py-2 text-center w-12"></th>
                </tr>
              </thead>
              <tbody style={{ background: "var(--bg-surface)" }}>
                {items.map((detail) => (
                  <tr
                    key={detail.id}
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "var(--bg-elevated)")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    <td className="px-4 py-2">
                      <p
                        className="font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {detail.recurso.descripcion}
                      </p>
                      <p
                        className="text-xs font-mono"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {detail.recurso.codigo}
                      </p>
                    </td>
                    <td
                      className="px-4 py-2 text-center"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {detail.recurso.unidad}
                    </td>
                    <td className="px-4 py-2 text-right">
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
                        className="w-24 text-right px-2 py-1 rounded focus:outline-none"
                        style={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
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
                        className="w-16 text-right px-2 py-1 rounded focus:outline-none"
                        style={{
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </td>
                    <td
                      className="px-4 py-2 text-right"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      ${detail.recurso.precioSnapshot.toLocaleString()}
                    </td>
                    <td
                      className="px-4 py-2 text-right font-medium"
                      style={{ color: "var(--text-primary)" }}
                    >
                      ${detail.subtotal.toLocaleString()}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <button
                        onClick={() => handleDeleteDetail(detail.id)}
                        className="p-1 transition-colors rounded"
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
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: "var(--bg-base)" }}
    >
      {/* HEADER */}
      <div
        className="p-6 shrink-0 shadow-sm z-10"
        style={{
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="col-span-2 md:col-span-1">
            <label
              className="block text-xs font-medium mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Descripción de la Partida
            </label>
            <input
              type="text"
              value={apu.descripcion}
              onChange={(e) =>
                handleUpdateHeader("descripcion", e.target.value)
              }
              className={`${inlineInputCls} font-medium`}
              style={inlineInputStyle}
            />
          </div>
          <div>
            <label
              className="block text-xs font-medium mb-1"
              style={{ color: "var(--text-muted)" }}
            >
              Unidad
            </label>
            <input
              type="text"
              value={apu.unidad}
              onChange={(e) => handleUpdateHeader("unidad", e.target.value)}
              className={inlineInputCls}
              style={inlineInputStyle}
            />
          </div>
          <div>
            <label
              className="block text-xs font-medium mb-1"
              style={{ color: "var(--text-muted)" }}
              title="Para Carta Gantt"
            >
              Rendimiento (Cant/Día)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={apu.rendimientoDiario}
              onChange={(e) =>
                handleUpdateHeader("rendimientoDiario", Number(e.target.value))
              }
              className={inlineInputCls}
              style={inlineInputStyle}
            />
          </div>
          <div>
            <label
              className="block text-xs font-medium mb-1"
              style={{ color: "var(--text-muted)" }}
              title="Aplica sobre MO"
            >
              Leyes Sociales (%)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={Math.round(apu.leyesSocialesPct * 100)}
              onChange={(e) =>
                handleUpdateHeader(
                  "leyesSocialesPct",
                  Number(e.target.value) / 100,
                )
              }
              className={inlineInputCls}
              style={inlineInputStyle}
            />
          </div>
        </div>

        <div className="flex justify-between items-center mt-6">
          <button
            onClick={() => setIsModalOpen(true)}
            className="text-sm px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors font-medium shadow-sm"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid rgba(45,107,228,0.3)",
              color: "var(--primary)",
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.background = "rgba(45,107,228,0.06)")
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.background = "var(--bg-surface)")
            }
          >
            <Plus className="w-4 h-4" />
            Inyectar Recurso desde Catálogo
          </button>

          <div className="flex items-center gap-3">
            <div
              className="text-xs flex items-center gap-1.5 min-w-[140px] justify-end"
              style={{ color: "var(--text-muted)" }}
            >
              {savingState === "SAVING" && (
                <span className="animate-pulse">Guardando...</span>
              )}
              {savingState === "SAVED" && (
                <>
                  <CheckCircle2
                    className="w-3.5 h-3.5"
                    style={{ color: "#10b981" }}
                  />
                  <span style={{ color: "#10b981" }}>
                    Guardado {lastSavedTime}
                  </span>
                </>
              )}
              {savingState === "ERROR" && (
                <>
                  <AlertCircle
                    className="w-3.5 h-3.5"
                    style={{ color: "#ef4444" }}
                  />
                  <span style={{ color: "#ef4444" }}>Error al guardar</span>
                </>
              )}
            </div>
            <button
              onClick={() => saveApu(apu)}
              className="text-sm px-4 py-1.5 rounded-lg flex items-center gap-2 transition-opacity shadow-sm"
              style={{ background: "var(--primary)", color: "#fff" }}
              onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
              onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
            >
              <Save className="w-4 h-4" />
              Forzar Guardado
            </button>
          </div>
        </div>
      </div>

      {/* CANVAS BODY */}
      <div
        className="flex-1 overflow-y-auto p-6"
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
      <div
        className="p-4 shrink-0 flex justify-between items-center z-20"
        style={{
          background: "var(--bg-base)",
          borderTop: "1px solid var(--border-default)",
          boxShadow: "0 -4px 6px -1px rgba(0,0,0,0.06)",
          color: "var(--text-primary)",
        }}
      >
        <div>
          <p
            className="text-xs uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Resumen de Costo Directo
          </p>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            Leyes Sociales aplicadas: {Math.round(apu.leyesSocialesPct * 100)}%
            sobre Mano de Obra
          </p>
        </div>
        <div className="text-right">
          <p
            className="text-xs uppercase tracking-wider font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Total Partida
          </p>
          <p
            className="text-3xl font-bold font-mono tracking-tight"
            style={{ color: "#10b981" }}
          >
            ${apu.costoDirecto.toLocaleString()}
          </p>
        </div>
      </div>

      <ResourcePickerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelect={handleAddResource}
      />
    </div>
  );
}

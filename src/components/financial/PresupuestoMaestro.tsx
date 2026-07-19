"use client";

import React, { useState, useEffect, useMemo, startTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Calculator,
  ChevronLeft,
  Activity,
  Save,
  DollarSign,
  TrendingUp,
  Percent,
  RefreshCcw,
  Plus,
  Trash2,
  FileDown,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

import EnterpriseDataGrid, {
  DataGridColumn,
} from "@/components/ui/EnterpriseDataGrid";
import { BudgetItem, BudgetFooter } from "@/store/budgetStore";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
} from "@/lib/domain/economia";

function calculateTotalQuantity(
  cantidadNeta: number,
  mermaPercent: number,
): number {
  return cantidadNeta * (1 + mermaPercent / 100);
}

function calculateSubtotal(
  cantidadTotal: number,
  precioUnitario: number,
): number {
  return cantidadTotal * precioUnitario;
}

function mapBOMToBudget(bomArray: Record<string, unknown>[]): BudgetItem[] {
  return bomArray.map((bom: Record<string, unknown>, index: number) => {
    return {
      id: String(bom.id || `bom_${index}`),
      itemizado: String(bom.codigo || `3.1.${index + 1}`),
      descripcion: String(
        bom.descripcion || bom.material || "Material Desconocido",
      ),
      unidad: String(bom.unidad || "un"),
      cantidadNeta: Number(bom.cantidad) || 0,
      mermaPercent: 0,
      precioUnitario: Number(bom.precioBase) || 0,
    };
  });
}

function calculateFooter(
  items: BudgetItem[],
  ggPercent: number,
  utilPercent: number,
  imprevistoPercent = 5,
): BudgetFooter {
  let costoDirecto = 0;
  for (const item of items) {
    const qTotal = calculateTotalQuantity(item.cantidadNeta, item.mermaPercent);
    const sub = calculateSubtotal(qTotal, item.precioUnitario);
    costoDirecto += sub;
  }
  const cierre = calcularCierreFinanciero(costoDirecto, {
    ...CONFIGURACION_ECONOMICA_DEFAULT,
    gastosGenerales: { pct: ggPercent, base: "CD" },
    imprevistos: { pct: imprevistoPercent, base: "CD" },
    utilidad: { pct: utilPercent, base: "CD" },
    razon: "PresupuestoMaestro calculateFooter",
  });
  return {
    costoDirecto: cierre.costoDirecto,
    gastosGeneralesPercent: ggPercent,
    gastosGeneralesValue: cierre.gastosGenerales.monto,
    imprevistoPercent,
    imprevistoValue: cierre.imprevistos.monto,
    utilidadPercent: utilPercent,
    utilidadValue: cierre.utilidad.monto,
    subtotalNeto: cierre.subtotalNeto,
    ivaPercent: cierre.ivaPct,
    ivaValue: cierre.montoIva,
    totalProyecto: cierre.totalPresupuesto,
  };
}

let _budUidCtr = 0;
function uid(): string {
  return `bud_${++_budUidCtr}`;
}

export default function PresupuestoMaestro({
  projectId,
}: {
  projectId?: string;
}) {
  const router = useRouter();
  const effectiveProjectId = projectId || "tool_budget_v2";
  const isToolMode = !projectId;

  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("PRESUPUESTO MAESTRO");

  const [items, setItems] = useState<BudgetItem[]>([]);
  const [ggPercent, setGgPercent] = useState<number>(10);
  const [utilPercent, setUtilPercent] = useState<number>(10);

  // Load from unified local storage
  useEffect(() => {
    startTransition(() => {
      try {
        const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (!isToolMode) {
            setProjectName(parsed.nombre || "PROYECTO DESCONOCIDO");
          }
          if (
            parsed.presupuesto_v2 &&
            Array.isArray(parsed.presupuesto_v2.items)
          ) {
            setItems(parsed.presupuesto_v2.items);
            setGgPercent(parsed.presupuesto_v2.ggPercent ?? 10);
            setUtilPercent(parsed.presupuesto_v2.utilPercent ?? 10);
          } else if (parsed.presupuesto && Array.isArray(parsed.presupuesto)) {
            const mapped = mapBOMToBudget(parsed.presupuesto);
            setItems(mapped);
          }
        }
      } catch (err) {
        console.error("Error loading budget data:", err);
      } finally {
        setLoading(false);
      }
    });
  }, [effectiveProjectId, isToolMode]);

  const saveState = (
    newItems: BudgetItem[],
    newGG: number,
    newUtil: number,
  ) => {
    try {
      const raw =
        localStorage.getItem(`project_data_${effectiveProjectId}`) || "{}";
      const parsed = JSON.parse(raw);
      parsed.presupuesto_v2 = {
        items: newItems,
        ggPercent: newGG,
        utilPercent: newUtil,
      };
      localStorage.setItem(
        `project_data_${effectiveProjectId}`,
        JSON.stringify(parsed),
      );
    } catch (err) {
      console.error("Error saving budget data:", err);
    }
  };

  const footer: BudgetFooter = useMemo(() => {
    return calculateFooter(items, ggPercent, utilPercent);
  }, [items, ggPercent, utilPercent]);

  const handleGridChange = (newData: Record<string, unknown>[]) => {
    const updated: BudgetItem[] = newData.map((row, i) => {
      const qTotal = calculateTotalQuantity(
        Number(row.cantidadNeta) || 0,
        Number(row.mermaPercent) || 0,
      );
      const sub = calculateSubtotal(qTotal, Number(row.precioUnitario) || 0);

      return {
        id: items[i]?.id || uid(),
        itemizado: String(row.itemizado ?? ""),
        descripcion: String(row.descripcion ?? ""),
        unidad: String(row.unidad ?? ""),
        cantidadNeta: Number(row.cantidadNeta) || 0,
        mermaPercent: Number(row.mermaPercent) || 0,
        precioUnitario: Number(row.precioUnitario) || 0,
      };
    });
    setItems(updated);
    saveState(updated, ggPercent, utilPercent);
  };

  const addItem = () => {
    const newItems = [
      ...items,
      {
        id: uid(),
        itemizado: `3.${items.length + 1}`,
        descripcion: "Nuevo Material",
        unidad: "un",
        cantidadNeta: 1,
        mermaPercent: 0,
        precioUnitario: 0,
      },
    ];
    setItems(newItems);
    saveState(newItems, ggPercent, utilPercent);
  };

  const deleteItem = (idx: number) => {
    const newItems = items.filter((_, i) => i !== idx);
    setItems(newItems);
    saveState(newItems, ggPercent, utilPercent);
  };

  // Grid Columns Configuration
  const gridColumns: DataGridColumn[] = [
    { key: "itemizado", label: "Ítem", type: "text", width: "8%" },
    { key: "descripcion", label: "Descripción", type: "text", width: "30%" },
    { key: "unidad", label: "Und", type: "text", width: "7%" },
    { key: "cantidadNeta", label: "Cant. Neta", type: "number", width: "10%" },
    { key: "mermaPercent", label: "% Merma", type: "number", width: "10%" },
    {
      key: "cantidadTotal",
      label: "Cant. Total",
      type: "number",
      readOnly: true,
      width: "10%",
    },
    {
      key: "precioUnitario",
      label: "P. Unitario ($)",
      type: "number",
      width: "10%",
    },
    {
      key: "subtotal",
      label: "Subtotal ($)",
      type: "number",
      readOnly: true,
      width: "15%",
    },
  ];

  const gridData = useMemo(() => {
    return items.map((item) => {
      const qTotal = calculateTotalQuantity(
        item.cantidadNeta,
        item.mermaPercent,
      );
      const sub = calculateSubtotal(qTotal, item.precioUnitario);

      return {
        itemizado: item.itemizado,
        descripcion: item.descripcion,
        unidad: item.unidad,
        cantidadNeta: item.cantidadNeta,
        mermaPercent: item.mermaPercent,
        cantidadTotal: qTotal.toFixed(2),
        precioUnitario: item.precioUnitario,
        subtotal: sub.toFixed(0),
      };
    });
  }, [items]);

  const handleManualSyncFromBOM = () => {
    try {
      const raw = localStorage.getItem(`project_data_${effectiveProjectId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.presupuesto && Array.isArray(parsed.presupuesto)) {
          const mapped = mapBOMToBudget(parsed.presupuesto);

          // Merge logic: keep existing prices and mermas if description matches
          const merged = mapped.map((newItem) => {
            const existing = items.find(
              (i) =>
                i.descripcion.trim().toUpperCase() ===
                newItem.descripcion.trim().toUpperCase(),
            );
            if (existing) {
              return {
                ...newItem,
                mermaPercent: existing.mermaPercent,
                precioUnitario: existing.precioUnitario,
              };
            }
            return newItem;
          });

          setItems(merged);
          saveState(merged, ggPercent, utilPercent);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const updateFooterParam = (type: "gg" | "util", value: number) => {
    if (type === "gg") {
      setGgPercent(value);
      saveState(items, value, utilPercent);
    } else {
      setUtilPercent(value);
      saveState(items, ggPercent, value);
    }
  };

  const formatCLP = (val: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(val);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-emerald-500 font-mono text-xs uppercase tracking-widest">
        <Activity className="animate-spin mb-4 text-emerald-500" size={24} />
        Inicializando Motor Financiero NCh 1156...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-base)] p-4 md:p-8 pb-24 text-[var(--text-primary)]">
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-500/10 via-transparent to-teal-500/5 p-6 mb-8">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {!isToolMode && (
              <button
                onClick={() => router.push(`/dashboard/proyectos/${projectId}`)}
                className="flex items-center gap-2 px-4 py-2.5 mt-2 bg-white0 hover:bg-[var(--bg-surface)] border border-emerald-200/50 hover:border-emerald-500/50 rounded-xl text-[var(--text-secondary)] hover:text-emerald-600 transition-all font-black text-[10px] uppercase tracking-widest shadow-sm"
              >
                <ChevronLeft size={14} /> Volver
              </button>
            )}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                  <Calculator size={18} className="text-emerald-600" />
                </div>
                <div>
                  <span className="text-[9px] font-black text-emerald-600/70 uppercase tracking-[0.3em]">
                    NCh 1156 — Presupuestos
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[9px] text-emerald-600/70 font-semibold">
                      {projectName}
                    </span>
                  </div>
                </div>
              </div>
              <h1
                className="text-3xl font-black tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Presupuesto Maestro
              </h1>
              <p
                className="text-sm mt-0.5"
                style={{ color: "var(--text-secondary)" }}
              >
                Integración de Gastos Generales, Utilidad e IVA
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={handleManualSyncFromBOM}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all hover:scale-[1.02]"
              style={{
                background: "var(--bg-elevated)",
                borderColor: "var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <RefreshCcw size={14} className="text-emerald-500" /> Sincronizar
              BOM
            </button>
            <button
              onClick={() => {
                document.title = "Presupuesto-ObraPro";
                window.print();
                document.title = "ObraPro Chile";
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black transition-all hover:scale-[1.02] shadow-lg shadow-emerald-500/20 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white"
            >
              <FileDown size={14} /> Exportar PDF
            </button>
            <button
              onClick={() => {
                if (confirm("¿Limpiar todos los ítems del presupuesto?")) {
                  setItems([]);
                  saveState([], ggPercent, utilPercent);
                }
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-500 bg-[var(--bg-surface)] hover:bg-red-50 text-xs font-bold transition-all hover:scale-[1.02]"
            >
              <X size={14} /> Limpiar
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* GRID PRINCIPAL */}
        <div className="space-y-6">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2rem] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-xs font-black text-[var(--text-primary)] uppercase tracking-wide">
                  Itemizado y Costos Directos
                </h3>
              </div>
              <button
                onClick={addItem}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[9px] font-black uppercase hover:scale-105 active:scale-95 transition-all shadow-md"
              >
                <Plus size={12} /> Agregar Ítem
              </button>
            </div>

            <EnterpriseDataGrid
              columns={gridColumns}
              data={gridData}
              onChange={handleGridChange}
              onDeleteRow={deleteItem}
              emptyMessage="No hay ítems en el presupuesto. Sincroniza desde el BOM o agrega manualmente."
            />
          </div>
        </div>

        {/* HUD DE CIERRE FINANCIERO */}
        <div className="mt-4 bg-[var(--bg-elevated)] rounded-[2rem] p-8 relative overflow-hidden shadow-2xl">
          <div className="absolute inset-0 bg-[var(--bg-surface)] border border-[var(--border-default)] z-0" />

          <div className="relative z-10">
            <h3 className="text-white text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-2">
              <DollarSign className="text-emerald-500" size={16} /> Resumen de
              Presupuesto (NCh 1156)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Controles de Porcentajes */}
              <div className="md:col-span-4 space-y-4 bg-[var(--bg-surface)] p-5 rounded-2xl border border-[var(--border-default)]">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest flex items-center justify-between">
                    Gastos Generales (%)
                    <span className="text-emerald-500 font-black">
                      {ggPercent}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={ggPercent}
                    onChange={(e) =>
                      updateFooterParam("gg", Number(e.target.value))
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>

                <div className="space-y-2 pt-2">
                  <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest flex items-center justify-between">
                    Utilidad (%)
                    <span className="text-emerald-500 font-black">
                      {utilPercent}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={utilPercent}
                    onChange={(e) =>
                      updateFooterParam("util", Number(e.target.value))
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>

              {/* Cascada de Costos */}
              <div className="md:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    Costo Directo
                  </p>
                  <p className="text-sm font-black text-[var(--text-primary)]">
                    {formatCLP(footer.costoDirecto)}
                  </p>
                </div>

                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    G. Generales
                  </p>
                  <p className="text-sm font-black text-[var(--text-primary)]">
                    {formatCLP(footer.gastosGeneralesValue)}
                  </p>
                </div>

                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    Utilidad
                  </p>
                  <p className="text-sm font-black text-[var(--text-primary)]">
                    {formatCLP(footer.utilidadValue)}
                  </p>
                </div>

                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center">
                  <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-1">
                    IVA (19%)
                  </p>
                  <p className="text-sm font-black text-[var(--text-primary)]">
                    {formatCLP(footer.ivaValue)}
                  </p>
                </div>

                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center col-span-2 md:col-span-2 bg-emerald-50 border-emerald-200">
                  <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1">
                    Subtotal Neto
                  </p>
                  <p className="text-xl font-black text-white">
                    {formatCLP(footer.subtotalNeto)}
                  </p>
                </div>

                <div className="p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col justify-center col-span-2 md:col-span-2 bg-emerald-100 border-emerald-500/40">
                  <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                    <TrendingUp size={12} /> Total Proyecto
                  </p>
                  <p className="text-2xl font-black text-white">
                    {formatCLP(footer.totalProyecto)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

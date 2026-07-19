"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Ruler, Save, Database, History } from "lucide-react";
import { motion } from "framer-motion";
import { TechnicalGlass } from "@/components/kernel/BaseElements";
import { Cubicacion, CubicacionItem } from "@/types/presupuestos";

interface CubicacionSheetProps {
  cubicacion: Cubicacion;
  onClose: () => void;
  onSave: (cub: Cubicacion) => void;
}

let _cubUidCtr = 0;

export default function CubicacionSheet({
  cubicacion,
  onClose,
  onSave,
}: CubicacionSheetProps) {
  const [items, setItems] = useState<CubicacionItem[]>(cubicacion.items || []);

  const total = items.reduce((acc, item) => acc + (item.cantidad || 0), 0);

  const addItem = () => {
    setItems([
      ...items,
      {
        id: `cub_${++_cubUidCtr}`,
        eje: "1",
        tramo: "A-B",
        largo: 1,
        ancho: 1,
        alto: 1,
        cantidad: 1,
        total: 0, // campo requerido por CubicacionItem
        descripcion: "Nueva Medición",
      },
    ]);
  };

  const updateItem = (idx: number, fields: Partial<CubicacionItem>) => {
    const newItems = [...items];
    const item = { ...newItems[idx], ...fields };
    // Cálculo automático simple: largo * ancho * alto
    item.cantidad = (item.largo || 0) * (item.ancho || 0) * (item.alto || 0);
    newItems[idx] = item;
    setItems(newItems);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <TechnicalGlass className="w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col border-engineering-cyan/20">
        {/* Header Cubicaciones */}
        <div className="p-8 border-b border-white/5 flex justify-between items-center bg-engineering-cyan/5">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-engineering-cyan/10 text-engineering-cyan rounded-xl border border-engineering-cyan/20">
              <Ruler size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tighter uppercase">
                Planilla de Cubicaciones
              </h2>
              <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mt-1">
                Determinación de Cantidades // {cubicacion.titulo}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-white transition-all"
          >
            <X size={24} />
          </button>
        </div>

        {/* Table Workspace */}
        <div className="flex-1 overflow-y-auto p-8">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-20">
                  Eje
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-24">
                  Tramo
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest">
                  Descripción / Ubicación
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-20 text-center">
                  Largo
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-20 text-center">
                  Ancho
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-20 text-center">
                  Alto
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-32 text-right">
                  Cantidad
                </th>
                <th className="pb-4 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((item, idx) => (
                <tr
                  key={item.id}
                  className="group hover:bg-[var(--bg-surface)]/5 transition-all"
                >
                  <td className="py-4">
                    <input
                      value={item.eje}
                      onChange={(e) => updateItem(idx, { eje: e.target.value })}
                      className="bg-transparent text-xs text-white font-mono w-full outline-none"
                    />
                  </td>
                  <td className="py-4">
                    <input
                      value={item.tramo}
                      onChange={(e) =>
                        updateItem(idx, { tramo: e.target.value })
                      }
                      className="bg-transparent text-xs text-white font-mono w-full outline-none"
                    />
                  </td>
                  <td className="py-4">
                    <input
                      value={item.descripcion}
                      onChange={(e) =>
                        updateItem(idx, { descripcion: e.target.value })
                      }
                      className="bg-transparent text-xs text-white font-bold w-full outline-none"
                    />
                  </td>
                  <td className="py-4">
                    <input
                      type="number"
                      value={item.largo}
                      onChange={(e) =>
                        updateItem(idx, { largo: Number(e.target.value) })
                      }
                      className="bg-[var(--bg-surface)]/50 border border-white/5 rounded-lg py-1 px-2 text-xs text-white font-mono w-full text-center outline-none focus:border-engineering-cyan"
                    />
                  </td>
                  <td className="py-4">
                    <input
                      type="number"
                      value={item.ancho}
                      onChange={(e) =>
                        updateItem(idx, { ancho: Number(e.target.value) })
                      }
                      className="bg-[var(--bg-surface)]/50 border border-white/5 rounded-lg py-1 px-2 text-xs text-white font-mono w-full text-center outline-none focus:border-engineering-cyan"
                    />
                  </td>
                  <td className="py-4">
                    <input
                      type="number"
                      value={item.alto}
                      onChange={(e) =>
                        updateItem(idx, { alto: Number(e.target.value) })
                      }
                      className="bg-[var(--bg-surface)]/50 border border-white/5 rounded-lg py-1 px-2 text-xs text-white font-mono w-full text-center outline-none focus:border-engineering-cyan"
                    />
                  </td>
                  <td className="py-4 text-right text-xs font-black text-white font-mono">
                    ${item.cantidad?.toFixed(2)}
                  </td>
                  <td className="py-4 text-center">
                    <button
                      onClick={() =>
                        setItems(items.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-[var(--text-primary)] hover:text-red-500 transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            onClick={addItem}
            className="mt-6 flex items-center gap-2 text-[9px] font-black text-[var(--text-secondary)] hover:text-engineering-cyan transition-all uppercase tracking-widest"
          >
            <Plus size={14} /> Añadir Línea de Cubicacion
          </button>
        </div>

        {/* Footer */}
        <div className="p-8 border-t border-white/5 bg-black/40 flex justify-between items-center">
          <div className="flex gap-8">
            <div>
              <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                Total Cubicacion
              </p>
              <p className="text-xl font-black text-white">
                {total.toFixed(2)} <span className="text-xs">U.N.</span>
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-6 py-3 bg-[var(--bg-surface)] text-[var(--text-secondary)] rounded-xl font-black text-[10px] uppercase tracking-widest hover:text-blue-600 dark:hover:text-white transition-all"
            >
              Cancelar
            </button>
            <button
              onClick={() =>
                onSave({ ...cubicacion, items, totalGeneral: total })
              }
              className="px-8 py-3 bg-engineering-cyan text-[var(--text-primary)] rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:scale-105 transition-all"
            >
              Vincular Cantidad
            </button>
          </div>
        </div>
      </TechnicalGlass>
    </motion.div>
  );
}

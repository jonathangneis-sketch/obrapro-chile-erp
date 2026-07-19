"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Save, Calculator, Zap, Database } from "lucide-react";
import { motion } from "framer-motion";
import {
  EngineeringCard,
  TechnicalGlass,
  StatusBadge,
} from "@/components/kernel/BaseElements";
import { APU, APUItem, APUItemUI } from "@/types/presupuestos";

interface APUEditorProps {
  apu: APU;
  onClose: () => void;
  onSave: (apu: APU) => void;
}

let _apuUidCtr = 0;

export default function APUEditor({ apu, onClose, onSave }: APUEditorProps) {
  const [items, setItems] = useState<APUItemUI[]>(apu.items || []);

  const total = items.reduce(
    (acc, item) => acc + item.cantidad * item.precioUnitario,
    0,
  );

  const addItem = () => {
    setItems([
      ...items,
      {
        id: `apu_${++_apuUidCtr}`,
        tipo: "material",
        descripcion: "Nuevo Recurso",
        unidad: "un",
        cantidad: 1,
        precioUnitario: 0,
        total: 0,
      },
    ]);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <TechnicalGlass className="w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border-engineering-orange/20 shadow-[0_0_50px_rgba(255,77,0,0.1)]">
        {/* Header Editor */}
        <div className="p-8 border-b border-white/5 flex justify-between items-center bg-engineering-orange/5">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-engineering-orange/10 text-engineering-orange rounded-xl border border-engineering-orange/20">
              <Calculator size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tighter uppercase">
                Editor APU Avanzado
              </h2>
              <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mt-1">
                Análisis de Precios Unitarios // {apu.titulo}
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

        {/* Workspace */}
        <div className="flex-1 overflow-y-auto p-8 space-y-6">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest">
                  Descripción
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-20 text-center">
                  Unidad
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-24 text-center">
                  Rend.
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-32 text-right">
                  Unitario
                </th>
                <th className="pb-4 text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest w-32 text-right">
                  Total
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
                      value={item.descripcion}
                      onChange={(e) => {
                        const newItems = [...items];
                        newItems[idx].descripcion = e.target.value;
                        setItems(newItems);
                      }}
                      className="bg-transparent text-xs text-white font-bold outline-none w-full"
                    />
                  </td>
                  <td className="py-4 text-center text-[10px] text-[var(--text-secondary)] font-mono">
                    {item.unidad}
                  </td>
                  <td className="py-4">
                    <input
                      type="number"
                      value={item.cantidad}
                      onChange={(e) => {
                        const newItems = [...items];
                        newItems[idx].cantidad = Number(e.target.value);
                        setItems(newItems);
                      }}
                      className="bg-[var(--bg-surface)]/50 border border-white/5 rounded-lg py-1 px-2 text-xs text-white font-mono w-full text-center outline-none focus:border-engineering-orange"
                    />
                  </td>
                  <td className="py-4 text-right">
                    <input
                      type="number"
                      value={item.precioUnitario}
                      onChange={(e) => {
                        const newItems = [...items];
                        newItems[idx].precioUnitario = Number(e.target.value);
                        setItems(newItems);
                      }}
                      className="bg-[var(--bg-surface)]/50 border border-white/5 rounded-lg py-1 px-2 text-xs text-white font-mono w-full text-right outline-none focus:border-engineering-orange"
                    />
                  </td>
                  <td className="py-4 text-right text-xs font-black text-white font-mono">
                    $
                    {(item.cantidad * item.precioUnitario).toLocaleString(
                      "es-CL",
                    )}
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
            className="flex items-center gap-2 text-[9px] font-black text-[var(--text-secondary)] hover:text-engineering-orange transition-all uppercase tracking-widest"
          >
            <Plus size={14} /> Añadir Recurso (Material/Mano de Obra)
          </button>
        </div>

        {/* Footer Sumary */}
        <div className="p-8 border-t border-white/5 bg-black/40 flex justify-between items-center">
          <div className="flex gap-8">
            <div>
              <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                Subtotal Directo
              </p>
              <p className="text-xl font-black text-white">
                ${total.toLocaleString("es-CL")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Database size={16} className="text-[var(--text-primary)]" />
              <span className="text-[9px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                Base de Datos: MINVU 2024
              </span>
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
                onSave({
                  ...apu,
                  items: items as unknown as APUItem[],
                  costoDirecto: total,
                })
              }
              className="px-8 py-3 bg-engineering-orange text-[var(--text-primary)] rounded-xl font-black text-[10px] uppercase tracking-widest shadow-xl hover:scale-105 transition-all"
            >
              Confirmar Análisis
            </button>
          </div>
        </div>
      </TechnicalGlass>
    </motion.div>
  );
}

"use client";

import React from "react";
import {
  X,
  Grid,
  ArrowRight,
  Zap,
  Droplets,
  HardHat,
  Flame,
  Paintbrush,
} from "lucide-react";
import { motion } from "framer-motion";
import { TechnicalGlass } from "@/components/kernel/BaseElements";

interface BudgetTemplatesProps {
  onSelect: (items: Record<string, unknown>[]) => void;
  onClose: () => void;
}

const TEMPLATES = [
  {
    id: "presupuesto-maestro",
    title: "Presupuesto Maestro Vivienda",
    desc: "Estructura completa de obra civil. Incluye Obra Gruesa (OG), Terminaciones (TER) e Instalaciones.",
    icon: HardHat,
    color: "text-amber-500",
    items: [
      // Obra Gruesa (OG)
      {
        item: "OG.01",
        descripcion: "Excavación de cimientos (Esponjamiento 20%)",
        unidad: "m3",
        cantidad: 12,
        precioUnitario: 18000,
        total: 216000,
      },
      {
        item: "OG.02",
        descripcion: "Hormigón cimientos H20 (NCh 353)",
        unidad: "m3",
        cantidad: 8,
        precioUnitario: 95000,
        total: 760000,
      },
      {
        item: "OG.03",
        descripcion: "Albañilería de ladrillo princesa (Merma 5%)",
        unidad: "m2",
        cantidad: 65,
        precioUnitario: 24000,
        total: 1560000,
      },
      // Terminaciones (TER)
      {
        item: "TER.01",
        descripcion: "Revestimiento cerámico piso (Merma 10%)",
        unidad: "m2",
        cantidad: 48,
        precioUnitario: 14500,
        total: 696000,
      },
      {
        item: "TER.02",
        descripcion: "Pintura Látex muros (Descuento vanos > 3m2)",
        unidad: "m2",
        cantidad: 110,
        precioUnitario: 4200,
        total: 462000,
      },
      // Instalaciones (Agua, Luz, Gas)
      {
        item: "INST.01",
        descripcion: "Instalación Eléctrica Domiciliaria (RIC SEC)",
        unidad: "global",
        cantidad: 1,
        precioUnitario: 750000,
        total: 750000,
      },
      {
        item: "INST.02",
        descripcion: "Red de Agua Potable y Alcantarillado (RIDDA)",
        unidad: "global",
        cantidad: 1,
        precioUnitario: 650000,
        total: 650000,
      },
      {
        item: "INST.03",
        descripcion: "Instalación de red de Gas GLP/GN (DS 66 SEC)",
        unidad: "global",
        cantidad: 1,
        precioUnitario: 480000,
        total: 480000,
      },
    ],
  },
  {
    id: "inst-electrica",
    title: "Instalación Eléctrica Domiciliaria",
    desc: "Capítulo de Instalación Eléctrica. Basado en RIC N°02/04. Tableros, circuitos y protecciones.",
    icon: Zap,
    color: "text-engineering-cyan",
    items: [
      {
        item: "INST.EL-01",
        descripcion: "Tablero General Pila 12 mod c/disyuntores (RIC)",
        unidad: "un",
        cantidad: 1,
        precioUnitario: 85000,
        total: 85000,
      },
      {
        item: "INST.EL-02",
        descripcion: "Canalización Conduit PVC 20mm (RIC N°4)",
        unidad: "m",
        cantidad: 60,
        precioUnitario: 1400,
        total: 84000,
      },
      {
        item: "INST.EL-03",
        descripcion: "Conductor EVA 2.5mm2 (Cobre libre de halógenos)",
        unidad: "m",
        cantidad: 120,
        precioUnitario: 950,
        total: 114000,
      },
    ],
  },
  {
    id: "inst-sanitaria",
    title: "Red Sanitaria (Agua Potable & Alcantarillado)",
    desc: "Capítulo de Instalación Sanitaria. Redes de cobre/PPR, alcantarillado PVC y medidor según RIDDA.",
    icon: Droplets,
    color: "text-blue-400",
    items: [
      {
        item: "INST.SAN-01",
        descripcion: "Instalación de Medidor AP 1/2 y nicho de protección",
        unidad: "un",
        cantidad: 1,
        precioUnitario: 140000,
        total: 140000,
      },
      {
        item: "INST.SAN-02",
        descripcion: "Tubería PPR 20mm Agua Fría/Caliente (RIDDA)",
        unidad: "m",
        cantidad: 25,
        precioUnitario: 3800,
        total: 95000,
      },
      {
        item: "INST.SAN-03",
        descripcion: "Tubería PVC Sanitario 110mm Clase II",
        unidad: "m",
        cantidad: 12,
        precioUnitario: 7500,
        total: 90000,
      },
    ],
  },
  {
    id: "inst-gas",
    title: "Instalación de Red de Gas (DS 66)",
    desc: "Capítulo de Gas. Tuberías de cobre tipo L, nicho y regulador bajo norma SEC DS 66.",
    icon: Flame,
    color: "text-red-400",
    items: [
      {
        item: "INST.GAS-01",
        descripcion: "Gabinete para 2 cilindros de 45kg c/regulador e inversor",
        unidad: "un",
        cantidad: 1,
        precioUnitario: 180000,
        total: 180000,
      },
      {
        item: "INST.GAS-02",
        descripcion: "Tubería de Cobre tipo L 1/2 (DS 66)",
        unidad: "m",
        cantidad: 15,
        precioUnitario: 11500,
        total: 172500,
      },
    ],
  },
];

export default function BudgetTemplates({
  onSelect,
  onClose,
}: BudgetTemplatesProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <TechnicalGlass className="w-full max-w-2xl overflow-hidden flex flex-col border-white/10">
        <div className="p-8 border-b border-white/5 flex justify-between items-center bg-[var(--bg-surface)]">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[var(--bg-base)] dark:bg-zinc-800 text-white rounded-xl">
              <Grid size={24} />
            </div>
            <h2 className="text-xl font-black text-white tracking-tighter uppercase">
              Plantillas de Ingeniería
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-blue-600 dark:hover:text-white transition-all"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-8 space-y-4 overflow-y-auto max-h-[60vh]">
          {TEMPLATES.map((template) => (
            <button
              key={template.id}
              onClick={() => onSelect(template.items)}
              className="w-full p-6 bg-[var(--bg-surface)]/40 border border-white/5 rounded-2xl flex items-center justify-between group hover:border-white/20 transition-all text-left"
            >
              <div className="flex items-center gap-6">
                <div
                  className={`p-4 bg-black/40 rounded-2xl ${template.color} group-hover:scale-110 transition-transform`}
                >
                  <template.icon size={28} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase mb-1">
                    {template.title}
                  </h3>
                  <p className="text-[10px] text-[var(--text-secondary)] font-medium leading-relaxed max-w-xs">
                    {template.desc}
                  </p>
                </div>
              </div>
              <ArrowRight
                className="text-[var(--text-primary)] group-hover:text-blue-600 dark:hover:text-white transition-all"
                size={20}
              />
            </button>
          ))}
        </div>

        <div className="p-8 bg-[var(--bg-surface)]/80 border-t border-white/5 text-center">
          <p className="text-[9px] text-[var(--text-secondary)] font-bold uppercase tracking-widest italic">
            &ldquo;Las plantillas cargan configuraciones de ítems predefinidas
            para agilizar el presupuesto.&rdquo;
          </p>
        </div>
      </TechnicalGlass>
    </motion.div>
  );
}

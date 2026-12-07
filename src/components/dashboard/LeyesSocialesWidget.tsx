"use client";

/**
 * LeyesSocialesWidget — Selector de Leyes Sociales por Categoría de Obra
 *
 * REEMPLAZA el slider genérico (no profesional) por un selector estructurado
 * con tasas reales CChC/ONDAC/MINVU 2024, porque la LS no es un número libre:
 * depende del tipo de obra (riesgo Ley 16.744), tipo de contrato y condiciones.
 *
 * Fuentes:
 *   - CChC Manual de Costos 2024 (Q3)
 *   - ONDAC Tabla MO-2024
 *   - SINCO factor 0.60–0.75
 *   - MINVU Itemizado Tipo Edificación DFL-2
 *   - Ley 16.744 D.S. N°67 (cotización adicional diferenciada)
 *   - Ley 19.728 Seguro de Cesantía (empleador obra/faena: 3.0%)
 *   - CT Art. 47 Gratificación + Art. 67 Feriado
 */

import React, { useState } from "react";
import { ChevronDown, Info, Check, AlertTriangle } from "lucide-react";

// ── COMPONENTES FIJOS (todos los tipos de obra) ────────────────────────────────
const COMPONENTES_FIJOS = [
  { id: "afp",       nombre: "AFP + SIS (empleador, Ley 21.735)",   pct: 3.5,  fuente: "Obligatorio desde ago-2026" },
  { id: "salud",     nombre: "Salud (FONASA/Isapre — a cargo trab.)", pct: 0.0, fuente: "Empleador no aporta directamente" },
  { id: "cesantia",  nombre: "Seguro Cesantía — Obra o Faena",       pct: 3.0,  fuente: "Ley 19.728. Contrato indefinido: 2.4%" },
  { id: "gratis",    nombre: "Gratificación Legal (Art. 47 CT)",      pct: 25.0, fuente: "25% de lo devengado con tope 4.75 IMM" },
  { id: "feriado",   nombre: "Feriado Anual (15 días hábiles/año)",   pct: 6.2,  fuente: "Art. 67 CT. Factor: 15/240 días hábiles" },
  { id: "aguinaldo", nombre: "Aguinaldos (P. Patrias + Navidad)",     pct: 8.3,  fuente: "CChC 2024. 2 bonos ≈ 100% sueldo/12 c/u" },
];

// ── CATEGORÍAS DE OBRA — tasa LS diferenciada por riesgo ──────────────────────
// La diferencia clave entre categorías es la Cotización Adicional (D.S. N°67)
// y los días improductivos por condiciones de faena.
export const CATEGORIAS_OBRA = [
  {
    id:          "obra_gruesa"    as const,
    label:       "Obra Gruesa",
    descripcion: "Hormigón, moldajes, fierro, enfierradura, muros, fundaciones",
    pct:         0.72,
    mutual:      3.40,
    improductividad: 9.0,
    viaticoColacion: 5.0,
    color:       "border-[var(--status-error)] text-[var(--status-error)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--status-error)_12%,transparent)] text-[var(--status-error)]",
    alerta:      "Alto riesgo de accidentabilidad. Mutual aplica tasa diferenciada máxima (D.S.67).",
  },
  {
    id:          "obras_civiles" as const,
    label:       "Obras Civiles / Movim. de Tierras",
    descripcion: "Excavaciones, rellenos, compactación, pavimentos, instalaciones exteriores",
    pct:         0.75,
    mutual:      3.40,
    improductividad: 10.0,
    viaticoColacion: 6.0,
    color:       "border-[var(--status-warning)] text-[var(--status-warning)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)]",
    alerta:      "Alta exposición a intemperie. Considerar mayor improductividad por clima.",
  },
  {
    id:          "albanileria" as const,
    label:       "Albañilería y Tabiques",
    descripcion: "Muros ladrillo/bloques, tabiques, estucos gruesos",
    pct:         0.68,
    mutual:      2.5,
    improductividad: 7.0,
    viaticoColacion: 4.0,
    color:       "border-[var(--status-warning)] text-[var(--status-warning)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--status-warning)_12%,transparent)] text-[var(--status-warning)]",
    alerta:      null,
  },
  {
    id:          "instalaciones" as const,
    label:       "Instalaciones (Elect. / Gas / Agua)",
    descripcion: "Electricidad, plomería, gas, climatización, sistemas especiales",
    pct:         0.65,
    mutual:      2.5,
    improductividad: 6.0,
    viaticoColacion: 3.0,
    color:       "border-[var(--status-info)] text-[var(--status-info)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--status-info)_12%,transparent)] text-[var(--status-info)]",
    alerta:      null,
  },
  {
    id:          "terminaciones" as const,
    label:       "Terminaciones",
    descripcion: "Pintura, pisos, cerámicos, puertas, ventanas, cielos rasos",
    pct:         0.62,
    mutual:      1.5,
    improductividad: 4.0,
    viaticoColacion: 2.5,
    color:       "border-[var(--status-success)] text-[var(--status-success)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)]",
    alerta:      null,
  },
  {
    id:          "subcontratos_esp" as const,
    label:       "Subcontratos Especializados",
    descripcion: "Ascensores, muro cortina, estructura metálica, domótica",
    pct:         0.60,
    mutual:      2.0,
    improductividad: 4.0,
    viaticoColacion: 3.0,
    color:       "border-[var(--primary)] text-[var(--primary)]",
    colorBadge:  "bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-[var(--primary)]",
    alerta:      null,
  },
  {
    id:          "personalizado" as const,
    label:       "Personalizado",
    descripcion: "Ingresa tu tasa real si conoces la cotización mutual y condiciones de faena",
    pct:         0.65,
    mutual:      2.0,
    improductividad: 5.0,
    viaticoColacion: 3.0,
    color:       "border-[var(--border-strong)] text-[var(--text-secondary)]",
    colorBadge:  "bg-[var(--bg-base)] text-[var(--text-secondary)]",
    alerta:      null,
  },
];

export type CategoriaObraId = typeof CATEGORIAS_OBRA[number]["id"];

interface Props {
  value: number;           // 0–1, ej. 0.65 = 65%
  onChange: (val: number) => void;
}

export default function LeyesSocialesWidget({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [mostrarDesglose, setMostrarDesglose] = useState(false);
  const [categoriaId, setCategoriaId] = useState<CategoriaObraId>("instalaciones");
  const [valorPersonalizado, setValorPersonalizado] = useState(
    Math.round(value * 100).toString()
  );

  const categoriaActual = CATEGORIAS_OBRA.find(c => c.id === categoriaId)!;

  const desglose = [
    ...COMPONENTES_FIJOS,
    {
      id: "mutual",
      nombre: "Mutual Seg. Ley 16.744 (Cot. Adicional D.S.67)",
      pct: categoriaActual.mutual,
      fuente: "Variable según riesgo empresa + actividad (0.93–3.4%)",
    },
    {
      id: "improduct",
      nombre: "Improductividad (Clima, Paralizaciones, Accidentes)",
      pct: categoriaActual.improductividad,
      fuente: "CChC 2024. Variable por exposición y zona geográfica",
    },
    {
      id: "viaticos",
      nombre: "Viáticos, Colación y Movilización",
      pct: categoriaActual.viaticoColacion,
      fuente: "CT Art. 41. Varía por obra, zona y convenio colectivo",
    },
  ];

  const totalDesglose = desglose.reduce((s, c) => s + c.pct, 0);

  const handleSelectCategoria = (cat: typeof CATEGORIAS_OBRA[number]) => {
    setCategoriaId(cat.id);
    if (cat.id !== "personalizado") {
      onChange(cat.pct);
      setValorPersonalizado(Math.round(cat.pct * 100).toString());
    }
    setOpen(false);
  };

  const handlePersonalizado = (v: string) => {
    setValorPersonalizado(v);
    const parsed = parseFloat(v);
    if (!isNaN(parsed) && parsed >= 40 && parsed <= 90) {
      onChange(parsed / 100);
    }
  };

  const BANDAS = [
    { min: 60, max: 62, color: "bg-[color-mix(in_srgb,var(--status-success)_40%,transparent)]", titulo: "TERM." },
    { min: 63, max: 66, color: "bg-[color-mix(in_srgb,var(--status-info)_40%,transparent)]",    titulo: "INST." },
    { min: 67, max: 70, color: "bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)]",   titulo: "ALBA." },
    { min: 71, max: 74, color: "bg-[var(--status-warning)]",  titulo: "O.GRS" },
    { min: 75, max: 90, color: "bg-[var(--status-error)]",     titulo: "CIVIL" },
  ];
  const pctActual = Math.round(value * 100);

  return (
    <div className="space-y-2">
      {/* Encabezado */}
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest font-mono flex items-center gap-1.5">
          Leyes Sociales (MO)
          <button
            type="button"
            onClick={() => setMostrarDesglose(!mostrarDesglose)}
            className="text-[var(--primary)] hover:text-[var(--text-primary)] transition-colors"
            title="Ver desglose de componentes"
          >
            <Info size={11} />
          </button>
        </label>
        <span className="font-mono font-black text-[13px] text-[var(--text-primary)]">
          {pctActual}%
        </span>
      </div>

      {/* Selector de categoría */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className={`w-full flex items-center justify-between px-3 py-2.5 border-2 text-[10px] font-bold font-mono uppercase tracking-widest transition-colors bg-[var(--bg-surface)] dark:bg-transparent hover:border-[var(--text-primary)] ${categoriaActual.color}`}
        >
          <span className="truncate pr-2">{categoriaActual.label}</span>
          <ChevronDown
            size={12}
            className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>

        {open && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] shadow-2xl z-50 max-h-72 overflow-y-auto">
            {CATEGORIAS_OBRA.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategoria(cat)}
                className="w-full text-left px-3 py-2.5 border-b border-[var(--border-subtle)] last:border-0 hover:bg-[var(--bg-elevated)] transition-colors flex items-start justify-between gap-2"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {categoriaId === cat.id && (
                      <Check size={10} className="text-[var(--primary)] shrink-0" />
                    )}
                    <p className={`text-[10px] font-black uppercase tracking-widest font-mono truncate ${cat.color}`}>
                      {cat.label}
                    </p>
                  </div>
                  <p className="text-[9.5px] text-[var(--text-muted)] font-mono mt-0.5 leading-tight line-clamp-1">
                    {cat.descripcion}
                  </p>
                </div>
                <span className={`text-[11px] font-black font-mono px-2 py-0.5 shrink-0 ${cat.colorBadge}`}>
                  {Math.round(cat.pct * 100)}%
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input personalizado */}
      {categoriaId === "personalizado" && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={40}
            max={90}
            step={0.5}
            value={valorPersonalizado}
            onChange={e => handlePersonalizado(e.target.value)}
            className="flex-1 bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-3 py-2 text-sm font-black font-mono text-center"
          />
          <span className="text-[10px] font-bold font-mono text-[var(--text-muted)] uppercase">%</span>
        </div>
      )}

      {/* Alerta de riesgo */}
      {categoriaActual.alerta && (
        <div className="flex items-start gap-2 p-2 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)]">
          <AlertTriangle size={11} className="text-[var(--status-error)] mt-0.5 shrink-0" />
          <p className="text-[9.5px] font-bold font-mono uppercase tracking-wide text-[var(--status-error)] leading-tight">
            {categoriaActual.alerta}
          </p>
        </div>
      )}

      {/* Desglose de componentes */}
      {mostrarDesglose && (
        <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-3">
          <div className="flex justify-between items-center gap-2 border-b-2 border-[var(--text-primary)] pb-2 mb-2">
            <p className="min-w-0 break-words text-[10px] font-black uppercase tracking-widest font-mono">
              Desglose · {categoriaActual.label}
            </p>
            <span className="shrink-0 font-mono font-black text-[var(--primary)] text-[11px]">
              Σ {totalDesglose.toFixed(1)}%
            </span>
          </div>

          <div className="space-y-1.5">
            {desglose.map(c => (
              <div key={c.id} className="flex justify-between items-start gap-2 text-[9.5px] font-mono">
                <div className="flex-1 min-w-0">
                  <p className="font-bold uppercase tracking-wider text-[var(--text-primary)] leading-tight">
                    {c.nombre}
                  </p>
                  <p className="text-[var(--text-muted)] leading-tight mt-0.5">{c.fuente}</p>
                </div>
                <span className="font-black text-[var(--text-primary)] shrink-0">
                  {c.pct === 0.0 ? "—" : `${c.pct.toFixed(1)}%`}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t-2 border-[var(--text-primary)] mt-2 pt-2 flex justify-between items-center">
            <p className="text-[9.5px] font-bold uppercase tracking-widest font-mono text-[var(--text-muted)]">
              Factor final aplicado
            </p>
            <span className="font-black font-mono text-[13px] text-[var(--primary)]">
              {pctActual}%
            </span>
          </div>

          <p className="text-[9.5px] font-mono text-[var(--text-muted)] leading-tight mt-2 pt-1.5 border-t border-[var(--border-subtle)]">
            Fuentes: CChC Manual Costos 2024 · ONDAC MO-2024 · Ley 16.744 D.S.67 · Ley 19.728 · CT Art.47/67
          </p>
        </div>
      )}

      {/* Barra de indicador de rango */}
      <div className="flex gap-0.5 h-1.5">
        {BANDAS.map(b => (
          <div
            key={b.titulo}
            title={b.titulo}
            className={`flex-1 rounded-sm transition-opacity ${b.color} ${
              pctActual >= b.min && pctActual <= b.max ? "opacity-100" : "opacity-20"
            }`}
          />
        ))}
      </div>
      <div className="flex justify-between text-[9.5px] font-mono text-[var(--text-muted)]">
        {BANDAS.map(b => <span key={b.titulo}>{b.titulo}</span>)}
      </div>
    </div>
  );
}

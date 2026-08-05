"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ChevronLeft, Box, Loader2, CheckCircle2, AlertTriangle, Save } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { IngenieriaRepository } from "@/lib/repositories/IngenieriaRepository";
import {
  MotorNCh433_2026,
  type InputNCh433,
  type ResultadoNCh433,
  type ZonaSismica,
  type SistemaEstructural,
} from "@/lib/engines/motor-nch433-2026";

// ── Datos de UI (solo etiquetas — la clasificación de suelo, R y las cotas
// las calcula el motor, no se duplican constantes normativas aquí) ──────────

const ZONAS: { value: ZonaSismica; label: string }[] = [
  { value: "Z1", label: "Zona 1 — Ao=0.20g" },
  { value: "Z2", label: "Zona 2 — Ao=0.30g" },
  { value: "Z3", label: "Zona 3 — Ao=0.40g" },
];

const SISTEMAS: { value: SistemaEstructural; label: string }[] = [
  { value: "hormigon_muros", label: "Muros de hormigón armado" },
  { value: "hormigon_porticos", label: "Pórticos de hormigón armado" },
  { value: "albanileria", label: "Albañilería confinada o reforzada" },
  { value: "acero", label: "Estructura de acero" },
  { value: "madera_ligero", label: "Madera liviana (plataforma)" },
  { value: "madera_clt", label: "Madera CLT (paneles masivos)" },
];

// Tabla 6.1 NCh433 — el propio motor advierte que Categorías III/IV exigen
// I=1.2; se refleja aquí la misma regla, no una constante nueva.
const CATEGORIAS: { value: string; label: string; importancia: number }[] = [
  { value: "I", label: "I — Menor (obras provisorias)", importancia: 1.0 },
  { value: "II", label: "II — Normal (habitacional)", importancia: 1.0 },
  { value: "III", label: "III — Importante (escuelas, recintos públicos)", importancia: 1.2 },
  { value: "IV", label: "IV — Esencial (hospitales, cuarteles)", importancia: 1.2 },
];

type FormState = {
  zona: ZonaSismica;
  vs30: string;
  sistema: SistemaEstructural;
  pisos: string;
  pesoW: string;
  categoria: string;
};

const DEFAULT_FORM: FormState = {
  zona: "Z2",
  vs30: "",
  sistema: "hormigon_muros",
  pisos: "",
  pesoW: "",
  categoria: "II",
};

export default function EstructuralPage() {
  const params = useParams();
  const id = params?.id as string;
  const { sesion } = useAuth();

  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [resultado, setResultado] = useState<ResultadoNCh433 | null>(null);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [ultimoGuardado, setUltimoGuardado] = useState<string | null>(null);

  useEffect(() => {
    if (!sesion?.organizationId || !id) return;
    IngenieriaRepository.cargarCalculo<{ input: FormState; resultado: ResultadoNCh433 }>(
      sesion.organizationId,
      id,
      "estructural",
    )
      .then((calc) => {
        if (calc?.data?.input) setForm(calc.data.input);
        if (calc?.data?.resultado) setResultado(calc.data.resultado);
        if (calc?.actualizadoEn) setUltimoGuardado(calc.actualizadoEn);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sesion?.organizationId, id]);

  const handleChange = (patch: Partial<FormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleCalcular = useCallback(async () => {
    const vs30_ms = Number(form.vs30);
    const pisos = Number(form.pisos);
    const peso_W_kN = Number(form.pesoW);

    if (!vs30_ms || vs30_ms <= 0) {
      toast.error("Ingresa un Vs30 válido (m/s).");
      return;
    }
    if (!pisos || pisos <= 0) {
      toast.error("Ingresa el número de pisos.");
      return;
    }
    if (!peso_W_kN || peso_W_kN <= 0) {
      toast.error("Ingresa el peso sísmico W (kN).");
      return;
    }
    if (!sesion?.organizationId || !id) {
      toast.error("No se encontró la organización o el proyecto.");
      return;
    }

    const categoria = CATEGORIAS.find((c) => c.value === form.categoria) ?? CATEGORIAS[1];
    const input: InputNCh433 = {
      vs30_ms,
      zona: form.zona,
      sistema: form.sistema,
      pisos,
      peso_W_kN,
      importancia_I: categoria.importancia,
    };

    const calc = MotorNCh433_2026.calcular(input);
    setResultado(calc);

    const resumen = `Suelo ${calc.claseSuelo} (Vs30=${vs30_ms} m/s) | Cs=${calc.Cs_usado.toFixed(3)} (${calc.gobernadoPor}) | V=${calc.cortante_base_V_kN.toFixed(1)} kN | Zona ${form.zona} | R=${calc.factor_R}`;

    setGuardando(true);
    try {
      await IngenieriaRepository.guardarCalculo(
        sesion.organizationId,
        id,
        "estructural",
        { input: form, resultado: calc },
        {
          estado: "calculado",
          resumen,
          normativa: "NCh433 Of.96 Mod.2009 (DS61/2011)",
          totalElementos: pisos,
          userId: sesion.uid,
        },
      );
      setUltimoGuardado(new Date().toISOString());
      toast.success("Análisis sísmico calculado y guardado.");
    } catch (e) {
      console.error("Error al guardar el análisis estructural:", e);
      toast.error("El cálculo se hizo pero no se pudo guardar. Reintenta.");
    } finally {
      setGuardando(false);
    }
  }, [form, sesion, id]);

  return (
    <div className="h-full flex flex-col bg-[var(--bg-base)]">
      {/* Header */}
      <div className="border-b border-[var(--border-default)] px-6 py-4 flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-surface)] shrink-0">
        <div className="flex items-center gap-4">
          <Link
            href={`/dashboard/proyectos/${id}/ingenieria`}
            className="p-2 hover:bg-[var(--bg-elevated)] rounded-md text-[var(--text-secondary)] transition-colors"
            title="Volver al Hub de Ingeniería"
          >
            <ChevronLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-[var(--text-primary)]">
                Ingeniería Estructural — Análisis Sísmico
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                NCh 433
              </span>
              {resultado && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                  <CheckCircle2 size={13} />
                  Calculado
                </span>
              )}
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Coeficiente sísmico y cortante basal (Ec. 6-2) — herramienta de prediseño, no reemplaza el modelo 3D definitivo.
            </p>
          </div>
        </div>
        <button
          onClick={handleCalcular}
          disabled={guardando || loading}
          type="button"
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg transition-all shadow-sm bg-[var(--primary)] hover:opacity-90 disabled:opacity-50"
        >
          {guardando ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Guardando...
            </>
          ) : (
            <>
              <Save size={16} /> Calcular y Guardar
            </>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-5xl mx-auto flex flex-col gap-6">
          {/* Formulario */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 shadow-sm flex items-start gap-6"
          >
            <div className="w-12 h-12 bg-indigo-500/10 text-indigo-500 rounded-lg flex items-center justify-center shrink-0">
              <Box size={24} />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">
                Parámetros del edificio
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <Field label="Zona Sísmica">
                  <select
                    value={form.zona}
                    onChange={(e) => handleChange({ zona: e.target.value as ZonaSismica })}
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  >
                    {ZONAS.map((z) => (
                      <option key={z.value} value={z.value}>{z.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Vs30 (m/s)">
                  <input
                    type="number"
                    min={0}
                    value={form.vs30}
                    onChange={(e) => handleChange({ vs30: e.target.value })}
                    placeholder="ej. 400"
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </Field>
                <Field label="Sistema Estructural">
                  <select
                    value={form.sistema}
                    onChange={(e) => handleChange({ sistema: e.target.value as SistemaEstructural })}
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  >
                    {SISTEMAS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="N° de Pisos">
                  <input
                    type="number"
                    min={1}
                    value={form.pisos}
                    onChange={(e) => handleChange({ pisos: e.target.value })}
                    placeholder="ej. 5"
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </Field>
                <Field label="Peso Sísmico W (kN)">
                  <input
                    type="number"
                    min={0}
                    value={form.pesoW}
                    onChange={(e) => handleChange({ pesoW: e.target.value })}
                    placeholder="ej. 12000"
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  />
                </Field>
                <Field label="Categoría del Edificio">
                  <select
                    value={form.categoria}
                    onChange={(e) => handleChange({ categoria: e.target.value })}
                    className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                  >
                    {CATEGORIAS.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
          </motion.div>

          {/* Resultado */}
          {resultado && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-6 shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">Resultado</h2>
                {ultimoGuardado && (
                  <span className="text-[11px] text-[var(--text-muted)] font-mono">
                    Guardado {new Date(ultimoGuardado).toLocaleString("es-CL")}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                <Metric label="Clase de Suelo" value={resultado.claseSuelo} />
                <Metric label="Coef. Sísmico Cs" value={resultado.Cs_usado.toFixed(4)} sub={resultado.gobernadoPor} />
                <Metric label="Cortante Basal V" value={`${resultado.cortante_base_V_kN.toFixed(1)} kN`} />
                <Metric label="Factor R" value={resultado.factor_R.toString()} sub={resultado.descripcion_sistema} />
              </div>
              <p className="text-xs text-[var(--text-muted)] mb-3">{resultado.descripcion_suelo}</p>
              {resultado.advertencias.length > 0 && (
                <div className="flex flex-col gap-2">
                  {resultado.advertencias.map((a, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs text-amber-600 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5"
                    >
                      <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[var(--text-muted)] uppercase mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg p-3">
      <div className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">
        {label}
      </div>
      <div className="text-lg font-bold text-[var(--text-primary)] font-mono">{value}</div>
      {sub && <div className="text-[10px] text-[var(--text-muted)] mt-0.5">{sub}</div>}
    </div>
  );
}

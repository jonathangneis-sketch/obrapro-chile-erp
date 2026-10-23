"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Box, Loader2, CheckCircle2, AlertTriangle, Save } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { useAuth } from "@/contexts/AuthContext";
import { IngenieriaRepository } from "@/lib/repositories/IngenieriaRepository";
import {
  MotorNCh433_2026,
  type InputNCh433,
  type ResultadoNCh433,
  type ZonaSismica,
  type SistemaEstructural,
} from "@/lib/engines/motor-nch433-2026";
import {
  StructuralEngine,
  type LosaResult,
  type VigaResult,
  type PilarResult,
  type ZapataResult,
  type ApoyoElemento,
} from "@/lib/engines/structural";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  ESTUDIO_GEOTECNICO_VACIO,
  resolverTensionAdmisibleInforme,
  type EstudioGeotecnicoInput,
} from "@/lib/domain/soil/estudioGeotecnico";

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
  {
    value: "III",
    label: "III — Importante (escuelas, recintos públicos)",
    importancia: 1.2,
  },
  {
    value: "IV",
    label: "IV — Esencial (hospitales, cuarteles)",
    importancia: 1.2,
  },
];

type FormState = {
  zona: ZonaSismica | "";
  zonaConfirmada: boolean;
  vs30: string;
  sistema: SistemaEstructural;
  pisos: string;
  pesoW: string;
  categoria: string;
};

const DEFAULT_FORM: FormState = {
  zona: "",
  zonaConfirmada: false,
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
    IngenieriaRepository.cargarCalculo<{
      input: FormState;
      resultado: ResultadoNCh433;
    }>(sesion.organizationId, id, "estructural")
      .then((calc) => {
        if (calc?.data?.input) {
          const inputCargado = { ...DEFAULT_FORM, ...calc.data.input };
          setForm(inputCargado);
          setResultado(
            inputCargado.zonaConfirmada ? (calc.data.resultado ?? null) : null,
          );
        } else if (calc?.data?.resultado) {
          setResultado(null);
        }
        if (calc?.actualizadoEn) setUltimoGuardado(calc.actualizadoEn);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [sesion?.organizationId, id]);

  const handleChange = (patch: Partial<FormState>) =>
    setForm((prev) => ({ ...prev, ...patch }));

  const handleCalcular = useCallback(async () => {
    if (!form.zona || !form.zonaConfirmada) {
      toast.error(
        "Selecciona y confirma la zona sísmica según el emplazamiento y la fuente oficial.",
      );
      return;
    }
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

    const categoria =
      CATEGORIAS.find((c) => c.value === form.categoria) ?? CATEGORIAS[1];
    const input: InputNCh433 = {
      vs30_ms,
      zona: form.zona as ZonaSismica,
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
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Obra"
        icono={Box}
        titulo="Ingeniería estructural — análisis sísmico"
        descripcion="Coeficiente sísmico y cortante basal (Ec. 6-2) — herramienta de prediseño, no reemplaza el modelo 3D definitivo."
        acciones={
          <button
            onClick={handleCalcular}
            disabled={guardando || loading}
            type="button"
            className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[var(--bg-surface)] rounded-lg transition-all shadow-sm bg-[var(--primary)] hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden />{" "}
                Guardando...
              </>
            ) : (
              <>
                <Save size={16} aria-hidden /> Calcular y Guardar
              </>
            )}
          </button>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] border border-[color-mix(in_srgb,var(--primary)_20%,transparent)]">
            NCh433 Of.96 Mod.2009 (DS61/2011)
          </span>
          {resultado && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]">
              <CheckCircle2 size={13} aria-hidden />
              Calculado
            </span>
          )}
        </div>
      </EncabezadoPagina>

      <div className="flex flex-col gap-6">
        {/*
            Aviso de alcance (Parte F). Lo que sale de esta pantalla es
            PRE-DIMENSIONAMIENTO de referencia: el motor implementa la
            NCh433.Of1996 Mod.2009 (DS61/2011) de forma simplificada —el
            período fundamental T* es una estimación empírica, no un análisis
            modal— y el proyecto ejecutivo lo firma un ingeniero civil
            estructural. DS N°10/2018 y LGUC Art. 17 lo exigen; no es una
            formalidad de la interfaz.
          */}
        <B2BPanel marcas className="p-4 @xl:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle
              size={18}
              aria-hidden
              className="shrink-0 mt-0.5"
              style={{ color: "var(--status-warning)" }}
            />
            <div className="flex flex-col gap-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-[12px] font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Pre-dimensionamiento de referencia — no es el proyecto
                  ejecutivo
                </span>
                <B2BBadge tono="alerta">Requiere firma profesional</B2BBadge>
              </div>
              <p
                className="text-[12px] leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Los resultados de esta pantalla (coeficiente sísmico, cortante
                basal, espesores y armaduras de referencia) provienen de
                cálculos simplificados: el período fundamental T* es una
                estimación empírica y no un análisis modal, como exige el Art.
                6.2.4 de la norma. El proyecto ejecutivo lo calcula y lo firma
                un ingeniero civil estructural habilitado (DS N°10/2018 y LGUC
                Art. 17). No usar estos valores para emitir planos ni para
                declarar una instalación.
              </p>
            </div>
          </div>
        </B2BPanel>

        <B2BPanel className="p-4">
          <p
            className="text-[12px] leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            La zona sísmica no se asigna automáticamente por región o comuna en
            esta herramienta. Confírmala para el emplazamiento con la cláusula
            4.1 de NCh 433.Of.1996 Mod.2009 y su fuente oficial; sin esa
            selección el motor no calcula.
          </p>
        </B2BPanel>

        {/* Formulario */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @xl:p-6 shadow-sm flex items-start gap-6"
        >
          <div className="w-12 h-12 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)] rounded-lg hidden @xl:flex items-center justify-center shrink-0">
            <Box size={24} />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">
              Parámetros del edificio
            </h2>
            <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-5">
              <Field label="Zona Sísmica">
                <select
                  value={form.zona}
                  onChange={(e) =>
                    handleChange({
                      zona: e.target.value as FormState["zona"],
                      zonaConfirmada: e.target.value !== "",
                    })
                  }
                  className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                >
                  <option value="">Selecciona la zona del emplazamiento</option>
                  {ZONAS.map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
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
                  onChange={(e) =>
                    handleChange({
                      sistema: e.target.value as SistemaEstructural,
                    })
                  }
                  className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                >
                  {SISTEMAS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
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
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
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
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @xl:p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Resultado
              </h2>
              {ultimoGuardado && (
                <span className="text-[11px] text-[var(--text-muted)] font-mono">
                  Guardado {new Date(ultimoGuardado).toLocaleString("es-CL")}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-4 mb-4">
              <Metric label="Clase de Suelo" value={resultado.claseSuelo} />
              <Metric
                label="Coef. Sísmico Cs"
                value={resultado.Cs_usado.toFixed(4)}
                sub={resultado.gobernadoPor}
              />
              <Metric
                label="Cortante Basal V"
                value={`${resultado.cortante_base_V_kN.toFixed(1)} kN`}
              />
              <Metric
                label="Factor R"
                value={resultado.factor_R.toString()}
                sub={resultado.descripcion_sistema}
              />
            </div>
            <p className="text-xs text-[var(--text-muted)] mb-3">
              {resultado.descripcion_suelo}
            </p>
            {resultado.advertencias.length > 0 && (
              <div className="flex flex-col gap-2">
                {resultado.advertencias.map((a, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-xs text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] rounded-lg p-2.5"
                  >
                    <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                    <span>{a}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        <PredimensionamientoPanel projectId={id || null} />
      </div>
    </div>
  );
}

// ── Predimensionamiento de elementos (P1, ago-2026) ─────────────────────────
// StructuralEngine.calcLosa/calcViga/calcPilar/calcZapata (src/lib/engines/
// structural.ts) eran motores reales y probados sin ningún consumidor. Son
// cálculos de apoyo puntuales (no un "estado del módulo" como el análisis
// sísmico de arriba), así que no se persisten a Firestore — mismo criterio
// que los cálculos rápidos de suelos/topografía.

const APOYOS: ReadonlyArray<readonly [ApoyoElemento, string]> = [
  ["simple", "Simplemente apoyado"],
  ["extremo", "Tramo extremo continuo"],
  ["interior", "Tramo interior continuo"],
  ["voladizo", "Voladizo"],
];

function PredimensionamientoPanel({ projectId }: { projectId: string | null }) {
  const [tipo, setTipo] = useState<"losa" | "viga" | "pilar" | "zapata">(
    "losa",
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @xl:p-6 shadow-sm"
    >
      <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
        Predimensionamiento de Elementos
      </h2>
      <p className="text-xs text-[var(--text-muted)] mb-4">
        Prediseño de referencia con bases de ACI 318 (NCh 430 / DS 60) y cargas
        mayoradas, con peso propio incluido — confronte con NCh 430 y el
        análisis sísmico; no reemplaza el cálculo estructural definitivo con
        firma de Ingeniero Civil habilitado.
      </p>
      <div className="flex gap-2 mb-5 flex-wrap">
        {(
          [
            ["losa", "Losa"],
            ["viga", "Viga"],
            ["pilar", "Pilar"],
            ["zapata", "Zapata"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTipo(value)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
              tipo === value
                ? "bg-[var(--primary)] text-[var(--bg-surface)] border-[var(--primary)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tipo === "losa" && <CalcLosa />}
      {tipo === "viga" && <CalcViga />}
      {tipo === "pilar" && <CalcPilar />}
      {tipo === "zapata" && <CalcZapata projectId={projectId} />}
    </motion.div>
  );
}

function CalcLosa() {
  const [luce, setLuce] = useState("");
  const [w, setW] = useState("");
  const [viva, setViva] = useState("");
  const [apoyo, setApoyo] = useState<ApoyoElemento>("simple");
  const [r, setR] = useState<LosaResult | null>(null);
  const calcular = () => {
    if (!Number(luce) || !Number(w)) return;
    setR(
      StructuralEngine.calcLosa(Number(luce), Number(w), {
        apoyo,
        cargaVivaKNm2:
          viva !== "" && Number(viva) >= 0 ? Number(viva) : undefined,
      }),
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
        <Field label="Luz libre (m)">
          <input
            type="number"
            min={0}
            value={luce}
            onChange={(e) => setLuce(e.target.value)}
            placeholder="ej. 4.5"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Carga de servicio w, sin peso propio (kN/m²)">
          <input
            type="number"
            min={0}
            value={w}
            onChange={(e) => setW(e.target.value)}
            placeholder="ej. 5"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="De la cual, sobrecarga de uso (kN/m²) — opcional">
          <input
            type="number"
            min={0}
            value={viva}
            onChange={(e) => setViva(e.target.value)}
            placeholder="si se omite: 30 %"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Condición de apoyo">
          <select
            value={apoyo}
            onChange={(e) => setApoyo(e.target.value as ApoyoElemento)}
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          >
            {APOYOS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <button
        onClick={calcular}
        type="button"
        className="self-start px-4 py-2 rounded-lg text-sm font-semibold text-[var(--bg-surface)] bg-[var(--primary)] hover:opacity-90"
      >
        Calcular
      </button>
      {r && (
        <>
          <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-3">
            <Metric
              label="Espesor adoptado"
              value={`${r.espesorMinMm} mm`}
              sub={`tabla ACI: ${r.espesorTablaMm} mm`}
            />
            <Metric
              label="Flecha (largo plazo)"
              value={`${r.flechaCalculadaMm} mm`}
              sub={`${r.cumpleFlechaMin ? "cumple" : "no cumple"} · máx. ${r.flechaMaxMm} mm`}
            />
            <Metric
              label="Momento último Mu"
              value={`${r.momentoKNm} kN·m/m`}
              sub={
                r.momentoNegativoKNm
                  ? `negativo ${r.momentoNegativoKNm}`
                  : undefined
              }
            />
            <Metric
              label="Cortante último Vu"
              value={`${r.cortanteKN} kN/m`}
              sub={`φVc ${r.phiVcKN} · ${r.cumpleCorte ? "cumple" : "no cumple"}`}
            />
            <Metric
              label="Armadura (+)"
              value={`${r.armaduraPositiva_cm2m} cm²/m`}
            />
            {r.armaduraNegativa_cm2m > 0 ? (
              <Metric
                label="Armadura (−)"
                value={`${r.armaduraNegativa_cm2m} cm²/m`}
              />
            ) : null}
          </div>
          <ObservacionesList items={r.observaciones} />
        </>
      )}
    </div>
  );
}

function CalcViga() {
  const [luce, setLuce] = useState("");
  const [w, setW] = useState("");
  const [viva, setViva] = useState("");
  const [apoyo, setApoyo] = useState<ApoyoElemento>("simple");
  const [r, setR] = useState<VigaResult | null>(null);
  const calcular = () => {
    if (!Number(luce) || !Number(w)) return;
    setR(
      StructuralEngine.calcViga(Number(luce), Number(w), {
        apoyo,
        cargaVivaKNm:
          viva !== "" && Number(viva) >= 0 ? Number(viva) : undefined,
      }),
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
        <Field label="Luz libre (m)">
          <input
            type="number"
            min={0}
            value={luce}
            onChange={(e) => setLuce(e.target.value)}
            placeholder="ej. 6"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Carga de servicio w, sin peso propio (kN/m)">
          <input
            type="number"
            min={0}
            value={w}
            onChange={(e) => setW(e.target.value)}
            placeholder="ej. 15"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="De la cual, sobrecarga de uso (kN/m) — opcional">
          <input
            type="number"
            min={0}
            value={viva}
            onChange={(e) => setViva(e.target.value)}
            placeholder="si se omite: 30 %"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Condición de apoyo">
          <select
            value={apoyo}
            onChange={(e) => setApoyo(e.target.value as ApoyoElemento)}
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          >
            {APOYOS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <button
        onClick={calcular}
        type="button"
        className="self-start px-4 py-2 rounded-lg text-sm font-semibold text-[var(--bg-surface)] bg-[var(--primary)] hover:opacity-90"
      >
        Calcular
      </button>
      {r && (
        <>
          <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-3">
            <Metric
              label="Sección adoptada"
              value={`${r.baseRecomMm} × ${r.alturaMinMm} mm`}
              sub={`altura de tabla ACI: ${r.alturaTablaMm} mm`}
            />
            <Metric
              label="Momento último Mu"
              value={`${r.momentoKNm} kN·m`}
              sub={
                r.momentoNegativoKNm
                  ? `negativo ${r.momentoNegativoKNm}`
                  : undefined
              }
            />
            <Metric
              label="Armadura (+)"
              value={`${r.armaduraPositiva_cm2} cm²`}
            />
            {r.armaduraNeg_cm2 > 0 ? (
              <Metric label="Armadura (−)" value={`${r.armaduraNeg_cm2} cm²`} />
            ) : null}
            <Metric
              label="Cortante Vu"
              value={`${r.cortanteKN} kN`}
              sub={`φVc ${r.phiVcKN} · ${r.cumpleCorte ? "cumple" : "no cumple"}`}
            />
            <Metric
              label="Estribos φ10"
              value={`@ ${r.separacionEstribosMm} mm`}
            />
            <Metric
              label="Flecha (largo plazo)"
              value={`${r.flechaCalculadaMm} mm`}
              sub={`${r.cumpleFlecha ? "cumple" : "no cumple"} · máx. ${r.flechaMaxMm} mm`}
            />
          </div>
          <ObservacionesList items={r.observaciones} />
        </>
      )}
    </div>
  );
}

function CalcPilar() {
  const [largo, setLargo] = useState("");
  const [ancho, setAncho] = useState("");
  const [alto, setAlto] = useState("");
  const [p, setP] = useState("");
  const [r, setR] = useState<PilarResult | null>(null);
  const calcular = () => {
    if (!Number(largo) || !Number(ancho) || !Number(alto) || !Number(p)) return;
    setR(
      StructuralEngine.calcPilar(
        Number(largo),
        Number(ancho),
        Number(alto),
        Number(p),
      ),
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-4">
        <Field label="Largo sección (cm)">
          <input
            type="number"
            min={0}
            value={largo}
            onChange={(e) => setLargo(e.target.value)}
            placeholder="30"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Ancho sección (cm)">
          <input
            type="number"
            min={0}
            value={ancho}
            onChange={(e) => setAncho(e.target.value)}
            placeholder="30"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Altura libre (m)">
          <input
            type="number"
            min={0}
            value={alto}
            onChange={(e) => setAlto(e.target.value)}
            placeholder="2.8"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <Field label="Carga axial de servicio P (kN)">
          <input
            type="number"
            min={0}
            value={p}
            onChange={(e) => setP(e.target.value)}
            placeholder="800"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
      </div>
      <button
        onClick={calcular}
        type="button"
        className="self-start px-4 py-2 rounded-lg text-sm font-semibold text-[var(--bg-surface)] bg-[var(--primary)] hover:opacity-90"
      >
        Calcular
      </button>
      {r && (
        <>
          <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-3">
            <Metric
              label="Esbeltez λ"
              value={r.esbeltez.toString()}
              sub={r.cumpleEsbeltez ? "cumple" : "no cumple"}
            />
            <Metric
              label="Carga crítica Pc"
              value={`${r.cargaCriticaEulerKN} kN`}
              sub="rigidez efectiva 0,4·Ec·Ig/(1+βdns)"
            />
            <Metric
              label="Acero requerido"
              value={`${r.pAreaMinCm2} cm²`}
              sub={`ρ = ${(r.cuantia * 100).toFixed(1)} % · ${r.cumpleResistencia ? "cumple" : "excede 6 %"}`}
            />
          </div>
          <ObservacionesList items={r.observaciones} />
        </>
      )}
    </div>
  );
}

function CalcZapata({ projectId }: { projectId: string | null }) {
  const [p, setP] = useState("");
  const [r, setR] = useState<ZapataResult | null>(null);
  const { estado, cargando } = useEstadoHerramienta<EstudioGeotecnicoInput>(
    projectId,
    "mecanica-suelos",
    ESTUDIO_GEOTECNICO_VACIO,
  );
  const sigmaAdm = resolverTensionAdmisibleInforme(estado);

  useEffect(() => {
    setR(null);
  }, [sigmaAdm]);

  const calcular = () => {
    if (!Number(p) || sigmaAdm === null) return;
    setR(StructuralEngine.calcZapata(Number(p), sigmaAdm));
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
        <Field label="Carga P (kN)">
          <input
            type="number"
            min={0}
            value={p}
            onChange={(e) => setP(e.target.value)}
            placeholder="800"
            className="w-full text-sm border border-[var(--border-default)] rounded-md p-2 bg-[var(--bg-base)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
          />
        </Field>
        <div className="flex flex-col justify-center gap-1 border border-[var(--border-default)] bg-[var(--bg-base)] p-3">
          <span
            className="text-xs font-semibold"
            style={{ color: "var(--text-secondary)" }}
          >
            Tensión admisible de estudio (kN/m²)
          </span>
          {sigmaAdm !== null ? (
            <>
              <strong
                className="font-mono text-base"
                style={{ color: "var(--text-primary)" }}
              >
                {sigmaAdm}
              </strong>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                {estado.referenciaInforme} · {estado.fechaInforme} ·{" "}
                {estado.profesionalResponsable}
              </span>
            </>
          ) : (
            <span
              role="status"
              className="text-xs"
              style={{ color: "var(--status-warning)" }}
            >
              {cargando
                ? "Cargando estudio…"
                : "Verificar: registra el valor y su fuente en Mecánica de Suelos."}
            </span>
          )}
        </div>
      </div>
      <button
        onClick={calcular}
        disabled={sigmaAdm === null || cargando}
        type="button"
        className="self-start px-4 py-2 rounded-lg text-sm font-semibold text-[var(--bg-surface)] bg-[var(--primary)] hover:opacity-90 disabled:opacity-50"
      >
        Calcular
      </button>
      {r && (
        <>
          <div className="grid grid-cols-1 @sm:grid-cols-2 @3xl:grid-cols-4 gap-3">
            <Metric
              label="Área mín."
              value={`${r.areaMinM2} m²`}
              sub={`presión ${r.presionSueloKNm2} kN/m²`}
            />
            <Metric label="Lado" value={`${r.ladoMm} mm`} />
            <Metric
              label="Altura total"
              value={`${r.alturaMinMm} mm`}
              sub={`d = ${r.dUtilMm} mm`}
            />
            <Metric
              label="Armadura por dirección"
              value={`${r.armaduraPorDireccion_cm2} cm²`}
              sub={
                r.cumpleCorte && r.cumplePunzonamiento
                  ? "corte y punzonamiento cumplen"
                  : "NO cumple corte/punzonamiento"
              }
            />
          </div>
          <ObservacionesList items={r.observaciones} />
        </>
      )}
    </div>
  );
}

function ObservacionesList({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {items.map((a, i) => (
        <div
          key={i}
          className="flex items-start gap-2 text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg p-2.5"
        >
          <AlertTriangle size={13} className="shrink-0 mt-0.5" />
          <span>{a}</span>
        </div>
      ))}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[var(--text-muted)] uppercase mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function Metric({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="min-w-0 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg p-3">
      <div className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wide mb-1">
        {label}
      </div>
      <div className="text-lg font-bold text-[var(--text-primary)] font-mono break-words">
        {value}
      </div>
      {sub && (
        <div className="text-[10px] text-[var(--text-muted)] mt-0.5 break-words">
          {sub}
        </div>
      )}
    </div>
  );
}

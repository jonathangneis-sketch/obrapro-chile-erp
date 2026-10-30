"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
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

export default function PredimensionamientoPanel({
  projectId,
  onCalculo,
}: {
  projectId: string | null;
  /** Avisa al flujo que se predimensionó un elemento (losa, viga, pilar o zapata). */
  onCalculo?: (tipo: "losa" | "viga" | "pilar" | "zapata") => void;
}) {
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
      {tipo === "losa" && <CalcLosa onCalculo={() => onCalculo?.("losa")} />}
      {tipo === "viga" && <CalcViga onCalculo={() => onCalculo?.("viga")} />}
      {tipo === "pilar" && <CalcPilar onCalculo={() => onCalculo?.("pilar")} />}
      {tipo === "zapata" && <CalcZapata projectId={projectId} onCalculo={() => onCalculo?.("zapata")} />}
    </motion.div>
  );
}

function CalcLosa({ onCalculo }: { onCalculo?: () => void }) {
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
    onCalculo?.();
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

function CalcViga({ onCalculo }: { onCalculo?: () => void }) {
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
    onCalculo?.();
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

function CalcPilar({ onCalculo }: { onCalculo?: () => void }) {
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
    onCalculo?.();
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

function CalcZapata({
  projectId,
  onCalculo,
}: {
  projectId: string | null;
  onCalculo?: () => void;
}) {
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
    onCalculo?.();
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

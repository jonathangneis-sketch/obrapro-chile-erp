"use client";

/**
 * Cuadro de cargas en el formato de las figuras 18.4.1 a 18.4.4 (Anexo 18.4,
 * RIC N°18). Las filas las arma la función pura `cuadroCargasAnexo184`; esta
 * vista solo las dibuja. En pantallas angostas la tabla se desplaza dentro de
 * su panel, sin desplazar la página.
 */

import { motion } from "framer-motion";
import { useMemo } from "react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { TableroAuditResult } from "@/lib/engines/electric";
import {
  cuadroCargasAnexo184,
  TITULO_FIGURA,
  type FiguraAnexo184,
  type FilaAnexo184,
} from "@/lib/electrico/cuadroAnexo184";

const n = (v: number, d = 0) =>
  v.toLocaleString("es-CL", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

const TH =
  "border-b border-[var(--border-default)] px-2 py-2 text-left font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]";
const TD =
  "border-b border-[var(--border-subtle)] px-2 py-2 font-mono text-[11px] tabular-nums text-[var(--text-primary)]";

function Tabla({
  figura,
  filas,
}: {
  figura: FiguraAnexo184;
  filas: FilaAnexo184[];
}) {
  if (filas.length === 0) return null;
  const fuerza = figura === "18.4.2";
  return (
    <B2BPanel className="overflow-hidden">
      <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
        {TITULO_FIGURA[figura]} · Figura {figura}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr>
              <th className={TH}>Cto</th>
              <th className={TH}>Ubicación</th>
              {fuerza ? (
                <>
                  <th className={TH}>HP</th>
                  <th className={TH}>In (A)</th>
                  <th className={TH}>Partida</th>
                </>
              ) : (
                <>
                  <th className={TH}>Port.</th>
                  <th className={TH}>Ench.</th>
                  <th className={TH}>Otros</th>
                  <th className={TH}>Total</th>
                </>
              )}
              <th className={TH}>Potencia (W)</th>
              <th className={TH}>Tensión</th>
              <th className={TH}>Diferencial</th>
              <th className={TH}>Disyuntor</th>
              <th className={TH}>Conductor</th>
              <th className={TH}>Ducto</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.numero}>
                <td className={TD}>{f.numero}</td>
                <td className={`${TD} font-sans`}>{f.nombre}</td>
                {fuerza ? (
                  <>
                    <td className={TD}>{f.motorHp ?? "—"}</td>
                    <td className={TD}>{f.motorIn ?? "—"}</td>
                    <td className={TD}>{f.partida ?? "—"}</td>
                  </>
                ) : (
                  <>
                    <td className={TD}>{f.centrosPortalampara}</td>
                    <td className={TD}>{f.centrosEnchufe}</td>
                    <td className={TD}>{f.centrosOtros}</td>
                    <td className={TD}>{f.centrosTotal}</td>
                  </>
                )}
                <td className={TD}>{n(f.potenciaW)}</td>
                <td className={TD}>
                  {f.tensionV} V {f.fases === 3 ? "3F" : "1F"}
                </td>
                <td className={TD}>{f.diferencial ?? "Sin registro"}</td>
                <td className={TD}>{f.disyuntor}</td>
                <td className={TD}>
                  {n(f.seccionMm2, 1)} mm² {f.conductorTipo}
                </td>
                <td className={TD}>
                  {f.ductoMm === null ? "Verificar" : `PVC Ø ${f.ductoMm}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </B2BPanel>
  );
}

export default function CuadroCargasAnexo184({
  audit,
}: {
  audit: TableroAuditResult | null;
}) {
  const cuadro = useMemo(
    () => (audit ? cuadroCargasAnexo184(audit) : null),
    [audit],
  );
  if (!cuadro || audit?.computedTablero.circuits.length === 0) {
    return (
      <B2BPanel relleno="normal" vacio className="text-sm text-[var(--text-secondary)]">
        Sin circuitos completos para armar el cuadro del Anexo 18.4.
      </B2BPanel>
    );
  }
  const r = cuadro.resumen;
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="grid gap-4"
    >
      <Tabla figura="18.4.1" filas={cuadro.alumbrado} />
      <Tabla figura="18.4.2" filas={cuadro.fuerza} />
      <Tabla figura="18.4.3" filas={cuadro.climatizacion} />
      <B2BPanel className="overflow-hidden">
        <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Cuadro resumen de cargas · Figura 18.4.4
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse">
            <thead>
              <tr>
                <th className={TH}>Tipo de carga</th>
                <th className={TH}>Circuitos</th>
                <th className={TH}>Potencia instalada (W)</th>
              </tr>
            </thead>
            <tbody>
              {r.porFigura
                .filter((x) => x.circuitos > 0)
                .map((x) => (
                  <tr key={x.figura}>
                    <td className={`${TD} font-sans`}>{x.titulo}</td>
                    <td className={TD}>{x.circuitos}</td>
                    <td className={TD}>{n(x.potenciaInstaladaW)}</td>
                  </tr>
                ))}
              <tr>
                <td className={`${TD} font-sans font-bold`}>
                  Total instalado / demanda máxima (RIC N°03 Tabla N°3.1)
                </td>
                <td className={TD}>
                  {r.porFigura.reduce((s, x) => s + x.circuitos, 0)}
                </td>
                <td className={TD}>
                  {n(r.potenciaInstaladaW)} / {n(r.potenciaDemandadaW)} ·{" "}
                  {n(r.corrienteTotalA, 1)} A
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </B2BPanel>
      <p className="text-xs text-[var(--text-muted)]">
        La figura 18.4.5 (alimentadores) sale del cálculo del alimentador. Curva
        y poder de ruptura de cada protección se especifican en el plano.
      </p>
    </motion.div>
  );
}

"use client";

import { useMemo, useState } from "react";
import { formatCLP } from "@/lib/formato";
import { B2BBadge, B2BButton, B2BInput, B2BSelect } from "@/components/b2b";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { costoDirectoDePartidas, costoPropioDesde } from "@/lib/domain/licitaciones/estudio";
import type { EstudioOferta } from "@/lib/stores/useLicitacionesStore";

interface Props {
  origen: EstudioOferta["costoOrigen"];
  onAplicar: (costoPropio: number, origen: NonNullable<EstudioOferta["costoOrigen"]>) => void;
}

const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

/** Calcula el costo propio de la oferta desde el presupuesto de un proyecto de la empresa. */
export default function CostoDesdePresupuesto({ origen, onAplicar }: Props) {
  const { proyectos, loading: cargandoProyectos } = useProyectosOrg();
  const [proyectoId, setProyectoId] = useState(origen?.proyectoId ?? "");
  const [gg, setGg] = useState(origen ? String(origen.ggPct) : "");
  const [imp, setImp] = useState(origen ? String(origen.imprevistosPct) : "");
  const { partidas, loading, error } = usePartidasProyecto(proyectoId || null);

  const cd = useMemo(() => costoDirectoDePartidas(partidas), [partidas]);
  const calculo = useMemo(
    () => (num(gg) === undefined || num(imp) === undefined ? null : costoPropioDesde(cd.costoDirecto, num(gg)!, num(imp)!)),
    [cd.costoDirecto, gg, imp],
  );

  return (
    <div className="space-y-2">
      <h5 className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Traer el costo desde un presupuesto</h5>
      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-3">
        <label className="grid gap-1 text-xs font-semibold text-[var(--text-primary)]">
          Presupuesto del proyecto
          <B2BSelect value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} disabled={cargandoProyectos}>
            <option value="">{proyectos.length === 0 ? "Sin proyectos" : "Elegir…"}</option>
            {proyectos.map((p) => (<option key={p.id} value={p.id}>{p.nombre}</option>))}
          </B2BSelect>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--text-primary)]">
          Gastos generales, % del costo directo
          <B2BInput inputMode="decimal" value={gg} onChange={(e) => setGg(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-[var(--text-primary)]">
          Imprevistos, % del costo directo
          <B2BInput inputMode="decimal" value={imp} onChange={(e) => setImp(e.target.value)} />
        </label>
      </div>
      {proyectoId && (
        <p className="text-xs text-[var(--text-muted)]">
          {loading
            ? "Leyendo partidas…"
            : error
              ? "No se pudieron leer las partidas de ese proyecto."
              : cd.partidas === 0
                ? "Ese proyecto no tiene partidas en su presupuesto."
                : `${cd.partidas} partidas · costo directo ${formatCLP(cd.costoDirecto)}${cd.invalidas > 0 ? ` · ${cd.invalidas} con monto inválido, excluidas` : ""}`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <B2BButton
          variant="outline"
          tamano="sm"
          disabled={!calculo?.costoPropio}
          onClick={() =>
            calculo?.costoPropio &&
            onAplicar(calculo.costoPropio, {
              proyectoId,
              costoDirecto: cd.costoDirecto,
              ggPct: num(gg)!,
              imprevistosPct: num(imp)!,
              partidas: cd.partidas,
              calculadoEn: new Date().toISOString(),
            })
          }
        >
          {calculo?.costoPropio ? `Usar ${formatCLP(calculo.costoPropio)} como costo propio` : "Usar como costo propio"}
        </B2BButton>
        {calculo?.error === "PORCENTAJE_INVALIDO" && <B2BBadge tono="alerta">Los porcentajes deben estar entre 0 y 100.</B2BBadge>}
        {origen && (
          <span className="text-xs text-[var(--text-muted)]">
            Último cálculo: costo directo {formatCLP(origen.costoDirecto)} + GG {origen.ggPct} % + imprevistos {origen.imprevistosPct} %.
          </span>
        )}
      </div>
      <p className="text-xs text-[var(--text-muted)]">No incluye utilidad. Los porcentajes no vienen precargados: dependen de tu empresa y de las bases.</p>
    </div>
  );
}

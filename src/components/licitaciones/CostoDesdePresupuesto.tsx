"use client";

import { useEffect, useMemo, useState } from "react";
import { formatCLP } from "@/lib/formato";
import { B2BBadge, B2BButton, B2BInput, B2BSelect } from "@/components/b2b";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { costoDirectoDePartidas, costoPropioDesde, costoPropioDesdeCierre } from "@/lib/domain/licitaciones/estudio";
import type { ConfiguracionEconomica } from "@/lib/domain/economia";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import type { EstudioOferta } from "@/lib/stores/useLicitacionesStore";

interface Props {
  origen: EstudioOferta["costoOrigen"];
  onAplicar: (costoPropio: number, origen: NonNullable<EstudioOferta["costoOrigen"]>) => void;
}

type Modo = "configuracion" | "manual";

const num = (v: string): number | undefined => {
  if (v.trim() === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
};

const Fila = ({ concepto, monto, fuerte = false }: { concepto: string; monto: number; fuerte?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-4 py-0.5 font-mono text-caption ${fuerte ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
    <span>{concepto}</span>
    <span className="tabular-nums">{formatCLP(monto)}</span>
  </div>
);

/**
 * Calcula el costo propio de la oferta desde el presupuesto de un proyecto de la empresa.
 * Por defecto usa la configuración económica (costos indirectos de obra, gastos
 * generales e imprevistos por separado, sin utilidad); también admite
 * porcentajes manuales cuando la oferta no sigue la estructura de la empresa.
 */
export default function CostoDesdePresupuesto({ origen, onAplicar }: Props) {
  const { proyectos, loading: cargandoProyectos } = useProyectosOrg();
  const [proyectoId, setProyectoId] = useState(origen?.proyectoId ?? "");
  const [modo, setModo] = useState<Modo>(origen?.modo ?? (origen?.ggPct !== undefined ? "manual" : "configuracion"));
  const [gg, setGg] = useState(origen?.ggPct !== undefined ? String(origen.ggPct) : "");
  const [imp, setImp] = useState(origen?.imprevistosPct !== undefined ? String(origen.imprevistosPct) : "");
  const [configEstado, setConfigEstado] = useState<{
    proyectoId: string;
    config: ConfiguracionEconomica | null;
    error: boolean;
  } | null>(null);
  const { partidas, loading, error } = usePartidasProyecto(proyectoId || null);

  const claveConfig = proyectoId && modo === "configuracion" ? proyectoId : null;

  useEffect(() => {
    if (!claveConfig) return;
    let activo = true;
    configuracionEconomicaService
      .getVigente(claveConfig)
      .then((c) => activo && setConfigEstado({ proyectoId: claveConfig, config: c, error: false }))
      .catch(() => activo && setConfigEstado({ proyectoId: claveConfig, config: null, error: true }));
    return () => {
      activo = false;
    };
  }, [claveConfig]);

  const config = claveConfig && configEstado?.proyectoId === claveConfig ? configEstado.config : null;
  const errorConfig = claveConfig && configEstado?.proyectoId === claveConfig ? configEstado.error : false;

  const cd = useMemo(() => costoDirectoDePartidas(partidas), [partidas]);
  const desdeConfig = useMemo(
    () => (modo === "configuracion" && config ? costoPropioDesdeCierre(cd.costoDirecto, config) : null),
    [modo, config, cd.costoDirecto],
  );
  const manual = useMemo(
    () => (modo !== "manual" || num(gg) === undefined || num(imp) === undefined ? null : costoPropioDesde(cd.costoDirecto, num(gg)!, num(imp)!)),
    [modo, cd.costoDirecto, gg, imp],
  );
  const costoPropio = modo === "configuracion" ? desdeConfig?.costoPropio : manual?.costoPropio;

  const aplicar = () => {
    if (!costoPropio) return;
    const comun = { proyectoId, costoDirecto: cd.costoDirecto, partidas: cd.partidas, calculadoEn: new Date().toISOString() };
    if (modo === "configuracion" && desdeConfig?.detalle && desdeConfig.configuracion) {
      onAplicar(costoPropio, {
        ...comun,
        modo,
        costosIndirectos: desdeConfig.detalle.costosIndirectos,
        gastosGenerales: desdeConfig.detalle.gastosGenerales,
        imprevistos: desdeConfig.detalle.imprevistos,
        configuracion: { ...desdeConfig.configuracion, esSemilla: Boolean(desdeConfig.esSemilla) },
      });
    } else {
      onAplicar(costoPropio, { ...comun, modo: "manual", ggPct: num(gg)!, imprevistosPct: num(imp)! });
    }
  };

  return (
    <div className="space-y-2">
      <h5 className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">Traer el costo desde un presupuesto</h5>
      <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-3">
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
          Presupuesto del proyecto
          <B2BSelect value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} disabled={cargandoProyectos}>
            <option value="">{proyectos.length === 0 ? "Sin proyectos" : "Elegir…"}</option>
            {proyectos.map((p) => (<option key={p.id} value={p.id}>{p.nombre}</option>))}
          </B2BSelect>
        </label>
        <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)] @2xl:col-span-2">
          Costos indirectos, gastos generales e imprevistos
          <B2BSelect value={modo} onChange={(e) => setModo(e.target.value as Modo)}>
            <option value="configuracion">Según la configuración económica de la obra</option>
            <option value="manual">Porcentajes ingresados a mano</option>
          </B2BSelect>
        </label>
        {modo === "manual" && (
          <>
            <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
              Indirectos y gastos generales, % del costo directo
              <B2BInput inputMode="decimal" value={gg} onChange={(e) => setGg(e.target.value)} />
            </label>
            <label className="grid gap-2 text-caption font-semibold text-[var(--text-primary)]">
              Imprevistos, % del costo directo
              <B2BInput inputMode="decimal" value={imp} onChange={(e) => setImp(e.target.value)} />
            </label>
          </>
        )}
      </div>
      {proyectoId && (
        <p className="text-caption text-[var(--text-muted)]">
          {loading
            ? "Leyendo partidas…"
            : error
              ? "No se pudieron leer las partidas de ese proyecto."
              : cd.partidas === 0
                ? "Ese proyecto no tiene partidas en su presupuesto."
                : `${cd.partidas} partidas · costo directo ${formatCLP(cd.costoDirecto)}${cd.invalidas > 0 ? ` · ${cd.invalidas} con monto inválido, excluidas` : ""}`}
        </p>
      )}
      {modo === "configuracion" && proyectoId && errorConfig && (
        <B2BBadge tono="alerta">No se pudo leer la configuración económica: usa porcentajes a mano.</B2BBadge>
      )}
      {desdeConfig?.detalle && (
        <div className="max-w-md border border-[var(--border-subtle)] p-4">
          <Fila concepto="Costo directo" monto={desdeConfig.detalle.costoDirecto} />
          {desdeConfig.detalle.costosIndirectos > 0 && <Fila concepto="Costos indirectos de obra" monto={desdeConfig.detalle.costosIndirectos} />}
          <Fila concepto="Gastos generales" monto={desdeConfig.detalle.gastosGenerales} />
          <Fila concepto="Imprevistos" monto={desdeConfig.detalle.imprevistos} />
          <div className="mt-2 border-t border-[var(--text-primary)] pt-1">
            <Fila concepto="Costo propio (sin utilidad)" monto={desdeConfig.costoPropio ?? 0} fuerte />
          </div>
          {desdeConfig.configuracion && (
            <p className="mt-2 font-mono text-caption text-[var(--text-muted)]">
              Configuración {desdeConfig.configuracion.ambito === "proyecto" ? "de la obra" : "general de la empresa"} (v{desdeConfig.configuracion.version}).
            </p>
          )}
        </div>
      )}
      {desdeConfig?.esSemilla && (
        <B2BBadge tono="alerta">
          Esta configuración es la semilla de ObraPro, sin respaldo normativo ni revisión de tu empresa: ajústala en el pie de presupuesto antes de ofertar.
        </B2BBadge>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <B2BButton variant="outline" tamano="sm" disabled={!costoPropio} onClick={aplicar}>
          {costoPropio ? `Usar ${formatCLP(costoPropio)} como costo propio` : "Usar como costo propio"}
        </B2BButton>
        {manual?.error === "PORCENTAJE_INVALIDO" && <B2BBadge tono="alerta">Los porcentajes deben estar entre 0 y 100.</B2BBadge>}
        {desdeConfig?.error === "CONFIGURACION_INVALIDA" && <B2BBadge tono="alerta">La configuración económica es inválida: corrígela en el pie de presupuesto.</B2BBadge>}
        {origen && (
          <span className="text-caption text-[var(--text-muted)]">
            {origen.modo === "configuracion"
              ? `Último cálculo: costo directo ${formatCLP(origen.costoDirecto)} + indirectos ${formatCLP(origen.costosIndirectos ?? 0)} + GG ${formatCLP(origen.gastosGenerales ?? 0)} + imprevistos ${formatCLP(origen.imprevistos ?? 0)}.`
              : `Último cálculo: costo directo ${formatCLP(origen.costoDirecto)} + indirectos y GG ${origen.ggPct ?? 0} % + imprevistos ${origen.imprevistosPct ?? 0} %.`}
          </span>
        )}
      </div>
      <p className="text-caption text-[var(--text-muted)]">No incluye utilidad: la define el estudio de precio.</p>
    </div>
  );
}

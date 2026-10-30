"use client";

/**
 * Paso «Análisis sísmico»: zona, Vs30, pisos y peso W → Cs y cortante basal.
 *
 * Con el mismo arranque que las otras especialidades: «Completar faltantes»
 * (plantilla y pisos de la ficha), «Caso de ejemplo» (estimativo) y
 * «Confirmar propuesta». Nada se calcula con la zona sin confirmar.
 */

import { AlertTriangle, CheckCircle2, FlaskConical, Wand2 } from "lucide-react";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BInput, B2BSelect } from "@/components/b2b/B2BInput";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type {
  ResultadoNCh433,
  ZonaSismica,
} from "@/lib/engines/motor-nch433-2026";
import {
  ZONAS_SISMICAS,
  entradaSismicaCompleta,
  type CampoSismico,
  type EstadoFlujoEstructural,
} from "@/lib/estructural/flujo";

interface Props {
  estado: EstadoFlujoEstructural;
  resultado: ResultadoNCh433 | null;
  guardando: boolean;
  onEditar: (
    cambios: Partial<
      Pick<
        EstadoFlujoEstructural,
        "zona" | "zonaConfirmada" | "vs30" | "pisos" | "pesoW"
      >
    >,
  ) => void;
  onCompletarFaltantes: () => void;
  onCasoEjemplo: () => void;
  onConfirmarPropuesta: () => void;
  onCalcular: () => void;
}

const ETIQUETA_CAMPO: Record<CampoSismico, string> = {
  zona: "zona",
  vs30: "Vs30",
  pisos: "pisos",
  pesoW: "peso sísmico",
};

function Dato({
  etiqueta,
  valor,
  sub,
}: {
  etiqueta: string;
  valor: string;
  sub?: string;
}) {
  return (
    <div className="min-w-0 border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
      <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
        {etiqueta}
      </div>
      <div className="break-words font-mono text-lg font-bold text-[var(--text-primary)]">
        {valor}
      </div>
      {sub && (
        <div className="mt-0.5 break-words text-[10px] text-[var(--text-muted)]">
          {sub}
        </div>
      )}
    </div>
  );
}

export default function PasoSismicoEstructural({
  estado,
  resultado,
  guardando,
  onEditar,
  onCompletarFaltantes,
  onCasoEjemplo,
  onConfirmarPropuesta,
  onCalcular,
}: Props) {
  const propuestos = estado.propuestos;
  const completo = entradaSismicaCompleta(estado);
  const marca = (c: CampoSismico) => propuestos.includes(c);

  return (
    <div className="grid gap-6">
      <B2BPanel relleno="normal">
        <div className="flex items-start gap-3">
          <AlertTriangle
            size={18}
            aria-hidden
            className="mt-0.5 shrink-0 text-[var(--status-warning)]"
          />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                Pre-dimensionamiento de referencia — no es el proyecto ejecutivo
              </span>
              <B2BBadge tono="alerta">Requiere firma profesional</B2BBadge>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              El período fundamental T* es una estimación empírica y no un
              análisis modal (NCh 433 Art. 6.2.4). La zona sísmica no se asigna
              por comuna: confírmala para el emplazamiento con la cláusula 4.1 y
              su fuente oficial. El proyecto ejecutivo lo calcula y lo firma un{" "}
              ingeniero civil estructural habilitado (DS N°10/2018 y LGUC Art. 17).
            </p>
          </div>
        </div>
      </B2BPanel>

      <B2BPanel relleno="normal" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Parámetros del edificio
          </p>
          <div className="flex flex-wrap gap-2">
            <B2BButton
              variant="outline"
              tamano="sm"
              icon={Wand2}
              onClick={onCompletarFaltantes}
            >
              Completar faltantes
            </B2BButton>
            <B2BButton
              variant="outline"
              tamano="sm"
              icon={FlaskConical}
              onClick={onCasoEjemplo}
            >
              Caso de ejemplo
            </B2BButton>
            {propuestos.length > 0 && (
              <B2BButton
                variant="outline"
                tamano="sm"
                icon={CheckCircle2}
                onClick={onConfirmarPropuesta}
              >
                Confirmar propuesta ({propuestos.length})
              </B2BButton>
            )}
          </div>
        </div>

        {propuestos.length > 0 && (
          <p className="border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <strong className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-primary)]">
              Estimativo
            </strong>{" "}
            · {propuestos.map((c) => ETIQUETA_CAMPO[c]).join(", ")} vienen del
            caso de ejemplo (edificio de muros de hormigón de 5 pisos de la
            prueba del motor). No describen tu obra: corrígelos y luego
            confirma. La zona del ejemplo no queda confirmada sola.
          </p>
        )}

        <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-4">
          <B2BField
            id="est-zona"
            label={`Zona sísmica${marca("zona") ? " (estimativo)" : ""}`}
            required
          >
            <B2BSelect
              value={estado.zona}
              onChange={(e) =>
                onEditar({
                  zona: e.target.value as ZonaSismica | "",
                  zonaConfirmada: e.target.value !== "",
                })
              }
            >
              <option value="">Selecciona la zona…</option>
              {ZONAS_SISMICAS.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </B2BSelect>
          </B2BField>
          <B2BField
            id="est-vs30"
            label={`Vs30 (m/s)${marca("vs30") ? " (estimativo)" : ""}`}
            required
          >
            <B2BInput
              type="number"
              min={0}
              value={estado.vs30}
              onChange={(e) => onEditar({ vs30: e.target.value })}
              placeholder="ej. 400"
            />
          </B2BField>
          <B2BField
            id="est-pisos"
            label={`N° de pisos${marca("pisos") ? " (estimativo)" : ""}`}
            required
          >
            <B2BInput
              type="number"
              min={1}
              value={estado.pisos}
              onChange={(e) => onEditar({ pisos: e.target.value })}
              placeholder="ej. 5"
            />
          </B2BField>
          <B2BField
            id="est-pesow"
            label={`Peso sísmico W (kN)${marca("pesoW") ? " (estimativo)" : ""}`}
            required
          >
            <B2BInput
              type="number"
              min={0}
              value={estado.pesoW}
              onChange={(e) => onEditar({ pesoW: e.target.value })}
              placeholder="ej. 12000"
            />
          </B2BField>
        </div>

        {estado.zona !== "" && !estado.zonaConfirmada && (
          <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={estado.zonaConfirmada}
              onChange={(e) => onEditar({ zonaConfirmada: e.target.checked })}
            />
            <span>
              Confirmo que {estado.zona} corresponde al emplazamiento según la
              cláusula 4.1 de NCh 433.
            </span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <B2BButton
            onClick={onCalcular}
            disabled={!completo}
            cargando={guardando}
          >
            Calcular y guardar
          </B2BButton>
          {!completo && (
            <span className="text-xs text-[var(--text-muted)]">
              Faltan datos o la zona sin confirmar: ver pendientes abajo.
            </span>
          )}
        </div>
      </B2BPanel>

      {resultado && estado.calculado && (
        <B2BPanel relleno="normal" className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Resultado
            </p>
            <B2BBadge tono="neutro">NCh 433 Of.96 Mod.2009 (DS61/2011)</B2BBadge>
          </div>
          <div className="grid gap-3 @sm:grid-cols-2 @3xl:grid-cols-4">
            <Dato etiqueta="Clase de suelo" valor={resultado.claseSuelo} />
            <Dato
              etiqueta="Coef. sísmico Cs"
              valor={resultado.Cs_usado.toFixed(4)}
              sub={resultado.gobernadoPor}
            />
            <Dato
              etiqueta="Cortante basal V"
              valor={`${resultado.cortante_base_V_kN.toFixed(1)} kN`}
            />
            <Dato
              etiqueta="Factor R"
              valor={String(resultado.factor_R)}
              sub={resultado.descripcion_sistema}
            />
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {resultado.descripcion_suelo}
          </p>
        </B2BPanel>
      )}
    </div>
  );
}

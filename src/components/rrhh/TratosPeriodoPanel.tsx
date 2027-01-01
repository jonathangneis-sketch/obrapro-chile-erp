"use client";

/**
 * Panel «Tratos del período» de la liquidación: trae la producción VALIDADA del
 * trabajador en el período y arma los haberes imponibles (un ítem por registro
 * más la semana corrida, Art. 45 CT). Solo muestra y, al apretar «Usar estos
 * haberes», reemplaza las líneas de trato del formulario; nada se paga solo.
 * Lo ya liquidado en otra liquidación no vuelve a entrar.
 */

import React, { useEffect, useMemo, useState } from "react";
import { Hammer, ShieldAlert } from "lucide-react";
import { B2BBadge, B2BButton, B2BPanel } from "@/components/b2b";
import { RegistroProduccionRepository } from "@/lib/repositories/RegistroProduccionRepository";
import { aRegistroVariable, type RegistroProduccion } from "@/lib/domain/hr/registroProduccion";
import { ID_ITEM_SEMANA_CORRIDA, prepararVariablesLiquidacion } from "@/lib/domain/hr/variablesLiquidacion";
import type { ItemLiquidacion } from "@/lib/domain/hr/itemsLiquidacion";
import type { RegimenSemanaCorrida } from "@/lib/domain/hr/semanaCorrida";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";
import { formatCLP } from "@/lib/utils/formatoMoneda";

interface Props {
  organizationId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  periodo: string;
  sueldoBase: number;
  /** Haberes imponibles que hoy tiene el formulario. */
  itemsActuales: ItemLiquidacion[];
  diasNoTrabajados: number;
  onAplicar: (items: ItemLiquidacion[], registrosIds: string[]) => void;
}

const ES_LINEA_DEL_PUENTE = (i: ItemLiquidacion) =>
  i.origen === "trato" || i.origen === "semana_corrida" || i.id === ID_ITEM_SEMANA_CORRIDA || i.id.startsWith("trato-");

export default function TratosPeriodoPanel({
  organizationId, trabajadorId, trabajadorNombre, periodo, sueldoBase, itemsActuales, diasNoTrabajados, onAplicar,
}: Props) {
  const claveCarga = `${organizationId}:${trabajadorId}:${periodo}`;
  const [estadoCarga, setEstadoCarga] = useState<{
    clave: string;
    registros: RegistroProduccion[] | null;
    error: string | null;
  } | null>(null);
  const [regimen, setRegimen] = useState<RegimenSemanaCorrida>(sueldoBase > 0 ? "mensual_con_variable" : "solo_dia");
  const [dias, setDias] = useState<5 | 6>(6);

  useEffect(() => {
    let vivo = true;
    RegistroProduccionRepository.listarPorTrabajadorPeriodo(organizationId, trabajadorId, periodo)
      .then((r) => vivo && setEstadoCarga({ clave: claveCarga, registros: r, error: null }))
      .catch(() => vivo && setEstadoCarga({ clave: claveCarga, registros: null, error: "No se pudo leer la producción del período." }));
    return () => {
      vivo = false;
    };
  }, [claveCarga, organizationId, trabajadorId, periodo]);

  const registros = estadoCarga?.clave === claveCarga ? estadoCarga.registros : null;
  const error = estadoCarga?.clave === claveCarga ? estadoCarga.error : null;

  const resultado = useMemo(() => {
    if (!registros) return null;
    // La liquidación de este mismo trabajador y período tiene id determinístico:
    // sus propios registros siguen disponibles si se reabre el borrador.
    const propia = `${trabajadorId}_${periodo}`;
    const anio = Number(periodo.slice(0, 4));
    return prepararVariablesLiquidacion({
      trabajadorId,
      periodo,
      regimen,
      diasLaborablesSemana: dias,
      festivos: FERIADOS_NACIONALES,
      calendarioConfirmado: anio === 2026 || anio === 2027,
      diasNoTrabajados,
      registros: registros.map((r) =>
        aRegistroVariable(r.liquidacionId === propia ? { ...r, liquidacionId: undefined } : r),
      ),
      itemsBase: itemsActuales.filter((i) => !ES_LINEA_DEL_PUENTE(i)),
    });
  }, [registros, trabajadorId, periodo, regimen, dias, diasNoTrabajados, itemsActuales]);

  if (error) return <p className="text-caption font-semibold text-[var(--status-error)]">{error}</p>;
  if (!registros || !resultado) return <p className="text-caption text-[var(--text-secondary)]">Leyendo tratos del período…</p>;

  const sinValidar = registros.filter((r) => !r.validado).length;
  const sc = resultado.semanaCorrida;

  return (
    <B2BPanel relleno="compacto" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-caption font-bold text-[var(--text-secondary)]">
          <Hammer size={14} aria-hidden /> Tratos del período
        </div>
        <B2BBadge tono={resultado.registrosIncluidos.length ? "plan" : "neutro"}>
          {resultado.registrosIncluidos.length} validado(s)
        </B2BBadge>
      </div>

      {registros.length === 0 ? (
        <p className="text-caption text-[var(--text-secondary)]">
          Sin producción registrada para {trabajadorNombre || "este trabajador"} en {periodo}. No se agrega nada.
        </p>
      ) : (
        <>
          {sinValidar > 0 && (
            <p className="flex items-start gap-2 text-caption font-semibold text-[var(--status-warning)]">
              <ShieldAlert size={13} className="mt-2 shrink-0" aria-hidden />
              {sinValidar} registro(s) sin validar por el jefe de obra: no entran a la liquidación.
            </p>
          )}

          <ul className="divide-y divide-[var(--border-subtle)] text-caption">
            {resultado.items.filter((i) => i.origen === "trato").map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-1">
                <span>{i.concepto}</span>
                <span className="font-mono font-bold">{formatCLP(i.monto)}</span>
              </li>
            ))}
            {resultado.registrosOmitidos.length > 0 && (
              <li className="py-1 text-[var(--text-secondary)]">
                Omitidos: {resultado.registrosOmitidos.map((o) => o.motivo).join("; ")}
              </li>
            )}
          </ul>

          <div className="grid grid-cols-2 gap-4 text-caption">
            <label className="space-y-2">
              <span className="block text-caption font-bold uppercase text-[var(--text-muted)]">Régimen de pago</span>
              <select
                value={regimen}
                onChange={(e) => setRegimen(e.target.value as RegimenSemanaCorrida)}
                className="min-h-10 w-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2"
              >
                <option value="mensual_con_variable">Sueldo mensual + trato</option>
                <option value="solo_dia">Solo por día / trato</option>
              </select>
            </label>
            <label className="space-y-2">
              <span className="block text-caption font-bold uppercase text-[var(--text-muted)]">Días de trabajo a la semana</span>
              <select
                value={dias}
                onChange={(e) => setDias(Number(e.target.value) === 5 ? 5 : 6)}
                className="min-h-10 w-full border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2"
              >
                <option value={6}>6 (lunes a sábado)</option>
                <option value={5}>5 (lunes a viernes)</option>
              </select>
            </label>
          </div>

          <div className="text-caption">
            <span className="font-bold">Semana corrida (Art. 45 CT): </span>
            <span className="font-mono font-bold">{formatCLP(sc.monto)}</span>{" "}
            <B2BBadge tono={sc.estado === "calculado" ? "plan" : sc.estado === "verificar" ? "alerta" : "neutro"}>
              {sc.estado === "calculado" ? "calculada" : sc.estado === "verificar" ? "verificar" : "sin derecho"}
            </B2BBadge>
            {sc.avisos.length > 0 && (
              <ul className="mt-2 list-disc pl-4 text-[var(--text-secondary)]">
                {sc.avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            )}
          </div>

          <B2BButton
            tamano="sm"
            onClick={() => onAplicar(resultado.items, resultado.registrosIncluidos)}
            disabled={resultado.registrosIncluidos.length === 0}
          >
            Usar estos haberes
          </B2BButton>
        </>
      )}
    </B2BPanel>
  );
}

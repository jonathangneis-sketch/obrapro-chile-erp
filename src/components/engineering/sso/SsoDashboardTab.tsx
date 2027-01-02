"use client";

/**
 * Pestaña «Dashboard» del módulo SSO: parámetros del período, indicadores de
 * accidentabilidad y resumen de la matriz IPER. Los cálculos viven en
 * `@/lib/engines/sso`; aquí solo se presentan con el formato y los tokens
 * canónicos.
 */

import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calendar,
  HardHat,
  Users,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import {
  B2BBadge,
  B2BField,
  B2BInput,
  B2BKpi,
  B2BPanel,
  B2BSectionTitle,
  type B2BBadgeTono,
} from "@/components/b2b";
import { formatNumeroDecimal } from "@/lib/formato";
import type {
  IPERItem,
  ResultadoIPER,
  ResultadoSUSESO,
  resumirAccidentes,
} from "@/lib/engines/sso";

type ResumenAccidentes = ReturnType<typeof resumirAccidentes>;

const ETIQUETA_IF: Record<ResultadoSUSESO["clasificacionIF"], string> = {
  bajo: "Bajo",
  medio: "Medio",
  alto: "Alto",
  critico: "Crítico",
};

const TONO_IF: Record<ResultadoSUSESO["clasificacionIF"], B2BBadgeTono> = {
  bajo: "ok",
  medio: "neutro",
  alto: "pro",
  critico: "alerta",
};

interface SsoDashboardTabProps {
  horasHombre: number;
  setHorasHombre: Dispatch<SetStateAction<number>>;
  trabajadores: number;
  setTrabajadores: Dispatch<SetStateAction<number>>;
  periodoMeses: number;
  setPeriodoMeses: Dispatch<SetStateAction<number>>;
  tasas: ResultadoSUSESO;
  resumen: ResumenAccidentes;
  iperItems: IPERItem[];
  iperConNivel: (IPERItem & { resultado: ResultadoIPER })[];
}

export default function SsoDashboardTab({
  horasHombre,
  setHorasHombre,
  trabajadores,
  setTrabajadores,
  periodoMeses,
  setPeriodoMeses,
  tasas,
  resumen,
  iperItems,
  iperConNivel,
}: SsoDashboardTabProps) {
  const campos = [
    {
      id: "sso-horas-hombre",
      label: "Horas-hombre trabajadas",
      value: horasHombre,
      setter: setHorasHombre,
      step: 1000,
      min: 1,
    },
    {
      id: "sso-trabajadores",
      label: "Trabajadores promedio",
      value: trabajadores,
      setter: setTrabajadores,
      step: 1,
      min: 1,
    },
    {
      id: "sso-periodo",
      label: "Período (meses)",
      value: periodoMeses,
      setter: setPeriodoMeses,
      step: 1,
      min: 1,
    },
  ];

  // Sin horas-hombre no hay tasa: mostrar 0 y «Bajo» se leería como buen resultado.
  const sinHoras = horasHombre <= 0;

  const resumenIPER = [
    {
      label: "Intolerables",
      count: iperConNivel.filter(
        (i) => i.resultado.clasificacion === "intolerable",
      ).length,
      color: "var(--status-error)",
    },
    {
      label: "Importantes",
      count: iperConNivel.filter(
        (i) => i.resultado.clasificacion === "importante",
      ).length,
      color: "var(--primary)",
    },
    {
      label: "Moderados",
      count: iperConNivel.filter(
        (i) => i.resultado.clasificacion === "moderado",
      ).length,
      color: "var(--status-warning)",
    },
    {
      label: "Tolerables",
      count: iperConNivel.filter((i) =>
        ["tolerable", "trivial"].includes(i.resultado.clasificacion),
      ).length,
      color: "var(--status-success)",
    },
    {
      label: "Cerrados",
      count: iperItems.filter((i) => i.estado === "cerrado").length,
      color: "var(--text-muted)",
    },
  ];

  return (
    <div>
      <B2BPanel relleno="normal" className="mb-6">
        <B2BSectionTitle numero="01" titulo="Parámetros del período" />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {campos.map((campo) => (
            <B2BField key={campo.id} id={campo.id} label={campo.label}>
              <B2BInput
                type="number"
                min={campo.min}
                step={campo.step}
                value={campo.value}
                onChange={(e) =>
                  campo.setter(
                    Math.max(campo.min, Number(e.target.value)),
                  )
                }
              />
            </B2BField>
          ))}
        </div>
      </B2BPanel>

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <B2BSectionTitle numero="02" titulo="Indicadores de accidentabilidad" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <B2BKpi
          etiqueta="Tasa de frecuencia (IF)"
          valor={sinHoras ? "—" : formatNumeroDecimal(tasas.IF, 1)}
          icono={Activity}
          alerta={tasas.clasificacionIF === "alto" || tasas.clasificacionIF === "critico"}
          nota={
            <span className="inline-flex flex-wrap items-center gap-2">
              {sinHoras ? (
                "Ingresa las horas-hombre"
              ) : (
                <>
                  <B2BBadge tono={TONO_IF[tasas.clasificacionIF]}>
                    {ETIQUETA_IF[tasas.clasificacionIF]}
                  </B2BBadge>
                  accidentes / millón HH
                </>
              )}
            </span>
          }
        />
        <B2BKpi
          etiqueta="Tasa de gravedad (IG)"
          valor={sinHoras ? "—" : formatNumeroDecimal(tasas.IG, 1)}
          icono={Calendar}
          nota="días perdidos / millón HH"
        />
        <B2BKpi
          etiqueta="Índice IIF"
          valor={sinHoras ? "—" : formatNumeroDecimal(tasas.IIF, 2)}
          icono={BarChart3}
          nota="IF × IG / 1.000"
        />
        {tasas.TI !== undefined && (
          <B2BKpi
            etiqueta="Tasa de incidencia (TI)"
            valor={formatNumeroDecimal(tasas.TI, 1)}
            icono={Users}
            nota="accidentes / 100 trabajadores"
          />
        )}
        <B2BKpi
          etiqueta="Total de accidentes"
          valor={resumen.total}
          icono={HardHat}
          alerta={resumen.fatal || resumen.porGravedad.grave > 0}
          nota={
            `${resumen.porGravedad.fatal} fatal · ${resumen.porGravedad.grave} grave · ${resumen.porGravedad.leve} leve` +
            (resumen.porGravedad.enfermedad_profesional > 0
              ? ` · ${resumen.porGravedad.enfermedad_profesional} enf. profesional`
              : "") +
            (resumen.trayecto > 0 ? ` · ${resumen.trayecto} de trayecto (fuera del cálculo)` : "")
          }
        />
        <B2BKpi
          etiqueta="Días perdidos"
          valor={resumen.diasPerdidosTotal}
          icono={Calendar}
          nota={`${formatNumeroDecimal(tasas.resumen.diasPerdidosPorAccidente, 1)} días / accidente`}
        />
      </div>
      <p className="mt-2 text-caption text-[var(--text-secondary)]">
        Cálculo interno con los accidentes de la obra ocurridos en el período
        indicado, tengan o no días perdidos; los de trayecto no se cuentan
        (la tasa del DS 67 los excluye). No suma los días cargo por muerte o incapacidad
        permanente que sí exige la tasa de gravedad oficial. La clasificación y
        el índice IIF son orientativos: no los uses para informar a la autoridad.
      </p>

      {tasas.observaciones.length > 0 && (
        <B2BPanel
          relleno="normal"
          className="mt-6 border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_7%,var(--bg-surface))]"
        >
          <p className="flex items-center gap-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--status-error)]">
            <AlertTriangle size={13} aria-hidden />
            Avisos de prevención
          </p>
          <ul className="mt-2 space-y-2 text-caption leading-relaxed text-[var(--text-primary)]">
            {tasas.observaciones.map((obs) => (
              <li key={obs} className="flex gap-2">
                <span aria-hidden>•</span>
                <span>{obs}</span>
              </li>
            ))}
          </ul>
        </B2BPanel>
      )}

      <div className="mt-6">
        <B2BPanel relleno="normal">
          <B2BSectionTitle numero="03" titulo="Resumen matriz IPER" />
          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            {resumenIPER.map((item) => (
              <div key={item.label} className="min-w-0">
                <dd
                  className="font-mono text-titulo font-black leading-none tabular-nums"
                  style={{ color: item.color }}
                >
                  {item.count}
                </dd>
                <dt className="mt-2 font-mono text-caption uppercase tracking-wide text-[var(--text-secondary)]">
                  {item.label}
                </dt>
              </div>
            ))}
          </dl>
        </B2BPanel>
      </div>
    </div>
  );
}

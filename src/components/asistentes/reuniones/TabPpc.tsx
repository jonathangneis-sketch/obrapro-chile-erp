import { B2BButton } from "@/components/b2b/B2BButton";
"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import {
  desplazarSemana,
  semanaLean,
  semanaPorDefecto,
} from "@/lib/domain/asistentes/reuniones/ppc";
import type { RespuestaPpc } from "@/lib/domain/asistentes/reuniones/respuestas";
import {
  CAUSAS_INCUMPLIMIENTO,
  INFO_CAUSAS,
  esCausaValida,
  type CausaIncumplimiento,
  type Reunion,
  type SemanaLean,
} from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import { CitaBadge } from "./CitaBadge";
import {
  Aviso,
  BTN,
  BTN_MINI,
  Etiqueta,
  INPUT,
  Panel,
  Vacio,
  fechaCL,
} from "./ui";

interface Eleccion {
  causa: CausaIncumplimiento | "";
  nota: string;
}

function Pareto({
  items,
}: {
  items: {
    causa: CausaIncumplimiento;
    cantidad: number;
    porcentaje: number;
    acumulado: number;
  }[];
}) {
  return (
    <ul className="space-y-2" aria-label="Pareto de causas">
      {items.map((i) => (
        <li
          key={i.causa}
          className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-2 text-[12.5px] @xl:grid-cols-[10rem_1fr_auto]"
        >
          <span className="truncate">{INFO_CAUSAS[i.causa].etiqueta}</span>
          <span
            className="h-3 border border-[var(--border-default)] bg-[var(--bg-elevated)]"
            role="presentation"
          >
            <span
              className="block h-full bg-[var(--text-primary)]"
              style={{ width: `${i.porcentaje}%` }}
            />
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            {i.cantidad} · {i.porcentaje.toLocaleString("es-CL")} % · acum.{" "}
            {i.acumulado.toLocaleString("es-CL")} %
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * PPC de la semana. El número lo calcula SIEMPRE el código (cumplidas ÷
 * planificadas) desde las tarjetas del plan semanal. El asistente solo propone
 * causas de incumplimiento; quedan registradas cuando la persona las confirma.
 */
export function TabPpc({
  reunion,
  api,
  onCambio,
  onVerSegmento,
}: {
  reunion: Reunion;
  api: ClienteReuniones;
  onCambio: (r: Reunion) => void;
  onVerSegmento: (n: number) => void;
}) {
  const inicial = useMemo<SemanaLean>(
    () =>
      reunion.ppc
        ? semanaLean(reunion.ppc.semana.inicio)
        : semanaPorDefecto(reunion.fecha),
    [reunion.ppc, reunion.fecha],
  );
  const [semana, setSemana] = useState<SemanaLean>(inicial);
  const [datos, setDatos] = useState<RespuestaPpc | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [elecciones, setElecciones] = useState<Record<string, Eleccion>>({});
  const [guardando, setGuardando] = useState(false);
  const emitida = reunion.estado === "emitido";
  const propuestas = reunion.acta?.causasPropuestas ?? [];

  const cargar = useCallback(
    async (s: SemanaLean) => {
      setCargando(true);
      setError(null);
      try {
        const r = await api.ppc(reunion.id, s.inicio);
        setDatos(r);
        // Valor inicial: lo ya confirmado; si no, la propuesta del asistente; si no, sin elegir.
        const ini: Record<string, Eleccion> = {};
        for (const t of r.calculo.tarjetas.filter((x) => !x.cumplida)) {
          const conf = r.confirmado?.causas.find((c) => c.tarjetaId === t.id);
          const prop = propuestas.find((p) => p.tarjetaId === t.id);
          ini[t.id] = conf
            ? { causa: conf.causa, nota: conf.nota ?? "" }
            : { causa: prop?.causa ?? "", nota: "" };
        }
        setElecciones(ini);
      } catch (e) {
        setError(mensaje(e));
        setDatos(null);
      } finally {
        setCargando(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- las propuestas solo siembran el valor inicial al cargar
    [api, reunion.id],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void cargar(semana);
  }, [cargar, semana]);

  const calculo = datos?.calculo ?? null;
  const incumplidas = calculo?.tarjetas.filter((t) => !t.cumplida) ?? [];
  const sinCausa = incumplidas.filter((t) => !elecciones[t.id]?.causa).length;
  const generales = propuestas.filter((p) => p.tarjetaId === null);

  async function confirmar() {
    if (!calculo) return;
    setGuardando(true);
    try {
      const causas = incumplidas.flatMap((t) => {
        const e = elecciones[t.id];
        if (!e || !esCausaValida(e.causa)) return [];
        const prop = propuestas.find((p) => p.tarjetaId === t.id);
        return [
          {
            tarjetaId: t.id,
            causa: e.causa,
            nota: e.nota.trim() || null,
            origen:
              prop && prop.causa === e.causa
                ? ("ia" as const)
                : ("manual" as const),
          },
        ];
      });
      const r = await api.confirmarPpc(reunion.id, semana.inicio, causas);
      onCambio(r.reunion);
      if (r.descartadas.length > 0)
        toast.warning(
          `${r.descartadas.length} causa(s) descartadas: ${r.descartadas[0].motivo}`,
        );
      else toast.success("PPC y causas confirmados");
      await cargar(semana);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setGuardando(false);
    }
  }

  const confirmado = datos?.confirmado ?? null;
  const confirmadoOtraSemana =
    reunion.ppc && reunion.ppc.semana.inicio !== semana.inicio
      ? reunion.ppc
      : null;

  return (
    <div className="space-y-5">
      <Panel
        titulo="Semana a evaluar"
        nota="Lunes a domingo. De lunes a miércoles se propone la semana anterior; de jueves a domingo, la actual. Puedes cambiarla."
        acciones={
          <div className="flex items-center gap-2">
            <B2BButton
              type="button"
              className={BTN_MINI}
              aria-label="Semana anterior"
              onClick={() => setSemana((s) => desplazarSemana(s, -1))}
              disabled={cargando}
            >
              <ChevronLeft size={14} aria-hidden />
            </B2BButton>
            <span className="min-w-44 text-center font-mono text-[12px]">
              {fechaCL(semana.inicio)} al {fechaCL(semana.fin)}
            </span>
            <B2BButton
              type="button"
              className={BTN_MINI}
              aria-label="Semana siguiente"
              onClick={() => setSemana((s) => desplazarSemana(s, 1))}
              disabled={cargando}
            >
              <ChevronRight size={14} aria-hidden />
            </B2BButton>
          </div>
        }
      >
        {cargando ? (
          <p className="text-[13px] text-[var(--text-secondary)]" role="status">
            Calculando el PPC con las tarjetas del plan semanal…
          </p>
        ) : error ? (
          <Aviso tono="alerta">{error}</Aviso>
        ) : calculo ? (
          calculo.planificadas === 0 ? (
            <Vacio titulo="No hay actividades planificadas en esta semana">
              <p>
                El PPC se calcula como actividades cumplidas ÷ planificadas con
                las tarjetas del plan semanal cuya fecha de término cae en la
                semana. No hay ninguna, así que no se muestra un porcentaje (ni
                0 % ni 100 %).
              </p>
              {calculo.sinFecha > 0 ? (
                <p className="mt-2">
                  {calculo.sinFecha} tarjeta(s) del plan no tienen fecha de
                  término válida y no entran en el cálculo.
                </p>
              ) : null}
            </Vacio>
          ) : (
            <div className="space-y-2">
              <p
                className="font-mono text-4xl font-bold text-[var(--text-primary)]"
                aria-label={`PPC ${calculo.ppc} por ciento`}
              >
                {calculo.ppc === null
                  ? "—"
                  : `${calculo.ppc.toLocaleString("es-CL")} %`}
              </p>
              <p className="text-[13px] text-[var(--text-secondary)]">
                {calculo.cumplidas} de {calculo.planificadas} actividades
                cumplidas. Calculado por el sistema; no lo modifica ni lo estima
                el asistente.
              </p>
              {calculo.sinFecha > 0 ? (
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  {calculo.sinFecha} tarjeta(s) sin fecha de término no entran
                  en el cálculo.
                </p>
              ) : null}
              {confirmado ? (
                <Etiqueta tono="tinta">
                  Confirmado el{" "}
                  {formatFechaConOpciones(new Date(confirmado.confirmadoEn))}
                </Etiqueta>
              ) : (
                <Etiqueta>Sin confirmar</Etiqueta>
              )}
              {confirmado &&
              (confirmado.ppc !== calculo.ppc ||
                confirmado.planificadas !== calculo.planificadas) ? (
                <Aviso>
                  El plan semanal cambió desde que se confirmó (entonces:{" "}
                  {confirmado.ppc ?? "—"} %). Vuelve a confirmar para actualizar
                  el registro.
                </Aviso>
              ) : null}
            </div>
          )
        ) : null}
        {confirmadoOtraSemana ? (
          <p className="mt-3 text-[12.5px] text-[var(--text-secondary)]">
            Esta reunión tiene confirmada la semana del{" "}
            {fechaCL(confirmadoOtraSemana.semana.inicio)} (
            {confirmadoOtraSemana.ppc ?? "—"} %). Confirmar otra semana la
            reemplaza.
          </p>
        ) : null}
      </Panel>

      {calculo && calculo.planificadas > 0 ? (
        <>
          <Panel
            titulo={`Actividades incumplidas (${incumplidas.length})`}
            nota="Elige la causa de cada una. El asistente propone cuando la transcripción lo respalda; la decisión es tuya."
          >
            {incumplidas.length === 0 ? (
              <p className="text-[13px] text-[var(--text-secondary)]">
                Todas las actividades planificadas se cumplieron.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {incumplidas.map((t) => {
                  const prop = propuestas.find((p) => p.tarjetaId === t.id);
                  const e = elecciones[t.id] ?? { causa: "", nota: "" };
                  return (
                    <li key={t.id} className="space-y-2 py-3">
                      <p className="break-words text-[13.5px] font-medium">
                        {t.nombre}
                      </p>
                      <p className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
                        {t.estado.replace("_", " ")} · término{" "}
                        {fechaCL(t.fechaFin)}
                        {t.cuadrilla ? ` · ${t.cuadrilla}` : ""}
                      </p>
                      {t.restricciones.length > 0 ? (
                        <p className="text-[12.5px] text-[var(--text-secondary)]">
                          Restricciones: {t.restricciones.join("; ")}
                        </p>
                      ) : null}
                      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-[14rem_1fr]">
                        <select
                          aria-label={`Causa de incumplimiento de ${t.nombre}`}
                          className={INPUT}
                          value={e.causa}
                          disabled={emitida}
                          onChange={(ev) =>
                            setElecciones((m) => ({
                              ...m,
                              [t.id]: {
                                ...e,
                                causa: ev.target.value as
                                  CausaIncumplimiento | "",
                              },
                            }))
                          }
                        >
                          <option value="">Sin causa elegida</option>
                          {CAUSAS_INCUMPLIMIENTO.map((c) => (
                            <option key={c} value={c}>
                              {INFO_CAUSAS[c].etiqueta}
                            </option>
                          ))}
                        </select>
                        <input
                          aria-label={`Nota sobre ${t.nombre}`}
                          className={INPUT}
                          placeholder="Nota (opcional)"
                          maxLength={300}
                          value={e.nota}
                          disabled={emitida}
                          onChange={(ev) =>
                            setElecciones((m) => ({
                              ...m,
                              [t.id]: { ...e, nota: ev.target.value },
                            }))
                          }
                        />
                      </div>
                      {e.causa ? (
                        <p className="text-[12px] text-[var(--text-muted)]">
                          {INFO_CAUSAS[e.causa].descripcion}
                        </p>
                      ) : null}
                      {prop ? (
                        <div className="border-l-2 border-[var(--border-default)] pl-3">
                          <p className="text-[12.5px] text-[var(--text-secondary)]">
                            Causa propuesta por el asistente:{" "}
                            <strong className="text-[var(--text-primary)]">
                              {INFO_CAUSAS[prop.causa].etiqueta}
                            </strong>
                            {prop.justificacion
                              ? ` — ${prop.justificacion}`
                              : ""}
                          </p>
                          <CitaBadge
                            cita={prop.cita}
                            onVerSegmento={onVerSegmento}
                          />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {!emitida && incumplidas.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <B2BButton
                  type="button"
                  className={BTN}
                  onClick={confirmar}
                  disabled={guardando || cargando}
                >
                  {guardando ? "Confirmando…" : "Confirmar PPC y causas"}
                </B2BButton>
                {sinCausa > 0 ? (
                  <span className="text-[12.5px] text-[var(--text-secondary)]">
                    {sinCausa} actividad(es) quedarán sin causa registrada.
                  </span>
                ) : null}
              </div>
            ) : null}
            {!emitida && incumplidas.length === 0 ? (
              <B2BButton
                type="button"
                className={`${BTN} mt-4`}
                onClick={confirmar}
                disabled={guardando || cargando}
              >
                {guardando ? "Confirmando…" : "Confirmar PPC"}
              </B2BButton>
            ) : null}
          </Panel>

          {confirmado && confirmado.pareto.length > 0 ? (
            <Panel
              titulo="Pareto de causas confirmadas"
              nota={`${confirmado.causas.length} causa(s) confirmada(s) para la semana.`}
            >
              <Pareto items={confirmado.pareto} />
            </Panel>
          ) : null}
        </>
      ) : null}

      {generales.length > 0 ? (
        <Panel
          titulo="Causas generales propuestas"
          nota="Mencionadas en la reunión sin referirse a una tarjeta en particular."
        >
          <ul className="divide-y divide-[var(--border-subtle)]">
            {generales.map((g) => (
              <li key={g.id} className="space-y-1 py-3">
                <p className="text-[13.5px]">
                  <strong>{INFO_CAUSAS[g.causa].etiqueta}</strong>
                  {g.justificacion ? ` — ${g.justificacion}` : ""}
                </p>
                <CitaBadge cita={g.cita} onVerSegmento={onVerSegmento} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

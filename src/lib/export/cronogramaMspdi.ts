/**
 * Cronograma → XML de Microsoft Project (MSPDI, esquema 2007). Función pura.
 *
 * Esquema oficial seguido (orden y valores de los elementos):
 * https://learn.microsoft.com/en-us/office-project/xml-data-interchange/xml-schema-for-the-project-element?view=project-client-2016
 * https://learn.microsoft.com/en-us/office-project/xml-data-interchange/xml-schema-for-the-calendars-element?view=project-client-2016
 * https://learn.microsoft.com/en-us/office-project/xml-data-interchange/xml-schema-for-the-tasks-element?view=project-client-2016
 *
 * El planificador trabaja en días enteros y Project en minutos: cada día hábil
 * se escribe como 8 horas (08:00–12:00 y 13:00–17:00), la jornada con que
 * Project convierte días. No es la jornada de la obra. Se probó contra el
 * esquema publicado, no abriendo el archivo en Microsoft Project.
 */
import type { NodoGantt, TipoVinculo } from "@/lib/domain/programacion/timelineEngine";
import { aISODia, inicioFijado, planificarCronograma, vinculoCon } from "@/lib/domain/programacion/planificador";
import type { SemanaLaboral } from "@/lib/domain/programacion/calendarioChile";
import { escapeHtml } from "@/lib/utils/escapeHtml";

const HORAS_DIA = 8;
/** Décimas de minuto por día (`LinkLag`). */
const LAG_DIA = HORAS_DIA * 60 * 10;
const TIPO_MSPDI: Record<TipoVinculo, number> = { FF: 0, FC: 1, CF: 2, CC: 3 };

const texto = (v: string, max: number) =>
  // Los caracteres de control no son válidos en XML 1.0.
  escapeHtml(v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").slice(0, max));

const JORNADA =
  "<WorkingTimes>" +
  "<WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime>" +
  "<WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime>" +
  "</WorkingTimes>";

export function cronogramaAMspdi(p: {
  nombreObra: string;
  tareas: readonly NodoGantt[];
  semana: SemanaLaboral;
  feriados: readonly string[];
  nombreDe: (t: NodoGantt) => string;
}): string {
  const plan = planificarCronograma(p.tareas, { semana: p.semana });
  if (plan.ciclo.length > 0 || !plan.inicioISO || !plan.terminoISO) {
    throw new Error("CRONOGRAMA_NO_EXPORTABLE");
  }
  const uid = new Map(plan.tareas.map((t, i) => [t.tareaId, i + 1]));
  const criticas = new Set(plan.rutaCritica);

  const dias = [1, 2, 3, 4, 5, 6, 7]
    .map((d) => {
      const trabaja = d !== 1 && (d !== 7 || p.semana === 6);
      return `<WeekDay><DayType>${d}</DayType><DayWorking>${trabaja ? 1 : 0}</DayWorking>${trabaja ? JORNADA : ""}</WeekDay>`;
    })
    .join("");
  const excepciones = p.feriados
    .map(
      (f) =>
        `<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>${f}T00:00:00</FromDate><ToDate>${f}T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>Feriado ${f}</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>`,
    )
    .join("");

  const tareas = plan.tareas
    .map((t) => {
      const id = uid.get(t.tareaId)!;
      const inicio = aISODia(t.inicioEstimado)!;
      const termino = aISODia(t.terminoEstimado)!;
      const hito = t.duracionDias === 0;
      const enlaces = [...new Set(t.predecesoras ?? [])]
        .filter((x) => uid.has(x))
        .map((x) => vinculoCon(t, x));
      // Un hito que sigue al término de otra tarea cae al cierre de ese día.
      const horaHito =
        t.inicioManual === false && enlaces.some((v) => v.tipo === "FC" || v.tipo === "FF") ? "17:00:00" : "08:00:00";
      const fijado = inicioFijado(t);
      const comienzo = `${inicio}T${hito ? horaHito : "08:00:00"}`;
      return (
        `<Task><UID>${id}</UID><ID>${id}</ID><Name>${texto(p.nombreDe(t), 512)}</Name>` +
        `<OutlineNumber>${id}</OutlineNumber><OutlineLevel>1</OutlineLevel>` +
        `<Start>${comienzo}</Start><Finish>${termino}T${hito ? horaHito : "17:00:00"}</Finish>` +
        `<Duration>PT${t.duracionDias * HORAS_DIA}H0M0S</Duration><DurationFormat>${t.duracionEstimada ? 39 : 7}</DurationFormat>` +
        `<Estimated>${t.duracionEstimada ? 1 : 0}</Estimated><Milestone>${hito ? 1 : 0}</Milestone><Summary>0</Summary><Critical>${criticas.has(t.tareaId) ? 1 : 0}</Critical>` +
        `<PercentComplete>${Math.min(100, Math.max(0, Math.round(t.avanceReal || 0)))}</PercentComplete>` +
        (fijado
          ? `<ConstraintType>4</ConstraintType><ConstraintDate>${fijado}T08:00:00</ConstraintDate>`
          : "<ConstraintType>0</ConstraintType>") +
        enlaces
          .map(
            (v) =>
              `<PredecessorLink><PredecessorUID>${uid.get(v.predecesora)}</PredecessorUID><Type>${TIPO_MSPDI[v.tipo]}</Type><CrossProject>0</CrossProject><LinkLag>${v.desfase * LAG_DIA}</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`,
          )
          .join("") +
        "</Task>"
      );
    })
    .join("\n");

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<Project xmlns="http://schemas.microsoft.com/project/2007">' +
    `<SaveVersion>12</SaveVersion><Name>${texto(p.nombreObra, 255)}</Name>` +
    `<ScheduleFromStart>1</ScheduleFromStart><StartDate>${plan.inicioISO}T08:00:00</StartDate><FinishDate>${plan.terminoISO}T17:00:00</FinishDate>` +
    "<CriticalSlackLimit>0</CriticalSlackLimit><CurrencyCode>CLP</CurrencyCode><CalendarUID>1</CalendarUID>" +
    "<DefaultStartTime>08:00:00</DefaultStartTime><DefaultFinishTime>17:00:00</DefaultFinishTime>" +
    `<MinutesPerDay>${HORAS_DIA * 60}</MinutesPerDay><MinutesPerWeek>${HORAS_DIA * 60 * p.semana}</MinutesPerWeek><DaysPerMonth>${p.semana * 4}</DaysPerMonth>` +
    `<Calendars><Calendar><UID>1</UID><Name>Obra Chile</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>${dias}</WeekDays><Exceptions>${excepciones}</Exceptions></Calendar></Calendars>` +
    `<Tasks>\n${tareas}\n</Tasks></Project>\n`
  );
}

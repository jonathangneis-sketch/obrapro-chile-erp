/**
 * ¿Quiénes tienen horas extra registradas en el mes? Para ADVERTIR antes de
 * la liquidación masiva, que solo incluye las horas APROBADAS en la
 * conciliación (ver `horasExtraAprobadasPorTrabajador`). Mira las dos fuentes:
 * la asistencia diaria (capataz) y las jornadas marcadas por QR.
 */
import { AsistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { HRRepository } from "@/lib/repositories/HRRepository";
import {
  resumirPeriodoParaLiquidacion,
  type DiaJornadaPeriodo,
} from "@/lib/domain/hr/conciliacionJornada";

export async function trabajadoresConHorasExtra(
  organizationId: string,
  periodo: string,
  trabajadores: ReadonlyArray<{ id: string; nombre: string }>,
): Promise<string[]> {
  const jornadas = await new AsistenciaRepository().getResumenesPorMes(organizationId, periodo);
  const conExtra = new Set(jornadas.filter((j) => (j.horasExtra ?? 0) > 0).map((j) => j.trabajadorId));
  const hr = new HRRepository();
  await Promise.all(
    trabajadores
      .filter((t) => !conExtra.has(t.id))
      .map(async (t) => {
        const dias = await hr.getAsistenciaPorTrabajadorYPeriodo(t.id, periodo, organizationId);
        if (dias.some((d) => (d.horasExtras ?? 0) > 0)) conExtra.add(t.id);
      }),
  );
  return trabajadores.filter((t) => conExtra.has(t.id)).map((t) => t.nombre);
}

export interface HorasExtraCierreTrabajador {
  /** Horas extra aprobadas en la conciliación (mismo criterio que el modal individual). */
  aprobadas: number;
  /** Horas marcadas que RR.HH. aún no aprueba ni rechaza: NO entran al borrador. */
  pendientes: number;
}

/**
 * Horas extra APROBADAS del mes por trabajador, para el cierre masivo. Lee las
 * jornadas marcadas (`resumen_jornada`) del mes en una sola consulta y aplica
 * `resumirPeriodoParaLiquidacion`, el mismo cálculo que usa «Calcular desde
 * asistencia real» en la liquidación individual: solo cuentan las horas que
 * RR.HH. aprobó (topadas a las marcadas). Si la lectura falla, lanza: quien
 * llama debe avisar que los borradores salen sin horas extra.
 */
export async function horasExtraAprobadasPorTrabajador(
  organizationId: string,
  periodo: string,
): Promise<Map<string, HorasExtraCierreTrabajador>> {
  const jornadas = await new AsistenciaRepository().getResumenesPorMes(organizationId, periodo);
  const porTrabajador = new Map<string, DiaJornadaPeriodo[]>();
  for (const j of jornadas) {
    if (!j?.trabajadorId || typeof j.fecha !== "string" || !j.fecha.startsWith(`${periodo}-`)) continue;
    const dias = porTrabajador.get(j.trabajadorId) ?? [];
    dias.push({
      fecha: j.fecha,
      jornada: {
        horasOrdinarias: j.horasOrdinarias ?? 0,
        horasExtra: j.horasExtra ?? 0,
        minutosAtraso: j.minutosAtraso ?? 0,
        estadoJornada: j.estadoJornada,
        anomalias: j.anomalias,
      },
      estadoHorasExtra: j.estadoHorasExtra,
      horasExtraAprobadas: j.horasExtraAprobadas,
    });
    porTrabajador.set(j.trabajadorId, dias);
  }
  const resultado = new Map<string, HorasExtraCierreTrabajador>();
  for (const [trabajadorId, dias] of porTrabajador) {
    const r = resumirPeriodoParaLiquidacion(dias);
    resultado.set(trabajadorId, { aprobadas: r.horasExtrasTotales, pendientes: r.horasExtrasPendientes });
  }
  return resultado;
}

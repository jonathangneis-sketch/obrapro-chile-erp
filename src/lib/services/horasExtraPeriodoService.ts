/**
 * ¿Quiénes tienen horas extra registradas en el mes? Solo para ADVERTIR antes
 * de la liquidación masiva, que no las calcula. Mira las dos fuentes: la
 * asistencia diaria (capataz) y las jornadas marcadas por QR.
 */
import { AsistenciaRepository } from "@/lib/repositories/AsistenciaRepository";
import { HRRepository } from "@/lib/repositories/HRRepository";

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

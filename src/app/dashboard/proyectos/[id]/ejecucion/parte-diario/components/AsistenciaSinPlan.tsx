import { AVISO_DOTACION_SIN_PLAN } from "@/lib/domain/billing/moduloAcceso";
import type { EstadoAsistencia, TrabajadorParteDiario } from "../store";

export const LABEL_FULL: Record<EstadoAsistencia, string> = {
  sin_registro: "Sin registro",
  presente: "Presente",
  ausente: "Ausente",
  licencia: "Licencia",
};

const AVISO_DOTACION_SIN_ROL =
  "Tu rol no ve la lista de trabajadores: la asistencia la registran el jefe de terreno, el gerente de proyecto o RR.HH.";

/** El plan o el rol no traen la dotación: se explica y se muestra lo guardado, sin editar. */
export function AsistenciaSinPlan({
  guardada,
  motivo = "plan",
}: {
  guardada: TrabajadorParteDiario[];
  motivo?: "plan" | "rol";
}) {
  return (
    <div className="space-y-4 text-cuerpo text-[var(--text-secondary)]">
      <p role="status">
        {motivo === "rol"
          ? AVISO_DOTACION_SIN_ROL
          : `${AVISO_DOTACION_SIN_PLAN} El resto del parte se llena y se guarda igual.`}
      </p>
      {guardada.length > 0 && (
        <>
          <p>La asistencia que ya tenía este parte se conserva:</p>
          <ul
            aria-label="Asistencia guardada"
            className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]"
          >
            {guardada.map((t) => (
              <li key={t.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="min-w-0 break-words text-[var(--text-primary)]">
                  {t.nombre} · {t.cargo}
                </span>
                <span>{LABEL_FULL[t.estado]}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

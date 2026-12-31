/**
 * Qué le falta al archivo Previred recién descargado, trabajador por trabajador.
 * Mientras la lista no esté vacía, el archivo no está listo para subir.
 */
import { AlertTriangle } from "lucide-react";
import type { TrabajadorIncompletoPrevired } from "@/lib/services/PreviredService";

export function RevisionArchivoPrevired({
  incompletos,
  advertencias,
}: {
  incompletos: readonly TrabajadorIncompletoPrevired[];
  advertencias: readonly string[];
}) {
  const color = incompletos.length > 0 ? "var(--status-error)" : "var(--status-warning)";
  return (
    <section
      role="alert"
      className="flex items-start gap-3 border p-4"
      style={{
        borderColor: `color-mix(in srgb, ${color} 30%, transparent)`,
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
      }}
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0" style={{ color }} aria-hidden />
      <div className="min-w-0 text-[13px] leading-relaxed text-[var(--text-secondary)]">
        <h2 className="m-0 text-[14px] font-bold text-[var(--text-primary)]">
          {incompletos.length > 0
            ? `Archivo incompleto: complétalo en Previred para ${incompletos.length} trabajador(es)`
            : "Revisa esto antes de subir el archivo"}
        </h2>
        {incompletos.length > 0 && (
          <ul className="mb-0 mt-2 list-disc space-y-1 pl-5">
            {incompletos.map((t) => (
              <li key={t.rut} className="break-words">
                <strong className="text-[var(--text-primary)]">{t.nombre}</strong> ({t.rut}): {t.motivos.join("; ")}.
              </li>
            ))}
          </ul>
        )}
        {advertencias.map((a) => (
          <p key={a} className="mb-0 mt-2">
            {a}
          </p>
        ))}
      </div>
    </section>
  );
}

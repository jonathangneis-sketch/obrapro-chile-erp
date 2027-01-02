import { MonitorSmartphone } from "lucide-react";

/**
 * Aviso para las planillas de verdad (Gantt, cubicación, memorias de cálculo,
 * flujo de caja, matriz de asistencia): en el celular se deslizan de lado a
 * propósito, porque partirlas en tarjetas les quita el sentido de fila y
 * columna. Solo se ve en pantallas de hasta 767 px.
 */
export function AvisoPlanillaCelular({ que = "Esta planilla" }: { que?: string }) {
  return (
    <p className="mb-4 flex items-start gap-2 rounded-xl bg-[var(--bg-relleno)] px-4 py-2 text-caption text-[var(--text-secondary)] @3xl/main:hidden">
      <MonitorSmartphone size={16} aria-hidden className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
      <span>
        {que} se lee mejor en tablet o computador. En el celular se desliza de lado.
      </span>
    </p>
  );
}

import { formatFechaCL } from "@/lib/utils/fechaChile";

/** Quienes terminaron en el período y todavía no tienen su última liquidación. */
export function AvisoTerminadosSinLiquidar({
  trabajadores,
}: {
  trabajadores: { id: string; nombre: string; fechaTerminoISO?: string }[];
}) {
  if (trabajadores.length === 0) return null;
  return (
    <div role="alert" className="border border-[var(--status-warning)] p-4 text-cuerpo text-[var(--text-primary)]">
      <strong>Terminaron este mes y falta su última liquidación:</strong>
      <ul className="mt-2 max-h-32 overflow-y-auto">
        {trabajadores.map((t) => (
          <li key={t.id} className="break-words">
            {t.nombre}, hasta el {formatFechaCL(t.fechaTerminoISO)}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[var(--text-secondary)]">
        El cierre de nómina no los incluye. Créala con «Nueva Liquidación»: sin ella, esos días no llegan a Previred ni
        al Libro de Remuneraciones. Si el finiquito ya incluyó esos días, no los pagues otra vez.
      </p>
    </div>
  );
}

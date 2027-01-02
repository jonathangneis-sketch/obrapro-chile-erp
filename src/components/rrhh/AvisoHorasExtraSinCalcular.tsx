/**
 * Aviso del pre-cierre: la generación masiva incluye solo las horas extra aprobadas en Asistencia.
 * `nombres`: `undefined` = revisando, `null` = no se pudo revisar.
 */
export function AvisoHorasExtraSinCalcular({ nombres }: { nombres: string[] | null | undefined }) {
  if (nombres && nombres.length === 0) return null;
  return (
    <div role="alert" className="border border-[var(--status-warning)] p-4 text-cuerpo text-[var(--text-primary)]">
      {nombres === undefined ? (
        "Revisando horas extra del período…"
      ) : nombres === null ? (
        "No pudimos revisar la asistencia. Los borradores incluyen solo las horas extra aprobadas que se logren leer: revísalas antes de emitir."
      ) : (
        <>
          <strong>Tienen horas extra registradas. El borrador incluye solo las aprobadas en Asistencia; las pendientes de aprobar o digitadas solo por el capataz no entran:</strong>
          <ul className="mt-2 max-h-32 overflow-y-auto">
            {nombres.map((n, i) => (
              <li key={`${n}-${i}`} className="break-words">{n}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

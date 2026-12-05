/**
 * Lista blanca de campos para rutas PUT/PATCH.
 *
 * Una ruta de edición nunca pasa el cuerpo del cliente tal cual a `update()`:
 * se copian solo los campos editables. Así `organizationId`, `id`, `creadoEn`
 * y cualquier otro campo de tenencia o de auditoría quedan fuera aunque el
 * cliente los envíe.
 */
export function soloCamposPermitidos<K extends string>(
  body: unknown,
  permitidos: readonly K[],
): Partial<Record<K, unknown>> {
  const salida: Partial<Record<K, unknown>> = {};
  if (body === null || typeof body !== "object" || Array.isArray(body)) return salida;
  const origen = body as Record<string, unknown>;
  for (const campo of permitidos) {
    if (Object.prototype.hasOwnProperty.call(origen, campo) && origen[campo] !== undefined) {
      salida[campo] = origen[campo];
    }
  }
  return salida;
}

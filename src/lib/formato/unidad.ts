const NUMERO_UNIDAD = new Intl.NumberFormat("es-CL", {
  maximumFractionDigits: 3,
});

/** Cantidad con unidad explícita; un valor ausente nunca se convierte a cero. */
export function formatUnidad(
  valor: number | null | undefined,
  unidad: string,
  vacio = "Sin registro",
): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return vacio;
  const texto = NUMERO_UNIDAD.format(valor);
  return unidad.trim() ? `${texto} ${unidad.trim()}` : texto;
}

export { esRutValido, limpiarRut, formatearRut, calcularDv } from "@/lib/rut";

/** RUT chileno con puntos y guion, preservando entradas incompletas sin inventar dígitos. */
export function formatRUT(
  rut: string | null | undefined,
  vacio = "Sin registro",
): string {
  const limpio = (rut ?? "").replace(/[^0-9kK]/g, "").toUpperCase();
  if (limpio.length < 2) return limpio ? (rut ?? limpio) : vacio;
  const cuerpo = limpio.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${cuerpo}-${limpio.slice(-1)}`;
}

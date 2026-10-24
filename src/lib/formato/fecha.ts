export {
  aFechaLocal,
  aInicioDeDia,
  diasHastaFecha,
  esFechaVencida,
  fechaISOChile,
  fechaISOLocal,
  fechaISOLocalMasDias,
  formatFechaCL,
  sumarDiasISO,
} from "@/lib/utils/fechaChile";

export function formatFechaConOpciones(
  valor: Date | string | number | null | undefined,
  opciones: Intl.DateTimeFormatOptions = {},
  vacio = "Sin registro",
): string {
  if (valor === null || valor === undefined || valor === "") return vacio;
  const fecha =
    valor instanceof Date
      ? valor
      : typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)
        ? new Date(`${valor}T12:00:00`)
        : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return vacio;
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    ...opciones,
  }).format(fecha);
}

/** Fecha y hora legibles en la zona oficial del producto. */
export function formatFechaHoraChile(
  valor: Date | string | number | null | undefined,
  vacio = "Sin registro",
): string {
  return formatFechaConOpciones(
    valor,
    {
      dateStyle: "short",
      timeStyle: "short",
    },
    vacio,
  );
}

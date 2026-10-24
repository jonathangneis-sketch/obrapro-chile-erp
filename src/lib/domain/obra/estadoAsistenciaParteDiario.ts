export type EstadoAsistenciaParteDiario =
  "sin_registro" | "presente" | "ausente" | "licencia";

const ESTADOS_VALIDOS: readonly EstadoAsistenciaParteDiario[] = [
  "sin_registro",
  "presente",
  "ausente",
  "licencia",
];

/** Missing attendance stays explicitly unrecorded; it is never inferred as present. */
export function estadoAsistenciaRegistrada(
  valor: string | null | undefined,
): EstadoAsistenciaParteDiario {
  return ESTADOS_VALIDOS.includes(valor as EstadoAsistenciaParteDiario)
    ? (valor as EstadoAsistenciaParteDiario)
    : "sin_registro";
}

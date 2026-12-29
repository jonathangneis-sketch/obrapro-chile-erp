/**
 * «Por resolver hoy» (inicio): qué filas hay y qué dice la línea del encabezado.
 *
 * Una lectura que falla nunca se convierte en cero: es `error`, y mientras haya
 * algo sin leer el encabezado no afirma que no hay pendientes.
 */
export type Lectura =
  | { estado: "cargando" }
  | { estado: "error" }
  | { estado: "ok"; cantidad: number };

export const CARGANDO: Lectura = { estado: "cargando" };
export const ERROR_LECTURA: Lectura = { estado: "error" };
export const leido = (cantidad: number): Lectura => ({ estado: "ok", cantidad });

export interface Pendiente {
  lectura: Lectura;
  /** Cómo se nombra en el encabezado: [singular, plural]. */
  nombre: readonly [string, string];
}

const MAXIMO_EN_LINEA = 3;

export function lineaPendientes(
  filas: readonly Pendiente[],
  extra: { cargando?: boolean; incompleto?: boolean } = {},
): string {
  const textos: string[] = [];
  for (const f of filas) {
    if (f.lectura.estado !== "ok" || f.lectura.cantidad <= 0) continue;
    const n = f.lectura.cantidad;
    textos.push(`${n} ${f.nombre[n === 1 ? 0 : 1]}`);
  }
  if (textos.length > 0) {
    const resto = textos.length - MAXIMO_EN_LINEA;
    return `Hoy: ${textos.slice(0, MAXIMO_EN_LINEA).join(" · ")}${resto > 0 ? ` y ${resto} más` : ""}.`;
  }
  if (extra.cargando || filas.some((f) => f.lectura.estado === "cargando")) {
    return "Revisando pendientes…";
  }
  if (extra.incompleto || filas.some((f) => f.lectura.estado === "error")) {
    return "No se pudieron revisar todos los pendientes.";
  }
  return "Sin pendientes registrados para hoy.";
}

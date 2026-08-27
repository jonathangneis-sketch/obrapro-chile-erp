/**
 * OBRAPRO CHILE — Selección del contrato vigente de un trabajador PARA UN
 * PERÍODO dado (no "vigente hoy").
 *
 * ── Por qué existe (auditoría 2026-08-21, tarea D) ──────────────────────
 * `PreviredService.generarArchivoCSV` necesita el `codigoPrevired` del
 * contrato que corresponde al PERÍODO que se está generando (ej. Previred de
 * junio 2026, generado en agosto 2026, con el trabajador ya renovado o
 * finiquitado desde entonces). Antes de este módulo, tanto `PreviredService`
 * como `ExportService`/`EnterpriseExportWidget` elegían el contrato de un
 * trabajador con heurísticas ciegas a la fecha del período: "el marcado
 * `vigente` hoy" o, en el caso más simple, "el primero que aparezca al
 * iterar" — ninguna de las dos es correcta para una liquidación de un
 * período distinto al actual.
 *
 * `resolverContratoVigentePorPeriodo` es la función PURA (sin I/O, sin
 * `Timestamp` de Firestore en su firma — recibe epoch-ms ya convertidos por
 * el llamador) que decide, entre todos los contratos históricos de UN
 * trabajador, cuál corresponde a un período "YYYY-MM":
 *
 *   1. Si algún contrato tiene su rango [fechaInicio, fechaTermino] (fin
 *      abierto = sigue vigente) solapado con el período, se usa ESE — es el
 *      caso normal y correcto.
 *   2. Si NINGÚN contrato solapa el período (dato incompleto: contratos sin
 *      fecha de término registrada correctamente, o el período pedido es
 *      anterior al primer contrato en el sistema), se cae al mismo criterio
 *      que existía antes de este módulo — preferir el contrato marcado
 *      `vigente`, y entre contratos del mismo estado, el de fecha de inicio
 *      más reciente — documentado como aproximación, no como dato exacto.
 */

export interface ContratoParaSeleccion {
  estadoContrato: string;
  /** epoch ms de `ContratoTrabajo.fechaInicio` (`Timestamp.toMillis()`). */
  fechaInicioMs: number;
  /** epoch ms de `ContratoTrabajo.fechaTermino`, o `undefined` si el contrato no tiene fecha de término (sigue vigente). */
  fechaTerminoMs?: number;
}

/** Rango [primer ms, último ms] de un período "YYYY-MM", en UTC. `null` si el período no tiene el formato esperado. */
export function periodoARangoMs(periodo: string): { desde: number; hasta: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo || "");
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = Number(m[2]); // 1-12
  const desde = Date.UTC(anio, mes - 1, 1, 0, 0, 0, 0);
  const hasta = Date.UTC(anio, mes, 1, 0, 0, 0, 0) - 1; // último ms del mes (mes+1, día 0, menos 1ms)
  return { desde, hasta };
}

/**
 * Entre los contratos de UN trabajador, resuelve el que corresponde a
 * `periodo` ("YYYY-MM") — ver el encabezado del archivo para el criterio
 * completo. Devuelve `undefined` solo si `contratos` está vacío.
 */
export function resolverContratoVigentePorPeriodo<T extends ContratoParaSeleccion>(
  contratos: T[],
  periodo: string,
): T | undefined {
  if (contratos.length === 0) return undefined;

  const rango = periodoARangoMs(periodo);
  const candidatosDelPeriodo = rango
    ? contratos.filter(
        (c) =>
          c.fechaInicioMs <= rango.hasta &&
          (c.fechaTerminoMs === undefined || c.fechaTerminoMs >= rango.desde),
      )
    : [];

  // Sin match por fecha (dato incompleto o período fuera de todo contrato
  // registrado): se cae al pool completo con el criterio "vigente + más
  // reciente" que ya existía — mejor una aproximación documentada que nada.
  const pool = candidatosDelPeriodo.length > 0 ? candidatosDelPeriodo : contratos;

  return pool.reduce<T | undefined>((mejor, actual) => {
    if (!mejor) return actual;
    const prefiereActual =
      (actual.estadoContrato === "vigente" && mejor.estadoContrato !== "vigente") ||
      (actual.estadoContrato === mejor.estadoContrato && actual.fechaInicioMs > mejor.fechaInicioMs);
    return prefiereActual ? actual : mejor;
  }, undefined);
}

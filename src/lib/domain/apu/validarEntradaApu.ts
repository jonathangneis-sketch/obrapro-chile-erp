/**
 * Validación de los números que llegan del cliente para un APU o un recurso.
 *
 * Si un número viene mal (texto, vacío, negativo, infinito), el cálculo del
 * costo daría NaN y ese NaN se guardaría en `costoDirecto` y en los subtotales.
 * Por eso se revisa ANTES de calcular y de guardar.
 */

export type ResultadoValidacion = { ok: true } | { ok: false; error: string };

const OK: ResultadoValidacion = { ok: true };

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

/** Número finito y mayor o igual a 0. */
export function esNumeroNoNegativo(valor: unknown): boolean {
  return esNumeroFinito(valor) && valor >= 0;
}

/** Número finito y mayor que 0. */
export function esNumeroPositivo(valor: unknown): boolean {
  return esNumeroFinito(valor) && valor > 0;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/**
 * Revisa las líneas (`detalles`) de un APU. Cada línea necesita un
 * `rendimiento` >= 0, un `factorAjuste` > 0 y un `recurso.precioSnapshot` >= 0.
 */
export function validarDetallesApu(detalles: unknown): ResultadoValidacion {
  if (!Array.isArray(detalles)) return { ok: false, error: "detalles inválido: debe ser una lista." };
  for (let i = 0; i < detalles.length; i++) {
    const linea = detalles[i];
    const n = i + 1;
    if (!esObjeto(linea)) return { ok: false, error: `detalle ${n} inválido.` };
    if (!esNumeroNoNegativo(linea.rendimiento)) {
      return { ok: false, error: `rendimiento inválido en el detalle ${n}: debe ser un número mayor o igual a 0.` };
    }
    if (!esNumeroPositivo(linea.factorAjuste)) {
      return { ok: false, error: `factorAjuste inválido en el detalle ${n}: debe ser un número mayor que 0.` };
    }
    const recurso = linea.recurso;
    if (!esObjeto(recurso) || !esNumeroNoNegativo(recurso.precioSnapshot)) {
      return {
        ok: false,
        error: `precioSnapshot inválido en el detalle ${n}: debe ser un número mayor o igual a 0.`,
      };
    }
  }
  return OK;
}

/**
 * Revisa lo que el cliente manda al crear o editar un APU. Solo se revisan los
 * campos que vienen en el cuerpo (en una edición parcial el resto no cambia).
 */
export function validarEntradaApu(cuerpo: unknown): ResultadoValidacion {
  if (!esObjeto(cuerpo)) return { ok: false, error: "Cuerpo inválido." };

  const leyes = cuerpo.leyesSocialesPct;
  if (leyes !== undefined && leyes !== null && !esNumeroNoNegativo(leyes)) {
    return { ok: false, error: "leyesSocialesPct inválido: debe ser un número mayor o igual a 0." };
  }

  if (cuerpo.detalles !== undefined && cuerpo.detalles !== null) {
    return validarDetallesApu(cuerpo.detalles);
  }
  return OK;
}

/** Revisa el `precioBase` de un recurso cuando viene en el cuerpo. */
export function validarEntradaRecurso(cuerpo: unknown): ResultadoValidacion {
  if (!esObjeto(cuerpo)) return { ok: false, error: "Cuerpo inválido." };
  if (cuerpo.precioBase !== undefined && !esNumeroNoNegativo(cuerpo.precioBase)) {
    return { ok: false, error: "precioBase inválido: debe ser un número mayor o igual a 0." };
  }
  return OK;
}

/**
 * Correlativo de Estados de Pago (EDP) por proyecto.
 *
 * El contador vive en `proyectos/{id}/contadores/edp` (`{ ultimo }`) y se mueve
 * dentro de la misma transacción que escribe el EDP (`crearEdpAction`): dos
 * personas creando a la vez no reciben el mismo número. Misma idea que el de OC
 * (`correlativoOC.ts`): si el contador falta (obras anteriores al contador) o
 * quedó atrás de los EDP que ya existen, partir de 1 chocaría con un número
 * usado. Por eso el siguiente nunca es menor que el mayor `numeroEdp` existente + 1.
 *
 * Lógica pura: sin Firebase ni React.
 */

/** Mayor `numeroEdp` entero positivo entre los valores dados (0 si no hay ninguno). */
export function mayorNumeroEdp(numeros: readonly unknown[]): number {
  let max = 0;
  for (const bruto of numeros) {
    const n =
      typeof bruto === "number"
        ? bruto
        : typeof bruto === "string" && bruto.trim() !== ""
          ? Number(bruto)
          : NaN;
    if (Number.isInteger(n) && n > max) max = n;
  }
  return max;
}

/**
 * Siguiente correlativo: lo que diga el contador (si es válido) y nunca menos
 * que el mayor existente + 1. Un contador adelantado deja un hueco (no se
 * reutilizan números); uno atrasado no repite un número ya emitido.
 */
export function siguienteNumeroEdp(
  contador: { ultimo?: unknown } | null | undefined,
  mayorExistente: number,
): number {
  const ultimo = Number(contador?.ultimo);
  const segunContador = Number.isInteger(ultimo) && ultimo >= 0 ? ultimo + 1 : 1;
  const segunExistentes =
    Number.isInteger(mayorExistente) && mayorExistente >= 0 ? mayorExistente + 1 : 1;
  return Math.max(segunContador, segunExistentes);
}

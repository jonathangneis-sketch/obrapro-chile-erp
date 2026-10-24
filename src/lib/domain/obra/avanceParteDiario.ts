export interface AvanceDiarioPartida {
  partidaId: string;
  cantidadHoy: number;
}

export interface DeltaAvancePartida {
  partidaId: string;
  delta: number;
}

/**
 * Calcula los cambios que deben aplicarse al acumulado presupuestario cuando
 * se reemplaza el avance diario guardado por el avance nuevo. La transacción
 * que persiste el parte debe leer el snapshot anterior y aplicar estos deltas.
 */
export function calcularDeltasAvanceParteDiario(
  anterior: readonly AvanceDiarioPartida[],
  nuevo: readonly AvanceDiarioPartida[],
): DeltaAvancePartida[] {
  const sumarPorPartida = (lineas: readonly AvanceDiarioPartida[]) => {
    const cantidades = new Map<string, number>();
    for (const linea of lineas) {
      if (
        !linea.partidaId.trim() ||
        !Number.isFinite(linea.cantidadHoy) ||
        linea.cantidadHoy < 0
      ) {
        throw new Error("cantidadHoy debe ser finita y mayor o igual a cero");
      }
      cantidades.set(
        linea.partidaId,
        (cantidades.get(linea.partidaId) ?? 0) + linea.cantidadHoy,
      );
    }
    return cantidades;
  };

  const cantidadesAnteriores = sumarPorPartida(anterior);
  const cantidadesNuevas = sumarPorPartida(nuevo);
  const partidaIds = new Set([
    ...cantidadesAnteriores.keys(),
    ...cantidadesNuevas.keys(),
  ]);

  return [...partidaIds].sort().flatMap((partidaId) => {
    const delta =
      (cantidadesNuevas.get(partidaId) ?? 0) -
      (cantidadesAnteriores.get(partidaId) ?? 0);
    return delta === 0 ? [] : [{ partidaId, delta }];
  });
}

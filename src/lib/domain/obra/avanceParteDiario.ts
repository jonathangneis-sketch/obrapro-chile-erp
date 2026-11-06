export interface AvanceDiarioPartida {
  partidaId: string;
  cantidadHoy: number;
}

export interface DeltaAvancePartida {
  partidaId: string;
  delta: number;
}

/**
 * Porcentaje de avance que corresponde a un metrado acumulado. Es la misma
 * relación que declara `types/programacion.ts` y usa `programacionService`
 * (cantidadEjecutada / cantidad × 100), acotada a 0–100.
 *
 * Devuelve `null` cuando la cantidad de contrato no permite dividir (0,
 * negativa o no finita): en ese caso no se inventa un porcentaje y el campo
 * `avancePct` existente se deja intacto.
 */
export function calcularAvancePctDesdeMetrado(
  cantidadEjecutada: number,
  cantidadContrato: number,
): number | null {
  if (
    !Number.isFinite(cantidadEjecutada) ||
    !Number.isFinite(cantidadContrato) ||
    cantidadContrato <= 0
  ) {
    return null;
  }
  return Math.min(100, Math.max(0, (cantidadEjecutada / cantidadContrato) * 100));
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

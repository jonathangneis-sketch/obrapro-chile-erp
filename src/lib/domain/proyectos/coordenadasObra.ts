/**
 * Coordenadas de una obra para consultar el clima (función pura).
 *
 * Antes el Parte Diario consultaba el clima de Santiago (-33,4489 / -70,6693)
 * cuando la obra no tenía coordenadas, y lo anotaba como si fuera el de la obra:
 * una obra en Puerto Montt quedaba con el clima de Santiago en el libro de obra.
 * Sin coordenadas válidas no se consulta: el clima se anota a mano.
 */

export interface CoordenadasObra {
  lat: number;
  lng: number;
}

export const MENSAJE_OBRA_SIN_UBICACION =
  "La obra no tiene ubicación registrada: anota el clima a mano.";

/**
 * Devuelve las coordenadas si son utilizables; null si faltan, están fuera de
 * rango o son (0, 0), que es un valor de relleno y no una obra real.
 */
export function coordenadasValidas(
  lat: number | null | undefined,
  lng: number | null | undefined,
): CoordenadasObra | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

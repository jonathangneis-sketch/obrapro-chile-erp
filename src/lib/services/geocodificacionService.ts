/**
 * Geocodificación de direcciones chilenas vía el proxy autenticado `/api/geocode`
 * (Nominatim). Uso desde el navegador. Devuelve `null` ante cualquier fallo: las
 * coordenadas son un complemento (mapa de obras), nunca un requisito para guardar.
 *
 * El proxy tiene rate limit de 10 req/min por IP: quien geocodifique en lote debe
 * espaciar las llamadas (ver `mapa/page.tsx`).
 */

export interface Coordenadas {
  lat: number;
  lng: number;
}

interface ResultadoNominatim {
  lat?: string;
  lon?: string;
}

/** Arma la consulta más específica disponible: dirección, comuna, región, Chile. */
export function consultaDireccion(partes: {
  direccion?: string;
  comuna?: string;
  region?: string;
}): string {
  const direccion = partes.direccion?.trim();
  const limpia = direccion && direccion.toLowerCase() !== "no especificada" ? direccion : "";
  return [limpia, partes.comuna?.trim(), partes.region?.trim(), "Chile"]
    .filter(Boolean)
    .join(", ");
}

export async function geocodificar(
  consulta: string,
  idToken: string,
  timeoutMs = 6000,
): Promise<Coordenadas | null> {
  if (!consulta || consulta.length < 3) return null;
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(consulta)}`, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ResultadoNominatim[];
    const primero = Array.isArray(data) ? data[0] : undefined;
    const lat = Number(primero?.lat);
    const lng = Number(primero?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}

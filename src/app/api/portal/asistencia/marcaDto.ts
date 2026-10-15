/**
 * Forma única con la que `/api/portal/asistencia` entrega una marca al portal.
 *
 * Las marcas reales guardan `timestamp` en milisegundos, pero hay datos con un
 * Timestamp de Firestore (el tipo `MarcajeAsistencia` lo declara así) y la
 * pantalla no puede enterarse de esa diferencia: antes mostraba «Invalid Date»
 * o se caía con `RangeError: Invalid time value`. Acá todo se normaliza a
 * milisegundos + día calendario de Chile, y se agrega el comprobante (código
 * corto de verificación y obra) que la Res. Exenta N°38 de la DT exige poder
 * mostrarle al trabajador.
 */
import { aFecha, claveDia } from "@/lib/portal/fechas";

export const TIPOS_MARCA = ["entrada", "inicio_colacion", "fin_colacion", "salida"] as const;
export type TipoMarca = (typeof TIPOS_MARCA)[number];

export interface MarcaDTO {
  id: string;
  tipo: TipoMarca | string;
  /** Milisegundos desde 1970. */
  timestamp: number;
  /** Día calendario en Chile, `yyyy-mm-dd`. */
  fechaISO: string;
  obraId: string | null;
  obra: string | null;
  /** Código corto de verificación (8 caracteres del hash). */
  codigo: string | null;
  /** Hash completo de la marca (SHA-256). */
  hash: string | null;
  /** `true` si se marcó sin conexión y se envió después. */
  offline: boolean;
  /** `true` si la marca guardó la ubicación. */
  conGps: boolean;
  dentroGeocerca: boolean | null;
}

/** Los primeros 8 caracteres del hash, en mayúsculas: el mismo código que ve RRHH en el panel. */
export function codigoCorto(hash: unknown): string | null {
  if (typeof hash !== "string") return null;
  const limpio = hash.trim();
  return limpio.length >= 8 ? limpio.slice(0, 8).toUpperCase() : null;
}

/** Convierte un documento de `marcajes_asistencia` en el DTO del portal, o `null` si no tiene hora válida. */
export function marcaADto(id: string, data: Record<string, unknown>, obra: string | null): MarcaDTO | null {
  const fecha = aFecha(data.timestamp) ?? aFecha(data._serverTimestamp);
  if (!fecha) return null;
  const timestamp = fecha.getTime();
  const fechaISO = claveDia(fecha) ?? (typeof data.fechaISO === "string" ? data.fechaISO : "");
  if (!fechaISO) return null;
  return {
    id,
    tipo: typeof data.tipo === "string" ? data.tipo : "",
    timestamp,
    fechaISO,
    obraId: typeof data.proyectoId === "string" && data.proyectoId ? data.proyectoId : null,
    obra,
    codigo: codigoCorto(data.hash),
    hash: typeof data.hash === "string" && data.hash ? data.hash : null,
    offline: data.metodo === "portal_offline",
    conGps: data.geolocalizacion != null,
    dentroGeocerca: typeof data.dentroGeocerca === "boolean" ? data.dentroGeocerca : null,
  };
}

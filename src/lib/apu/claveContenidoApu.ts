import type { APU } from "@/types/apu";

/**
 * Huella del CONTENIDO editable de un APU: ignora lo que pone el servidor al
 * guardar (`costoDirecto` recalculado y `actualizadoEn`).
 *
 * Por qué existe: el autoguardado del lienzo se dispara cuando cambia el APU.
 * Al terminar de guardar, la respuesta del servidor se vuelca en el estado
 * (costo y fecha), lo que cambiaba el APU y volvía a disparar el guardado: un
 * guardado nuevo cada ~1,5 s mientras la pantalla estuviera abierta. Comparando
 * esta huella, solo se guarda cuando cambió algo que la persona editó.
 */
export function claveContenidoApu(apu: APU): string {
  return JSON.stringify({ ...apu, costoDirecto: 0, actualizadoEn: "" });
}

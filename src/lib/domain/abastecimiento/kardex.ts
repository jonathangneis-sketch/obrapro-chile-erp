import { TIPO_MOVIMIENTO_LABEL, type MovimientoBodega } from "@/types/bodega";

/** Tope de movimientos que lee el Kardex (la pantalla solo tiene los últimos 100 en memoria). */
export const KARDEX_MAX_MOVIMIENTOS = 5000;

export const ENCABEZADOS_KARDEX = [
  "Fecha", "Ítem", "Tipo", "Cantidad", "Stock Anterior", "Stock Resultante",
  "OC", "Partida", "Responsable", "Observación",
] as const;

/**
 * Filas del Kardex, de la más nueva a la más antigua. El tipo usa la etiqueta
 * del dominio (un AJUSTE salía como «Salida» con el ternario anterior).
 */
export function filasKardex(
  movimientos: readonly Pick<
    MovimientoBodega,
    | "fecha" | "itemNombre" | "tipo" | "cantidad" | "stockAnterior" | "stockResultante"
    | "ocNumero" | "partidaCodigo" | "responsableNombre" | "observacion"
  >[],
  fmtFecha: (fecha: unknown) => string,
): string[][] {
  const ms = (f: unknown) => (f as { toMillis?: () => number })?.toMillis?.() ?? 0;
  return [...movimientos]
    .sort((a, b) => ms(b.fecha) - ms(a.fecha))
    .map((m) => [
      fmtFecha(m.fecha),
      m.itemNombre,
      TIPO_MOVIMIENTO_LABEL[m.tipo] ?? String(m.tipo),
      String(m.cantidad),
      String(m.stockAnterior),
      String(m.stockResultante),
      m.ocNumero ?? "",
      m.partidaCodigo ?? "",
      m.responsableNombre ?? "",
      m.observacion ?? "",
    ]);
}

/** ¿La lectura llegó al tope? Entonces el Kardex no es el historial completo y hay que decirlo. */
export function kardexTruncado(leidos: number, tope = KARDEX_MAX_MOVIMIENTOS): boolean {
  return leidos >= tope;
}

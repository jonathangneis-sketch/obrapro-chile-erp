// ⚠ Unificación 4-ago-2026 (auditoría end-to-end): este archivo tenía su
// propio tipo `EstadoPago` (campo `numeroEDP`) compitiendo con
// `EstadoDePago` de `./finanzas` (campo `numeroEdp`) sobre la MISMA
// colección Firestore `proyectos/{id}/estados_de_pago` — dos `orderBy`
// distintos sobre el mismo campo hacían que un EDP creado por una pantalla
// pudiera desaparecer silenciosamente de la otra. El tipo canónico único es
// ahora `EstadoDePago` (`@/types/finanzas`), que incorpora `lineas` y
// `subcontratoId` como campos opcionales. `LineaEDP`/`EstadoEDP` se
// conservan aquí porque siguen siendo el modelo de detalle por partida.

export type EstadoEDP = "BORRADOR" | "EN_REVISION" | "APROBADO" | "FACTURADO";

export interface LineaEDP {
  partidaId: string;
  codigoPartida: string;
  descripcionPartida: string;
  unidad: string;
  precioUnitario: number;
  cantidadTotal: number;
  cantidadEjecutadaAnterior: number; // Histórico antes de este corte
  cantidadEjecutadaPeriodo: number; // Avance real a cobrar (Progreso de este mes)
  cantidadAcumulada: number; // Anterior + Periodo
  montoCobrarPeriodo: number; // cantidadEjecutadaPeriodo * precioUnitario
  /**
   * Cantidad ejecutada por sobre lo contratado que NO se cobró (D07-03).
   * Si existe, la partida pasó el contrato: hay que tramitar un adicional
   * aprobado por el mandante antes de cobrar ese exceso.
   */
  cantidadExcedidaSinCobrar?: number;
}

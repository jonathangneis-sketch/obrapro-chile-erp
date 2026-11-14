/**
 * ObraPro Chile — Tipos de Dominio: Bodega
 * Módulo: Inventario + Recepción de OC + Movimientos
 */

import type { Timestamp } from "firebase/firestore";
import type { NovedadLineaEntrada } from "@/lib/domain/abastecimiento/novedadesRecepcion";

// ── Item de inventario ────────────────────────────────────────────────────────

export interface ItemBodega {
  id: string;
  proyectoId: string;
  /**
   * Vínculo al maestro de recursos (`Resource.id` de `@/types/apu`, colección
   * `organizaciones/{orgId}/recursos`).
   *
   * ── Por qué existe (07-ago-2026) ──────────────────────────────────────────
   * Hasta ahora el único nexo entre el catálogo de precios (lo que el APU
   * usa para presupuestar) y la bodega (lo que físicamente hay) era el campo
   * `nombre`, texto libre. Es decir: "Cemento Portland 25kg" en el APU y
   * "Cemento Portland 25 kg" en bodega (un espacio de diferencia) eran dos
   * materiales distintos para el sistema, sin que nada lo advirtiera.
   *
   * Consecuencia: no se podía responder con certeza "¿cuánto del cemento
   * presupuestado llevo consumido?", que es justamente la pregunta que
   * justifica el circuito APU → Compra → Bodega → Costo.
   *
   * Opcional a propósito: los ítems creados antes de este cambio no lo
   * tienen, y no todo lo que entra a bodega proviene del catálogo (compras
   * puntuales, sobrantes de otra obra). Cuando está presente, es la clave
   * canónica; `nombre` pasa a ser solo la etiqueta legible.
   */
  recursoId?: string;
  /** Código del recurso (ej. MAT-0001), desnormalizado para listados y
   *  auditoría — mismo criterio que `itemNombre`/`ocNumero` en MovimientoBodega. */
  recursoCodigo?: string;
  nombre: string;
  descripcion?: string;
  unidad: string;
  stockActual: number;
  stockCritico: number; // alerta cuando stockActual <= stockCritico
  precioUnitarioRef: number; // precio de referencia (última OC)
  /**
   * Costo promedio ponderado móvil (PPM) del stock existente.
   *
   * ── Por qué no basta `precioUnitarioRef` (ago-2026) ─────────────────────
   * `precioUnitarioRef` es el precio de la ÚLTIMA compra, y usarlo para
   * valorizar el inventario produce un error que crece justo cuando más
   * importa: comprar 10 sacos caros de urgencia revalorizaba los 1.000 sacos
   * baratos que ya estaban en bodega, inflando el inventario y el costo
   * imputado a las partidas sin que hubiera entrado un peso de valor.
   *
   * `costoPromedio` lo recalcula `recalcularCostoPromedio()` en cada
   * recepción (ver `src/lib/domain/abastecimiento/costeoInventario.ts`) y es
   * la base correcta para valorizar y para imputar costo a las partidas.
   *
   * Opcional: los ítems anteriores a esta fecha no lo tienen. La vista de
   * Inventario Valorizado cae a `precioUnitarioRef` para esos y los marca
   * explícitamente como "costo estimado" en vez de mezclarlos en silencio.
   */
  costoPromedio?: number;
  /**
   * Cantidad del stock actual cuyo costo YA se imputó a una partida al
   * recibirlo contra una OC con partida. Una salida hacia una partida consume
   * primero este saldo sin imputar costo de nuevo (evita contar dos veces el
   * mismo material: al recibir y al despachar). Ver `imputacionSalida`.
   */
  stockImputado?: number;
  /**
   * Desglose de `stockImputado` por partida a la que se imputó al recibir
   * ({ partidaId: { cantidad, monto } }). Si el material sale hacia otra
   * partida, su costo se traslada a esa (ver `imputacionSalidaConTraslado`).
   */
  imputadoPorPartida?: Record<string, { cantidad: number; monto: number }>;
  ocReferencia?: string; // última OC que abasteció este ítem
  partidasVinculadas: string[]; // IDs de partidas APU que consumen este material
  categoria?: string; // "hormigón", "acero", "eléctrico", etc.
  creadoEn: Timestamp;
  actualizadoEn: Timestamp;
}

export type ItemBodegaInput = Omit<
  ItemBodega,
  | "id"
  | "proyectoId"
  | "stockActual"
  | "stockImputado"
  | "imputadoPorPartida"
  | "costoPromedio"
  | "ocReferencia"
  | "creadoEn"
  | "actualizadoEn"
>;

// ── Movimiento ────────────────────────────────────────────────────────────────

export type TipoMovimiento = "ENTRADA" | "SALIDA" | "AJUSTE";

export const TIPO_MOVIMIENTO_LABEL: Record<TipoMovimiento, string> = {
  ENTRADA: "Entrada",
  SALIDA: "Salida",
  AJUSTE: "Ajuste",
};

export const TIPO_MOVIMIENTO_COLOR: Record<TipoMovimiento, string> = {
  ENTRADA: "var(--status-success)", // green
  SALIDA: "var(--status-error)", // red
  AJUSTE: "var(--status-warning)", // amber
};

export interface MovimientoBodega {
  id: string;
  proyectoId: string;
  itemId: string;
  itemNombre: string; // desnormalizado
  tipo: TipoMovimiento;
  cantidad: number; // siempre positivo; la dirección la da el tipo
  stockAnterior: number;
  stockResultante: number;
  ocId?: string; // si viene de recepción de OC
  ocNumero?: string; // desnormalizado
  responsableUid: string;
  responsableNombre: string; // desnormalizado
  partidaId?: string; // Enlace obligatorio para SALIDA
  partidaCodigo?: string; // Desnormalizado para auditoría
  observacion?: string;
  /** Costo (CLP neto) imputado a la partida en este movimiento. 0 si ya se imputó al recibir. */
  costoImputado?: number;
  fecha: Timestamp;
}

// ── Recepción de OC ───────────────────────────────────────────────────────────

export interface ItemRecepcion {
  itemOCId: string; // id del ItemOC en la OC
  /**
   * Recurso del catálogo maestro que se está recibiendo (`Resource.id`).
   * Se propaga desde `ItemOC.recursoId` y es la clave con la que
   * `procesarRecepcionOC` identifica el ítem de bodega — ver el comentario de
   * esa función sobre por qué emparejar por nombre era frágil.
   */
  recursoId?: string;
  recursoCodigo?: string;
  descripcion: string;
  unidad: string;
  cantidadPedida: number;
  cantidadRecibida: number; // puede ser parcial
}

export interface RecepcionOC {
  ocId: string;
  ocNumero: string;
  proyectoId: string;
  items: ItemRecepcion[];
  observacion?: string;
  /** Folio de la guía de despacho (DTE 52). Obligatorio si hay rechazos o excedentes. */
  guiaDespachoFolio?: string;
  /** Ruta en Storage de la foto de la guía (obras/{org}/{proyecto}/recepciones/...). */
  guiaFotoRuta?: string;
  /** Material que llegó y NO entra a bodega: rechazos (merma) y excedentes. */
  novedades?: NovedadLineaEntrada[];
  responsableUid: string;
  responsableNombre: string;
  fechaRecepcion: Timestamp;
}

// ── Alertas ───────────────────────────────────────────────────────────────────

export interface AlertaBodega {
  itemId: string;
  itemNombre: string;
  unidad: string;
  stockActual: number;
  stockCritico: number;
  deficit: number; // stockCritico - stockActual
}

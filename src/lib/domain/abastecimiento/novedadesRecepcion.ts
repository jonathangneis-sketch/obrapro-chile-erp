/**
 * Novedades de una recepción de OC: lo que llegó y NO entra a bodega.
 *
 * La regla dura ya vive en `planificarRecepcion`: nunca se acepta más de lo
 * pendiente en la OC. Pero en terreno pasan dos cosas que antes solo se podían
 * anotar en una observación libre (y se perdían):
 *
 *  - RECHAZO (merma): llegó material dañado o que no corresponde. No entra a
 *    stock ni al costo; la línea sigue pendiente para que el proveedor reponga.
 *    Exige motivo.
 *  - EXCEDENTE: llegó más de lo pendiente. No entra a stock ni al costo (no
 *    tiene OC que lo respalde); queda registrado para que Compras decida si se
 *    devuelve o se emite una OC complementaria. Exige justificación escrita.
 *
 * La guía de despacho (documento tributario electrónico tipo 52) se identifica
 * por su folio, un número entero. Si hay novedades, el folio es obligatorio:
 * es el documento con que se reclama al proveedor.
 *
 * Función PURA: sin I/O. La valida el cliente (para avisar antes) y la vuelve a
 * validar la Server Action dentro de la transacción.
 */
import { pendienteDeItem, type ItemOCRecepcionable } from "./recepcionOC";

export const MOTIVOS_RECHAZO = [
  "dañado",
  "no corresponde a lo pedido",
  "fuera de especificación",
  "vencido",
] as const;
export type MotivoRechazo = (typeof MOTIVOS_RECHAZO)[number];

/** Largo mínimo de la justificación de un excedente (una frase, no «ok»). */
export const LARGO_MIN_JUSTIFICACION = 10;

export interface NovedadLineaEntrada {
  itemOCId: string;
  cantidadRechazada?: number;
  motivoRechazo?: string;
  cantidadExcedente?: number;
  justificacionExcedente?: string;
}

export interface NovedadRecepcion {
  itemOCId: string;
  descripcion: string;
  unidad?: string;
  tipo: "rechazo" | "excedente";
  cantidad: number;
  /** Motivo del rechazo o justificación del excedente. */
  detalle: string;
}

export interface ResultadoNovedades {
  novedades: NovedadRecepcion[];
  errores: string[];
}

/** Folio de guía de despacho: solo dígitos, 1 a 10 (folio DTE). Vacío = sin folio. */
export function normalizarFolioGuia(folio: unknown): string {
  if (typeof folio !== "string" && typeof folio !== "number") return "";
  return String(folio).replace(/[.\s]/g, "").trim();
}

export function folioGuiaValido(folio: string): boolean {
  return /^\d{1,10}$/.test(folio) && Number(folio) > 0;
}

const cantidadValida = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function analizarNovedadesRecepcion(
  itemsOC: readonly ItemOCRecepcionable[],
  entrada: readonly NovedadLineaEntrada[],
  folioGuia: string,
): ResultadoNovedades {
  const porId = new Map(itemsOC.map((i) => [i.id, i]));
  const novedades: NovedadRecepcion[] = [];
  const errores: string[] = [];

  for (const l of entrada) {
    const item = porId.get(l.itemOCId);
    if (!item) {
      errores.push("Una novedad no corresponde a un ítem de la OC.");
      continue;
    }
    const rechazada = cantidadValida(l.cantidadRechazada);
    const excedente = cantidadValida(l.cantidadExcedente);
    if (rechazada === null || excedente === null) {
      errores.push(`"${item.descripcion}": la cantidad de la novedad no es válida.`);
      continue;
    }

    if (rechazada > 0) {
      const motivo = (l.motivoRechazo ?? "").trim();
      if (!(MOTIVOS_RECHAZO as readonly string[]).includes(motivo)) {
        errores.push(`"${item.descripcion}": indica el motivo del rechazo.`);
      } else {
        novedades.push({
          itemOCId: item.id,
          descripcion: item.descripcion,
          unidad: item.unidad,
          tipo: "rechazo",
          cantidad: rechazada,
          detalle: motivo,
        });
      }
    }

    if (excedente > 0) {
      const just = (l.justificacionExcedente ?? "").trim();
      if (just.length < LARGO_MIN_JUSTIFICACION) {
        errores.push(
          `"${item.descripcion}": el excedente exige una justificación (mínimo ${LARGO_MIN_JUSTIFICACION} caracteres).`,
        );
      } else {
        novedades.push({
          itemOCId: item.id,
          descripcion: item.descripcion,
          unidad: item.unidad,
          tipo: "excedente",
          cantidad: excedente,
          detalle: just.slice(0, 300),
        });
      }
    }
  }

  if (novedades.length > 0 && !folioGuiaValido(folioGuia)) {
    errores.push("Con rechazos o excedentes, el folio de la guía de despacho es obligatorio.");
  }
  if (folioGuia && !folioGuiaValido(folioGuia)) {
    errores.push("El folio de la guía de despacho debe ser un número.");
  }

  return { novedades, errores };
}

/**
 * Un excedente solo tiene sentido si la línea se recibe completa en este lote:
 * si aún queda saldo pendiente, lo que «sobra» debería entrar como recepción
 * normal. Devuelve los ítems donde se declaró excedente sin completar lo pendiente.
 */
export function excedentesSinCompletar(
  itemsOC: readonly ItemOCRecepcionable[],
  recibidoPorItem: ReadonlyMap<string, number>,
  novedades: readonly NovedadRecepcion[],
): string[] {
  const porId = new Map(itemsOC.map((i) => [i.id, i]));
  return novedades
    .filter((n) => n.tipo === "excedente")
    .filter((n) => {
      const item = porId.get(n.itemOCId);
      if (!item) return false;
      return (recibidoPorItem.get(n.itemOCId) ?? 0) < pendienteDeItem(item) - 1e-9;
    })
    .map((n) => n.descripcion);
}

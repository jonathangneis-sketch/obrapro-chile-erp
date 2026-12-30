import { calcularAvancePctDesdeMetrado } from "@/lib/domain/obra/avanceParteDiario";

export interface PartidaEditable {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  /** Partida armada con un APU. */
  itemId?: string;
  cantidadEjecutada?: number;
  /** Cobrado en estados de pago aprobados. */
  cantidadFacturada?: number;
}

type Editados = Partial<Pick<PartidaEditable, "codigo" | "descripcion" | "unidad" | "cantidad" | "precioUnitario">>;

export type ResultadoCambioPartida =
  | { ok: true; cambios: Editados & { subtotal: number; avancePct?: number }; aviso: string | null }
  | { ok: false; error: string };

const num = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 3 });

/**
 * Cambio de una partida del presupuesto desde la fila. Devuelve SOLO los campos
 * que cambian: guardar la fila completa pisaba con datos viejos el costo o el
 * avance que hubiera entrado mientras se editaba.
 *
 * - Con APU, la unidad y el precio salen del APU: aquí no se tocan.
 * - No puede quedar bajo lo ya cobrado en estados de pago aprobados.
 * - El % de avance se recalcula con lo ejecutado: 50 m3 hechos son 50 % de 100
 *   y 25 % de 200.
 */
export function cambiarPartida(p: PartidaEditable, editados: Editados): ResultadoCambioPartida {
  const { unidad, precioUnitario, ...resto } = editados;
  const cambios: Editados = p.itemId ? resto : { ...resto, unidad, precioUnitario };
  for (const k of Object.keys(cambios) as (keyof Editados)[]) if (cambios[k] === undefined) delete cambios[k];

  const cantidad = cambios.cantidad ?? p.cantidad;
  const precio = cambios.precioUnitario ?? p.precioUnitario;
  if (!Number.isFinite(cantidad) || cantidad < 0) return { ok: false, error: "La cantidad debe ser un número mayor o igual a cero." };
  if (!Number.isFinite(precio) || precio < 0) return { ok: false, error: "El precio debe ser un número mayor o igual a cero." };

  const cobrado = p.cantidadFacturada ?? 0;
  if (cantidad < p.cantidad && cantidad < cobrado) {
    return { ok: false, error: `Ya se cobraron ${num(cobrado)} ${p.unidad} en estados de pago aprobados: la cantidad no puede ser menor.` };
  }
  const ejecutada = p.cantidadEjecutada ?? 0;
  const avancePct =
    cantidad !== p.cantidad && ejecutada > 0 ? calcularAvancePctDesdeMetrado(ejecutada, cantidad) : null;
  return {
    ok: true,
    cambios: { ...cambios, subtotal: cantidad * precio, ...(avancePct === null ? {} : { avancePct }) },
    aviso:
      cantidad !== p.cantidad && cantidad < ejecutada
        ? `Los partes diarios suman ${num(ejecutada)} ${p.unidad} ejecutados, más que la nueva cantidad.`
        : null,
  };
}

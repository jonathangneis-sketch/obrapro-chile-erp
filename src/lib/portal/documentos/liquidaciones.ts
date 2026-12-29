/**
 * Liquidaciones tal como las ve el trabajador en Remuneraciones. Lógica pura:
 * agrupación por año y filas de haberes y descuentos.
 */
import { resolverItemsDescuentos, resolverItemsNoImponibles, type ItemLiquidacion } from "@/lib/domain/hr/itemsLiquidacion";

/** Línea adicional de la liquidación (bono, anticipo…), tal como quedó guardada. */
export interface ItemPortal {
  concepto: string;
  monto: number;
}

export interface DescuentoPrevisionalPortal {
  porcentaje: number;
  monto: number;
  institucion: string | null;
}

export interface LiquidacionPortal {
  id: string;
  periodo: string;
  estado: string;
  alcanceLiquido: number;
  totalHaberes: number;
  totalDescuentos: number;
  sueldoBase: number;
  horasExtrasMonto: number;
  gratificacionLegal: number;
  asignacionMovilizacion: number;
  asignacionColacion: number;
  viaticos: number;
  descuentoAFP: DescuentoPrevisionalPortal;
  descuentoSalud: DescuentoPrevisionalPortal;
  descuentoSeguroCesantia: number;
  impuestoUnico: number;
  otrosDescuentos: number;
  itemsHaberesImponibles?: ItemPortal[];
  itemsHaberesNoImponibles?: ItemPortal[];
  itemsDescuentosAdicionales?: ItemPortal[];
  emitidaEn: string | null;
  firmadaEn: string | null;
  tienePdf: boolean;
  contenidoHash: string | null;
}

export interface FilaMonto {
  etiqueta: string;
  monto: number;
}

/** Solo se muestran los conceptos que tuvieron monto ese mes. */
const conMonto = (filas: FilaMonto[]) => filas.filter((f) => f.monto > 0);

/**
 * El detalle tiene que sumar el total guardado. Nada se recalcula: si queda una
 * diferencia (un concepto que esta pantalla no conoce), se muestra como línea.
 */
function cuadrar(filas: FilaMonto[], total: number, etiqueta: string): FilaMonto[] {
  const diferencia = Math.round(total - filas.reduce((acc, f) => acc + f.monto, 0));
  return diferencia === 0 ? filas : [...filas, { etiqueta, monto: diferencia }];
}

const comoFilas = (items: readonly ItemPortal[]) => items.map((i) => ({ etiqueta: i.concepto, monto: i.monto }));

export function filasHaberes(l: LiquidacionPortal): FilaMonto[] {
  const noImponibles = resolverItemsNoImponibles({
    ...l,
    itemsHaberesNoImponibles: l.itemsHaberesNoImponibles as ItemLiquidacion[] | undefined,
  });
  return cuadrar(
    conMonto([
      { etiqueta: "Sueldo base", monto: l.sueldoBase },
      { etiqueta: "Horas extras", monto: l.horasExtrasMonto },
      { etiqueta: "Gratificación", monto: l.gratificacionLegal },
      ...comoFilas(l.itemsHaberesImponibles ?? []),
      ...comoFilas(noImponibles),
    ]),
    l.totalHaberes,
    "Otros haberes",
  );
}

const conInstitucion = (nombre: string, institucion: string | null) => (institucion ? `${nombre} (${institucion})` : nombre);

export function filasDescuentos(l: LiquidacionPortal): FilaMonto[] {
  const adicionales = resolverItemsDescuentos({
    ...l,
    itemsDescuentosAdicionales: l.itemsDescuentosAdicionales as ItemLiquidacion[] | undefined,
  });
  return cuadrar(
    conMonto([
      { etiqueta: conInstitucion("AFP", l.descuentoAFP.institucion), monto: l.descuentoAFP.monto },
      { etiqueta: conInstitucion("Salud", l.descuentoSalud.institucion), monto: l.descuentoSalud.monto },
      { etiqueta: "Seguro de cesantía", monto: l.descuentoSeguroCesantia },
      { etiqueta: "Impuesto único", monto: l.impuestoUnico },
      ...comoFilas(adicionales),
    ]),
    l.totalDescuentos,
    "Otras diferencias de descuentos",
  );
}

/** ¿Espera la firma del trabajador? Igual que el aviso del inicio: emitida, con PDF y sin firma. */
export function esperaFirma(l: Pick<LiquidacionPortal, "firmadaEn" | "tienePdf">): boolean {
  return !l.firmadaEn && l.tienePdf;
}

/** Liquidaciones por año (más reciente primero), cada año con sus meses del más nuevo al más antiguo. */
export function agruparPorAnio(liquidaciones: readonly LiquidacionPortal[]): { anio: string; liquidaciones: LiquidacionPortal[] }[] {
  const porAnio = new Map<string, LiquidacionPortal[]>();
  for (const l of [...liquidaciones].sort((a, b) => b.periodo.localeCompare(a.periodo))) {
    const anio = /^(\d{4})-/.exec(l.periodo)?.[1] ?? "Otras";
    porAnio.set(anio, [...(porAnio.get(anio) ?? []), l]);
  }
  return [...porAnio.entries()].map(([anio, liq]) => ({ anio, liquidaciones: liq }));
}

/** «septiembre de 2026» con la primera letra en mayúscula, para títulos. */
export function mesTitulo(texto: string): string {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
}

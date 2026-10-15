/**
 * Liquidaciones tal como las ve el trabajador en Remuneraciones. Lógica pura:
 * agrupación por año y filas de haberes y descuentos.
 */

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

export function filasHaberes(l: LiquidacionPortal): FilaMonto[] {
  return conMonto([
    { etiqueta: "Sueldo base", monto: l.sueldoBase },
    { etiqueta: "Horas extras", monto: l.horasExtrasMonto },
    { etiqueta: "Gratificación", monto: l.gratificacionLegal },
    { etiqueta: "Movilización", monto: l.asignacionMovilizacion },
    { etiqueta: "Colación", monto: l.asignacionColacion },
    { etiqueta: "Viáticos", monto: l.viaticos },
  ]);
}

const conInstitucion = (nombre: string, institucion: string | null) => (institucion ? `${nombre} (${institucion})` : nombre);

export function filasDescuentos(l: LiquidacionPortal): FilaMonto[] {
  return conMonto([
    { etiqueta: conInstitucion("AFP", l.descuentoAFP.institucion), monto: l.descuentoAFP.monto },
    { etiqueta: conInstitucion("Salud", l.descuentoSalud.institucion), monto: l.descuentoSalud.monto },
    { etiqueta: "Seguro de cesantía", monto: l.descuentoSeguroCesantia },
    { etiqueta: "Impuesto único", monto: l.impuestoUnico },
    { etiqueta: "Otros descuentos", monto: l.otrosDescuentos },
  ]);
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

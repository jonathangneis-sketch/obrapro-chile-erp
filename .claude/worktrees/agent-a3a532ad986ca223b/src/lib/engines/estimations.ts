/**
 * ENGINE PRESUPUESTOS (BIM & APU)
 * Gestión de cubicaciones y Análisis de Precios Unitarios.
 */

export interface ItemAPU {
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
}

export interface AnalisisPrecioUnitario {
  item: string;
  unidad: string;
  materiales: ItemAPU[];
  manoObra: ItemAPU[];
  equipos: ItemAPU[];
  gastosGeneralesPerc: number; // %
  utilidadPerc: number;        // %
}

/**
 * Calcula el costo total de un APU.
 */
export function calcularCostoDirecto(apu: AnalisisPrecioUnitario): number {
  const sum = (items: ItemAPU[]) => items.reduce((acc, curr) => acc + (curr.cantidad * curr.precioUnitario), 0);
  
  return sum(apu.materiales) + sum(apu.manoObra) + sum(apu.equipos);
}

export function calcularPrecioUnitarioFinal(apu: AnalisisPrecioUnitario): number {
  const costoDirecto = calcularCostoDirecto(apu);
  const gastosGenerales = costoDirecto * (apu.gastosGeneralesPerc / 100);
  const subtotal = costoDirecto + gastosGenerales;
  const utilidad = subtotal * (apu.utilidadPerc / 100);
  
  return Number((subtotal + utilidad).toFixed(2));
}

export interface IFCGeometryParameters {
  Length?: number;
  Height?: number;
  Width?: number;
  [key: string]: number | string | boolean | undefined;
}

/**
 * Mapeo PlanBIM Chile - Extracción de cantidades.
 */
export function estimarCubicacionDesdeIFC(entidad: string, parametros: IFCGeometryParameters): number {
  // Lógica para procesar TDI_B (Información Geométrica)
  // Simplificación: retornar cantidad base según tipo
  switch(entidad) {
    case 'IfcPipeSegment': return parametros.Length || 0;
    case 'IfcWall': return ((parametros.Height || 0) * (parametros.Width || 0)) || 0;
    case 'IfcCableSegment': return parametros.Length || 0;
    default: return 0;
  }
}

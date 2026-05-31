/**
 * APU ENGINE - Costing engine with NCh 1156 logic
 */

import { getCapituloNombre, CAPITULOS_NCH1156 } from "../data/apuData";

export interface PartidaAPU {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  // Computed values
  totalNeto?: number;
}

export interface ResumenCapitulo {
  id: string;
  nombre: string;
  subtotalNeto: number;
  porcentajeDelTotal: number;
}

export interface CierreFinanciero {
  costoDirectoNeto: number; // Suma de todas las partidas
  gastosGenerales: number; // Porcentaje del costo directo
  utilidad: number; // Porcentaje del costo directo
  imprevistos: number; // Porcentaje del costo directo
  subtotalNeto: number; // Costo Directo + GG + Utilidad + Imprevistos
  iva: number; // 19% del Subtotal Neto
  totalPresupuesto: number; // Subtotal Neto + IVA
}

export interface ConfiguracionCierre {
  gastosGeneralesPct: number;
  utilidadPct: number;
  imprevistosPct: number;
}

export class APUEngine {
  private static readonly IVA_PCT = 0.19;

  /**
   * Procesa las partidas: calcula sus totales y luego agrupa por capítulos NCh 1156.
   */
  public static calcularSubtotalesPorCapitulo(partidas: PartidaAPU[]): {
    partidasCalculadas: PartidaAPU[];
    resumenCapitulos: ResumenCapitulo[];
    costoDirectoTotal: number;
  } {
    let costoDirectoTotal = 0;
    
    const partidasCalculadas = partidas.map(p => {
      const totalNeto = (p.cantidad || 0) * (p.precioUnitario || 0);
      costoDirectoTotal += totalNeto;
      return { ...p, totalNeto };
    });

    const subtotalesPorId: Record<string, number> = {};
    CAPITULOS_NCH1156.forEach(c => subtotalesPorId[c.id] = 0);

    partidasCalculadas.forEach(p => {
      if (p.codigo) {
        const capId = p.codigo.split(".")[0];
        if (subtotalesPorId[capId] !== undefined) {
          subtotalesPorId[capId] += p.totalNeto;
        } else {
          // Fallback a Obras Complementarias u Otros si el código es malformado
          if (!subtotalesPorId["4"]) subtotalesPorId["4"] = 0;
          subtotalesPorId["4"] += p.totalNeto;
        }
      }
    });

    const resumenCapitulos = CAPITULOS_NCH1156.map(c => {
      const subtotalNeto = subtotalesPorId[c.id] || 0;
      return {
        id: c.id,
        nombre: `${c.id}. ${c.nombre}`,
        subtotalNeto,
        porcentajeDelTotal: costoDirectoTotal > 0 ? (subtotalNeto / costoDirectoTotal) * 100 : 0
      };
    });

    return { partidasCalculadas, resumenCapitulos, costoDirectoTotal };
  }

  /**
   * Genera el cierre financiero con los porcentajes estipulados.
   */
  public static calcularCierreFinanciero(
    costoDirectoNeto: number,
    config: ConfiguracionCierre
  ): CierreFinanciero {
    const gastosGenerales = costoDirectoNeto * (config.gastosGeneralesPct / 100);
    const utilidad = costoDirectoNeto * (config.utilidadPct / 100);
    const imprevistos = costoDirectoNeto * (config.imprevistosPct / 100);

    const subtotalNeto = costoDirectoNeto + gastosGenerales + utilidad + imprevistos;
    const iva = subtotalNeto * this.IVA_PCT;
    const totalPresupuesto = subtotalNeto + iva;

    return {
      costoDirectoNeto,
      gastosGenerales,
      utilidad,
      imprevistos,
      subtotalNeto,
      iva,
      totalPresupuesto
    };
  }

  /**
   * Helper para sugerir automáticamente el siguiente código dentro de un capítulo
   */
  public static getSiguienteCodigo(capituloId: string, partidas: PartidaAPU[]): string {
    const partidasCapitulo = partidas.filter(p => p.codigo.startsWith(capituloId + "."));
    return `${capituloId}.${partidasCapitulo.length + 1}`;
  }
}

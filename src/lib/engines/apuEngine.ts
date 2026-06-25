/**
 * APU ENGINE - Motor de Análisis de Precios Unitarios
 * Normativa: NCh 1156 (Estructuración de presupuestos de construcción chilenos)
 * Fuente estructura APU: cálculos normativos ObraPro — confirmado
 *
 * Estructura APU = Materiales + Mano de Obra (+ 20% Leyes Sociales) + Herramientas
 * Ref: CAPITULOS_NCH1156 para clasificación de partidas
 */

import { getCapituloNombre, CAPITULOS_NCH1156 } from "../data/apuData";

// ── LEYES SOCIALES ────────────────────────────────────────────────────────────
// Confirmado por cálculos normativos ObraPro: 20% sobre mano de obra
export const LEYES_SOCIALES_PCT = 0.20; // 20%

// ── ESTRUCTURA APU COMPLETA ───────────────────────────────────────────────────

/** Ítem de material dentro de un APU */
export interface MaterialAPU {
  id: string;
  descripcion: string;
  unidad: string;
  precioComercial: number;    // Precio en mercado (CLP)
  rendimiento: number;        // Unidades del material por unidad de la partida
  // Calculado: costo_material = precioComercial / rendimiento
  costoUnitario?: number;
}

/** Ítem de mano de obra dentro de un APU */
export interface ManoObraAPU {
  id: string;
  cargo: string;              // Ej: "Maestro 1ª Categoría", "Ayudante"
  sueldoDiarioCLP: number;    // Sueldo diario bruto (sin leyes sociales)
  rendimientoDiario: number;  // Unidades de avance por día (producción/día)
  // Calculado: costo_mo = (sueldoDiario / rendimiento) × (1 + LEYES_SOCIALES)
  costoUnitario?: number;
}

/** Ítem de herramienta/insumo dentro de un APU */
export interface HerramientaAPU {
  id: string;
  descripcion: string;
  precioHerramienta: number;  // Precio comercial de la herramienta
  factorDesgaste: number;     // Factor de desgaste por unidad (0.001 → 0.04)
  // Calculado: desgaste = precioHerramienta × factorDesgaste
  costoUnitario?: number;
}

/** APU detallado por componentes — una partida con su análisis completo */
export interface APUDetallado {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  // Insumos
  materiales: MaterialAPU[];
  manoObra: ManoObraAPU[];
  herramientas: HerramientaAPU[];
  // Calculados
  costoMateriales?: number;
  costoManoObra?: number;       // Ya incluye leyes sociales 20%
  costoHerramientas?: number;
  precioUnitario?: number;      // Total = mat + MO + herr
  totalNeto?: number;           // precio × cantidad
}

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

// ── Mapa BOM de presupuesto (para integración con módulos de ingeniería) ──────
export interface BudgetItem {
  id: string;
  itemizado: string;
  descripcion: string;
  unidad: string;
  cantidadNeta: number;
  mermaPercent: number;
  precioUnitario: number;
  subtotalNeto?: number;
  cantidadTotal?: number;
}

export class APUEngine {
  private static readonly IVA_PCT = 0.19;

  // ── Cálculo de APU completo (cálculos normativos ObraPro confirmado) ────────────

  /**
   * Calcula el costo de materiales para una partida.
   * Formula: costo_mat = Σ(precio_comercial / rendimiento)
   * Ref: APU chile — cálculos normativos ObraPro
   */
  public static calcularMateriales(mats: MaterialAPU[]): MaterialAPU[] {
    return mats.map(m => ({
      ...m,
      costoUnitario: m.rendimiento > 0 ? m.precioComercial / m.rendimiento : 0
    }));
  }

  /**
   * Calcula el costo de mano de obra incluyendo leyes sociales (20%).
   * Formula: costo_mo = (sueldo_diario / rendimiento_diario) × (1 + 0.20)
   * Leyes sociales: 20% — confirmado por cálculos normativos ObraPro
   */
  public static calcularManoObra(mo: ManoObraAPU[]): ManoObraAPU[] {
    return mo.map(m => ({
      ...m,
      costoUnitario: m.rendimientoDiario > 0
        ? (m.sueldoDiarioCLP / m.rendimientoDiario) * (1 + LEYES_SOCIALES_PCT)
        : 0
    }));
  }

  /**
   * Calcula el costo de herramientas por desgaste.
   * Formula: desgaste = precio_herramienta × factor_desgaste
   * factor_desgaste típico: 0.001 (herramienta costosa, baja rotación) a 0.04 (insumo rápido)
   * Ref: cálculos normativos ObraPro
   */
  public static calcularHerramientas(herr: HerramientaAPU[]): HerramientaAPU[] {
    return herr.map(h => ({
      ...h,
      costoUnitario: h.precioHerramienta * h.factorDesgaste
    }));
  }

  /**
   * Calcula el precio unitario completo de una partida APU.
   * precio_partida = Σmat + Σmo(+20%) + Σherr
   */
  public static calcularAPUDetallado(partida: APUDetallado): APUDetallado {
    const mats = this.calcularMateriales(partida.materiales);
    const mo = this.calcularManoObra(partida.manoObra);
    const herr = this.calcularHerramientas(partida.herramientas);

    const costoMateriales = mats.reduce((s, m) => s + (m.costoUnitario ?? 0), 0);
    const costoManoObra = mo.reduce((s, m) => s + (m.costoUnitario ?? 0), 0);
    const costoHerramientas = herr.reduce((s, h) => s + (h.costoUnitario ?? 0), 0);
    const precioUnitario = costoMateriales + costoManoObra + costoHerramientas;
    const totalNeto = precioUnitario * partida.cantidad;

    return {
      ...partida,
      materiales: mats,
      manoObra: mo,
      herramientas: herr,
      costoMateriales,
      costoManoObra,
      costoHerramientas,
      precioUnitario,
      totalNeto,
    };
  }

  /**
   * Procesa un arreglo de APU detallados y calcula totales.
   */
  public static calcularPresupuestoDetallado(partidas: APUDetallado[]): {
    partidasCalculadas: APUDetallado[];
    costoDirectoTotal: number;
    totalMateriales: number;
    totalManoObra: number;
    totalHerramientas: number;
  } {
    const partidasCalculadas = partidas.map(p => this.calcularAPUDetallado(p));
    return {
      partidasCalculadas,
      costoDirectoTotal: partidasCalculadas.reduce((s, p) => s + (p.totalNeto ?? 0), 0),
      totalMateriales:   partidasCalculadas.reduce((s, p) => s + (p.costoMateriales ?? 0) * p.cantidad, 0),
      totalManoObra:     partidasCalculadas.reduce((s, p) => s + (p.costoManoObra ?? 0) * p.cantidad, 0),
      totalHerramientas: partidasCalculadas.reduce((s, p) => s + (p.costoHerramientas ?? 0) * p.cantidad, 0),
    };
  }

  /** Mapea BOM de ingeniería a partidas de presupuesto (integración módulos) */
  public static mapBOMToBudget(bomArray: Record<string, unknown>[]): BudgetItem[] {
    return bomArray.map((bom, index) => ({
      id: String(bom.id ?? `bom_${index}`),
      itemizado: String(bom.codigo ?? `3.1.${index + 1}`),
      descripcion: String(bom.descripcion ?? bom.material ?? "Material Desconocido"),
      unidad: String(bom.unidad ?? "un"),
      cantidadNeta: Number(bom.cantidad) || 0,
      mermaPercent: 0,
      precioUnitario: Number(bom.precioBase) || 0,
    }));
  }

  /** Calcula totales con merma incluida */
  public static calculateTotalQuantity(cantidadNeta: number, mermaPercent: number): number {
    return cantidadNeta * (1 + mermaPercent / 100);
  }

  public static calculateSubtotal(cantidadTotal: number, precioUnitario: number): number {
    return cantidadTotal * precioUnitario;
  }

  /** Calcular footer financiero (CD + GG + Utilidad + Imprevistos → subtotal → IVA → total) */
  public static calculateFooter(
    items: BudgetItem[],
    ggPercent: number,
    utilPercent: number
  ): {
    costoDirecto: number;
    gastosGenerales: number;
    utilidad: number;
    subtotalSinIVA: number;
    iva: number;
    total: number;
  } {
    const costoDirecto = items.reduce((s, i) => {
      const qty = this.calculateTotalQuantity(i.cantidadNeta, i.mermaPercent);
      return s + this.calculateSubtotal(qty, i.precioUnitario);
    }, 0);
    const gastosGenerales = costoDirecto * (ggPercent / 100);
    const utilidad = costoDirecto * (utilPercent / 100);
    const subtotalSinIVA = costoDirecto + gastosGenerales + utilidad;
    const iva = subtotalSinIVA * this.IVA_PCT;
    return {
      costoDirecto,
      gastosGenerales,
      utilidad,
      subtotalSinIVA,
      iva,
      total: subtotalSinIVA + iva,
    };
  }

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

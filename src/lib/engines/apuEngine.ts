/**
 * APU ENGINE - Motor de Análisis de Precios Unitarios
 * Normativa: NCh 1156 (ordenación y designación de partidas en especificaciones técnicas)
 *            NCh 353  (Mermas mínimas 5%)
 *            CT Arts. 41–68 · DL 3.500/1980 · Ley 16.744 · Ley 19.728
 *
 * Estructura APU = Materiales + Mano de Obra × (1 + LS) + Herramientas
 */

import { getCapituloNombre, CAPITULOS_NCH1156 } from "../data/apuData";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  RANGO_LEYES_SOCIALES,
  type ConfiguracionEconomica,
  type CierreFinancieroDetallado,
} from "../domain/economia";

// ── LEYES SOCIALES — FACTOR REAL CONSTRUCCIÓN CHILE ──────────────────────────
//
// El "factor de leyes sociales" (también: carga de mano de obra) acumula TRES
// grupos de costos que el empleador debe pagar sobre el jornal bruto:
//
// GRUPO A — Cargas legales directas (CT / DL 3.500 / Ley 16.744 / Ley 19.728):
//   AFP (previsión):                 10.0%
//   Salud (Fonasa/Isapre empleador):  7.0%
//   Seguro Cesantía (empleador):      2.4%
//   Mutual Seguridad Ley 16.744:     0.93–3.4% (tasa base + recargo por obra)
//   ─────────────────────────────── ≈ 20–23%
//
// GRUPO B — Remuneraciones diferidas (CT Arts. 41–68):
//   Feriado legal (15 días hábiles / año):   6.2%
//   Gratificación legal (CT Art. 47):       25.0%   ← ítem más pesado
//   Aguinaldo Fiestas Patrias + Navidad:     8.3%   (2 bonos / año)
//   ─────────────────────────────── ≈ 39.5%
//
// GRUPO C — Costos no productivos (específicos obra):
//   Días de lluvia / paralización / accidentes: 5–10%
//   Capacitación SENCE:                          1%
//   Viatáticos / colación / movilización:       3–8%
//   ─────────────────────────────── ≈ 9–19%
//
// TOTAL REAL EN OBRA: 68%–81%
//
// Factores referenciales por tipo de obra (CChC / ONDAC / MINVU 2024):
//   Obra civil infraestructura (MOP/Serviu):  0.75–0.80
//   Edificación residencial:                  0.65–0.75
//   Edificación comercial / industrial:       0.60–0.70
//   Habilitación / terminaciones:             0.60–0.65
//
// DEFAULT = 0.65 (65%) — valor mínimo conservador profesional.
// El motor acepta leyesPct como parámetro para que el usuario lo ajuste en UI.
// Rango permitido en UI: 0.40–0.85 (40%–85%).
//
// ⚠️  El 20% es un valor ACADÉMICO SIMPLIFICADO que solo incluye Grupo A.
//     Nunca debe usarse en licitaciones o proyectos reales.
//
// Fuentes: CChC Manual Costos 2024; ONDAC Tabla MO-2024; SINCO factor 0.60–0.75;
//          MINVU Itemizado Tipo; Cámara Chilena Construcción Informe Costos Q3-2024.
/**
 * @deprecated Usar configuracionEconomicaService.getVigente().leyesSocialesPct.
 * Se mantiene solo como fallback de la configuración de dominio versionada.
 */
export const LEYES_SOCIALES_PCT =
  CONFIGURACION_ECONOMICA_DEFAULT.leyesSocialesPct;

/**
 * @deprecated Usar RANGO_LEYES_SOCIALES de @/lib/domain/economia.
 * Rangos de leyes sociales para validación y UI (CT + CChC + ONDAC).
 */
export const LEYES_SOCIALES = RANGO_LEYES_SOCIALES;

// ── ESTRUCTURA APU COMPLETA ───────────────────────────────────────────────────

/** Ítem de material dentro de un APU
 *  MODELO CONSUMO (convención Presto / ONDAC): el rendimiento es un COEFICIENTE
 *  DE CONSUMO — cuántas unidades de insumo gasta UNA unidad de partida, merma incl.
 *  Ej: muro ladrillo → consumo = 42 (un/m²); acero → consumo = 1.05 (kg/kg, 5% merma). */
export interface MaterialAPU {
  id: string;
  descripcion: string;
  unidad: string;
  precioComercial: number; // Precio en mercado (CLP) por unidad del insumo
  consumo: number; // Consumo Neto: Unidades de insumo por unidad de partida
  mermaPct?: number; // Porcentaje de pérdida o merma (ej. 5%)
  // Calculado: costo_material = precioComercial × consumo × (1 + mermaPct/100)
  costoUnitario?: number;
}

/** Ítem de mano de obra dentro de un APU
 *  MODELO RENDIMIENTO: Soporta Horas-Día (HD) o Horas-Hombre (HH) de la
 *  cuadrilla requerida para UNA unidad de partida. Ej: estuco → 0.30 HD/m². */
export interface ManoObraAPU {
  id: string;
  cargo: "oficial" | "ayudante" | "capataz" | "operador" | string;
  unidad?: string;
  sueldoDiarioCLP?: number; // Precio de la jornada (HD) bruto, sin leyes sociales
  costoHoraHombreCLP?: number; // Alternativa: Costo por Hora Hombre (HH)
  rendimientoHD?: number; // HD por unidad de partida
  rendimientoHH?: number; // Alternativa: HH por unidad de partida
  // Calculado: costo_mo = bruto × rendimiento × (1 + LEYES_SOCIALES)
  costoUnitario?: number;
}

/** Ítem de subcontrato (Estructura Normativa MINVU/MOP) */
export interface SubcontratoAPU {
  id: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  costoUnitario?: number;
}

/** Ítem de herramienta/insumo dentro de un APU */
export interface HerramientaAPU {
  id: string;
  descripcion: string;
  unidad?: string;
  precioHerramienta: number; // Precio comercial de la herramienta
  factorDesgaste: number; // Factor de desgaste por unidad (0.001 → 0.04)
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
  subcontratos?: SubcontratoAPU[]; // Agregado formato MINVU/MOP
  // Calculados
  costoMateriales?: number;
  costoManoObra?: number; // Ya incluye leyes sociales (LEYES_SOCIALES_PCT aplicado)
  costoHerramientas?: number;
  costoSubcontratos?: number;
  precioUnitario?: number; // Total = mat + MO + herr + sub
  totalNeto?: number; // precio × cantidad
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
  // IVA y cascada de cierre viven en @/lib/domain/economia (config versionada).

  // ── Cálculo de APU completo (cálculos normativos ObraPro confirmado) ────────────

  /**
   * Calcula el costo de materiales para una partida (MODELO CONSUMO).
   * Formula: costo_mat = Σ(precio_comercial × consumo × (1 + merma/100))
   * Ref: estructura APU chilena (convención ObraPro)
   */
  public static calcularMateriales(mats: MaterialAPU[]): MaterialAPU[] {
    return mats.map((m) => {
      const factorMerma = 1 + (m.mermaPct || 0) / 100;
      return {
        ...m,
        costoUnitario: m.consumo > 0 ? m.precioComercial * m.consumo * factorMerma : 0,
      };
    });
  }

  /**
   * Calcula el costo de mano de obra incluyendo leyes sociales.
   * Soporta estructura de cuadrilla real: HD (Horas Día) o HH (Horas Hombre)
   */
  public static calcularManoObra(
    mo: ManoObraAPU[],
    leyesPct: number = LEYES_SOCIALES_PCT,
  ): ManoObraAPU[] {
    return mo.map((m) => {
      const costoDiario = m.sueldoDiarioCLP
        ? m.sueldoDiarioCLP * (m.rendimientoHD || 0)
        : 0;
      const costoPorHora = m.costoHoraHombreCLP
        ? m.costoHoraHombreCLP * (m.rendimientoHH || 0)
        : 0;
      const costoBruto = costoDiario || costoPorHora;

      return {
        ...m,
        costoUnitario: costoBruto > 0 ? costoBruto * (1 + leyesPct) : 0,
      };
    });
  }

  /**
   * Calcula el costo de herramientas por desgaste.
   * Formula: desgaste = precio_herramienta × factor_desgaste
   * factor_desgaste típico: 0.001 (herramienta costosa, baja rotación) a 0.04 (insumo rápido)
   * Ref: cálculos normativos ObraPro
   */
  public static calcularHerramientas(herr: HerramientaAPU[]): HerramientaAPU[] {
    return herr.map((h) => ({
      ...h,
      costoUnitario: h.precioHerramienta * h.factorDesgaste,
    }));
  }

  /**
   * Calcula el costo de los subcontratos.
   */
  public static calcularSubcontratos(
    subs: SubcontratoAPU[] = [],
  ): SubcontratoAPU[] {
    return subs.map((s) => ({
      ...s,
      costoUnitario: s.cantidad * s.precioUnitario,
    }));
  }

  /**
   * Calcula el precio unitario completo de una partida APU.
   * precio_partida = Σmat + Σmo(+LS) + Σherr + Σsubcontratos
   */
  public static calcularAPUDetallado(
    partida: APUDetallado,
    leyesPct: number = LEYES_SOCIALES_PCT,
  ): APUDetallado {
    const mats = this.calcularMateriales(partida.materiales);
    const mo = this.calcularManoObra(partida.manoObra, leyesPct);
    const herr = this.calcularHerramientas(partida.herramientas);
    const subc = this.calcularSubcontratos(partida.subcontratos);

    const costoMateriales = mats.reduce(
      (s, m) => s + (m.costoUnitario ?? 0),
      0,
    );
    const costoManoObra = mo.reduce((s, m) => s + (m.costoUnitario ?? 0), 0);
    const costoHerramientas = herr.reduce(
      (s, h) => s + (h.costoUnitario ?? 0),
      0,
    );
    const costoSubcontratos = subc.reduce(
      (s, x) => s + (x.costoUnitario ?? 0),
      0,
    );

    const precioUnitario =
      costoMateriales + costoManoObra + costoHerramientas + costoSubcontratos;
    const totalNeto = precioUnitario * partida.cantidad;

    return {
      ...partida,
      materiales: mats,
      manoObra: mo,
      herramientas: herr,
      subcontratos: subc,
      costoMateriales,
      costoManoObra, // Ya incluye leyes sociales (leyesPct aplicado)
      costoHerramientas,
      costoSubcontratos,
      precioUnitario,
      totalNeto,
    };
  }

  /**
   * Procesa un arreglo de APU detallados y calcula totales.
   */
  public static calcularPresupuestoDetallado(
    partidas: APUDetallado[],
    leyesPct: number = LEYES_SOCIALES_PCT,
  ): {
    partidasCalculadas: APUDetallado[];
    costoDirectoTotal: number;
    totalMateriales: number;
    totalManoObra: number;
    totalHerramientas: number;
  } {
    const partidasCalculadas = partidas.map((p) =>
      this.calcularAPUDetallado(p, leyesPct),
    );
    return {
      partidasCalculadas,
      costoDirectoTotal: partidasCalculadas.reduce(
        (s, p) => s + (p.totalNeto ?? 0),
        0,
      ),
      totalMateriales: partidasCalculadas.reduce(
        (s, p) => s + (p.costoMateriales ?? 0) * p.cantidad,
        0,
      ),
      totalManoObra: partidasCalculadas.reduce(
        (s, p) => s + (p.costoManoObra ?? 0) * p.cantidad,
        0,
      ),
      totalHerramientas: partidasCalculadas.reduce(
        (s, p) => s + (p.costoHerramientas ?? 0) * p.cantidad,
        0,
      ),
    };
  }

  /** Mapea BOM de ingeniería a partidas de presupuesto (integración módulos) */
  public static mapBOMToBudget(
    bomArray: Record<string, unknown>[],
  ): BudgetItem[] {
    return bomArray.map((bom, index) => ({
      id: String(bom.id ?? `bom_${index}`),
      itemizado: String(bom.codigo ?? `3.1.${index + 1}`),
      descripcion: String(
        bom.descripcion ?? bom.material ?? "Material Desconocido",
      ),
      unidad: String(bom.unidad ?? "un"),
      cantidadNeta: Number(bom.cantidad) || 0,
      mermaPercent: 0,
      precioUnitario: Number(bom.precioBase) || 0,
    }));
  }

  /** Calcula totales con merma incluida */
  public static calculateTotalQuantity(
    cantidadNeta: number,
    mermaPercent: number,
  ): number {
    return cantidadNeta * (1 + mermaPercent / 100);
  }

  public static calculateSubtotal(
    cantidadTotal: number,
    precioUnitario: number,
  ): number {
    return cantidadTotal * precioUnitario;
  }

  /**
   * Cierre financiero sobre ítems BOM.
   * DELEGADO al motor unificado de dominio (calcularCierreFinanciero).
   * Antes esta ruta omitía imprevistos — inconsistencia corregida.
   */
  public static calculateFooter(
    items: BudgetItem[],
    config: ConfiguracionEconomica,
  ): CierreFinancieroDetallado {
    const costoDirecto = items.reduce((s, i) => {
      const qty = this.calculateTotalQuantity(i.cantidadNeta, i.mermaPercent);
      return s + this.calculateSubtotal(qty, i.precioUnitario);
    }, 0);
    return calcularCierreFinanciero(costoDirecto, config);
  }

  /**
   * Procesa las partidas: calcula sus totales y luego agrupa por capítulos.
   */
  public static calcularSubtotalesPorCapitulo(partidas: PartidaAPU[]): {
    partidasCalculadas: PartidaAPU[];
    resumenCapitulos: ResumenCapitulo[];
    costoDirectoTotal: number;
  } {
    let costoDirectoTotal = 0;

    const partidasCalculadas = partidas.map((p) => {
      const totalNeto = (p.cantidad || 0) * (p.precioUnitario || 0);
      costoDirectoTotal += totalNeto;
      return { ...p, totalNeto };
    });

    const subtotalesPorId: Record<string, number> = {};
    CAPITULOS_NCH1156.forEach((c) => (subtotalesPorId[c.id] = 0));

    partidasCalculadas.forEach((p) => {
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

    const resumenCapitulos = CAPITULOS_NCH1156.map((c) => {
      const subtotalNeto = subtotalesPorId[c.id] || 0;
      return {
        id: c.id,
        nombre: `${c.id}. ${c.nombre}`,
        subtotalNeto,
        porcentajeDelTotal:
          costoDirectoTotal > 0 ? (subtotalNeto / costoDirectoTotal) * 100 : 0,
      };
    });

    return { partidasCalculadas, resumenCapitulos, costoDirectoTotal };
  }

  /**
   * Genera el cierre financiero con los porcentajes estipulados.
   * @deprecated Usar calcularCierreFinanciero de @/lib/domain/economia con
   * ConfiguracionEconomica versionada. Este wrapper delega al motor unificado
   * asumiendo bases sobre CD e IVA 19% (default ObraPro).
   */
  public static calcularCierreFinanciero(
    costoDirectoNeto: number,
    config: ConfiguracionCierre,
  ): CierreFinanciero {
    const cierre = calcularCierreFinanciero(costoDirectoNeto, {
      ...CONFIGURACION_ECONOMICA_DEFAULT,
      gastosGenerales: { pct: config.gastosGeneralesPct, base: "CD" },
      imprevistos: { pct: config.imprevistosPct, base: "CD" },
      utilidad: { pct: config.utilidadPct, base: "CD" },
      razon: "Wrapper legado APUEngine.calcularCierreFinanciero",
    });
    return {
      costoDirectoNeto: cierre.costoDirecto,
      gastosGenerales: cierre.gastosGenerales.monto,
      utilidad: cierre.utilidad.monto,
      imprevistos: cierre.imprevistos.monto,
      subtotalNeto: cierre.subtotalNeto,
      iva: cierre.montoIva,
      totalPresupuesto: cierre.totalPresupuesto,
    };
  }

  /**
   * Helper para sugerir automáticamente el siguiente código dentro de un capítulo
   */
  public static getSiguienteCodigo(
    capituloId: string,
    partidas: PartidaAPU[],
  ): string {
    const partidasCapitulo = partidas.filter((p) =>
      p.codigo.startsWith(capituloId + "."),
    );
    return `${capituloId}.${partidasCapitulo.length + 1}`;
  }

  /**
   * VINCLUACIÓN DIRECTA: CUBICACIÓN -> APU -> PRESUPUESTO
   * Cierra el flujo roto detectado: Toma el total geométrico y lo inyecta a un APU maestro
   * para generar una línea de presupuesto final lista para PresupuestoMaestro.
   */
  public static generarPartidaDesdeCubicacion(
    cubicacionResult: {
      unidad: string;
      totalConMerma: number;
      nombreOpcional?: string;
    },
    apuBase: APUDetallado,
    codigoPresupuesto: string,
  ): PartidaAPU {
    // 1. Inyectar cantidad volumétrica exacta en el APU
    const apuActualizado: APUDetallado = {
      ...apuBase,
      cantidad: cubicacionResult.totalConMerma,
      unidad: cubicacionResult.unidad,
    };

    // 2. Recalcular el motor de APU completo con la nueva cantidad
    const apuCalculado = this.calcularAPUDetallado(apuActualizado);

    // 3. Empaquetar y exportar directo a la línea de presupuesto
    return {
      id: crypto.randomUUID(),
      codigo: codigoPresupuesto,
      descripcion: cubicacionResult.nombreOpcional || apuBase.descripcion,
      unidad: cubicacionResult.unidad,
      cantidad: cubicacionResult.totalConMerma,
      precioUnitario: apuCalculado.precioUnitario || 0,
      totalNeto: apuCalculado.totalNeto || 0,
    };
  }
}

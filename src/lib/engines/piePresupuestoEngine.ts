/**
 * PIE DE PRESUPUESTO ENGINE — ObraPro Chile
 * Normativa: NCh 1156 (Gastos Generales / Utilidad / IVA)
 *
 * Estructura del Pie de Presupuesto (sobre Costo Directo):
 *   Costo Directo Neto (CD)           ← viene de APUs / Itemizado
 *   Costos Directos Adicionales       ← equipos, instalaciones faena
 *   Gastos Generales (% sobre CD)     ← profesionales, seguros, oficina, etc.
 *     · Honorarios profesionales
 *     · Seguros (obra, RC, accidentes)
 *     · Instalaciones de faena
 *     · Ensayos y pruebas (hormigón, suelos)
 *     · Gastos de oficina y administración
 *   Imprevistos (% sobre CD)
 *   Utilidad (% sobre CD)
 *   Subtotal Neto
 *   IVA 19% (DL 825)
 *   Total Presupuesto
 */

// ── TIPOS ────────────────────────────────────────────────────────────────────

export interface LineaGastoGeneral {
  id: string;
  categoria: CategoriaGasto;
  descripcion: string;
  montoFijo?: number;        // Monto fijo CLP (alternativo a % sobre CD)
  pctSobreCD?: number;       // Porcentaje sobre Costo Directo (0-100)
  monto?: number;            // Calculado
  editable: boolean;
  notas?: string;
}

export type CategoriaGasto =
  | "profesionales"
  | "seguros"
  | "instalaciones_faena"
  | "ensayos"
  | "administracion"
  | "movilizacion"
  | "otros_gg";

export const CATEGORIAS_GASTO_LABEL: Record<CategoriaGasto, string> = {
  profesionales: "Honorarios Profesionales",
  seguros: "Seguros de Obra",
  instalaciones_faena: "Instalaciones de Faena",
  ensayos: "Ensayos y Laboratorio",
  administracion: "Gastos de Administración",
  movilizacion: "Movilización y Flete",
  otros_gg: "Otros Gastos Generales",
};

export interface ConfiguracionPiePresupuesto {
  // Porcentajes del cierre (sobre CD)
  gastosGeneralesPct: number;    // Default: 12%
  imprevistosPct: number;        // Default: 3%
  utilidadPct: number;           // Default: 8%
  ivaPct: number;                // 19% o 0% (exento)

  // Desglose de Gastos Generales (opcional — para itemizar el GG)
  detalleGG: LineaGastoGeneral[];

  // Leyes sociales para MO del propio personal de oficina / profesionales
  leyesSocialesPct: number;      // Default: 65%

  // Metadata
  proyectoId?: string;
  version: number;
  razon: string;
}

export interface ResultadoPiePresupuesto {
  costoDirecto: number;

  // Gastos Generales
  montoGastosGenerales: number;
  pctGGEfectivo: number;         // GG total real (puede diferir del % si hay items fijos)
  detalleGG: LineaGastoGeneral[]; // Desglose con montos calculados

  // Imprevistos
  montoImprevistos: number;

  // Utilidad
  montoUtilidad: number;

  // Cierre
  subtotalNeto: number;
  montoIva: number;
  totalPresupuesto: number;

  // Para PDF / exportación
  tabla: FilaCierreExport[];
}

export interface FilaCierreExport {
  concepto: string;
  pct: string;
  monto: number;
  esTotal?: boolean;
  esSubtotal?: boolean;
  esDetalle?: boolean;
}

// ── LÍNEAS DE GG POR DEFECTO (NCh 1156 / CChC 2024) ─────────────────────────

export const LINEAS_GG_DEFAULT: LineaGastoGeneral[] = [
  {
    id: "gg-prof-01",
    categoria: "profesionales",
    descripcion: "Jefe de Proyecto / Administrador de Obra",
    pctSobreCD: 3.5,
    editable: true,
    notas: "% sobre CD — ajustar según duración obra",
  },
  {
    id: "gg-prof-02",
    categoria: "profesionales",
    descripcion: "Ingeniero de Terreno / Inspector Técnico",
    pctSobreCD: 2.0,
    editable: true,
  },
  {
    id: "gg-prof-03",
    categoria: "profesionales",
    descripcion: "Prevencionista de Riesgos",
    pctSobreCD: 1.0,
    editable: true,
    notas: "Obligatorio Ley 16.744 y DS 594",
  },
  {
    id: "gg-seg-01",
    categoria: "seguros",
    descripcion: "Seguro Todo Riesgo Construcción (TRC)",
    pctSobreCD: 0.8,
    editable: true,
    notas: "Póliza TRC cubre daños materiales y RC",
  },
  {
    id: "gg-seg-02",
    categoria: "seguros",
    descripcion: "Seguro de Responsabilidad Civil",
    pctSobreCD: 0.3,
    editable: true,
  },
  {
    id: "gg-fae-01",
    categoria: "instalaciones_faena",
    descripcion: "Oficina y comedores de faena (instalación + desinstalación)",
    pctSobreCD: 1.2,
    editable: true,
  },
  {
    id: "gg-fae-02",
    categoria: "instalaciones_faena",
    descripcion: "Servicios básicos (agua potable provisional, electricidad)",
    pctSobreCD: 0.5,
    editable: true,
  },
  {
    id: "gg-ens-01",
    categoria: "ensayos",
    descripcion: "Ensayos de hormigón y áridos (NCh 170/2016)",
    pctSobreCD: 0.4,
    editable: true,
  },
  {
    id: "gg-ens-02",
    categoria: "ensayos",
    descripcion: "Ensayos de suelos / compactación (Proctor, CBR)",
    pctSobreCD: 0.3,
    editable: true,
  },
  {
    id: "gg-adm-01",
    categoria: "administracion",
    descripcion: "Gastos de oficina, comunicaciones y admin. general",
    pctSobreCD: 0.8,
    editable: true,
  },
  {
    id: "gg-mov-01",
    categoria: "movilizacion",
    descripcion: "Movilización y desmovilización de equipos / maquinaria",
    pctSobreCD: 0.5,
    editable: true,
  },
];

// ── CONFIG DEFAULT ────────────────────────────────────────────────────────────

export const CONFIG_PIE_DEFAULT: ConfiguracionPiePresupuesto = {
  gastosGeneralesPct: 12,
  imprevistosPct: 3,
  utilidadPct: 8,
  ivaPct: 19,
  detalleGG: LINEAS_GG_DEFAULT,
  leyesSocialesPct: 65,
  version: 1,
  razon: "Configuración semilla ObraPro NCh 1156",
};

// ── MOTOR DE CÁLCULO ─────────────────────────────────────────────────────────

export class PiePresupuestoEngine {
  /**
   * Calcula todas las líneas de GG con sus montos.
   */
  static calcularDetalleGG(
    costoDirecto: number,
    lineas: LineaGastoGeneral[],
  ): LineaGastoGeneral[] {
    return lineas.map((l) => ({
      ...l,
      monto: l.montoFijo
        ? l.montoFijo
        : Math.round(costoDirecto * ((l.pctSobreCD ?? 0) / 100)),
    }));
  }

  /**
   * Calcula el pie de presupuesto completo NCh 1156.
   */
  static calcular(
    costoDirecto: number,
    config: ConfiguracionPiePresupuesto,
  ): ResultadoPiePresupuesto {
    if (!Number.isFinite(costoDirecto) || costoDirecto < 0) {
      throw new Error(`Costo Directo inválido: ${costoDirecto}`);
    }

    // 1. Gastos Generales — usa el % global como base, el detalle es sólo informativo
    const montoGG = Math.round(costoDirecto * (config.gastosGeneralesPct / 100));
    const detalleGGCalculado = this.calcularDetalleGG(costoDirecto, config.detalleGG);
    const pctGGEfectivo = costoDirecto > 0 ? (montoGG / costoDirecto) * 100 : 0;

    // 2. Imprevistos
    const montoImprevistos = Math.round(costoDirecto * (config.imprevistosPct / 100));

    // 3. Utilidad
    const montoUtilidad = Math.round(costoDirecto * (config.utilidadPct / 100));

    // 4. Cierre
    const subtotalNeto = Math.round(costoDirecto) + montoGG + montoImprevistos + montoUtilidad;
    const montoIva = Math.round(subtotalNeto * (config.ivaPct / 100));
    const totalPresupuesto = subtotalNeto + montoIva;

    // 5. Tabla para exportación
    const tabla: FilaCierreExport[] = [
      { concepto: "COSTO DIRECTO NETO", pct: "—", monto: Math.round(costoDirecto), esSubtotal: true },
      { concepto: `Gastos Generales (${config.gastosGeneralesPct}%)`, pct: `${config.gastosGeneralesPct}%`, monto: montoGG },
      { concepto: `Imprevistos (${config.imprevistosPct}%)`, pct: `${config.imprevistosPct}%`, monto: montoImprevistos },
      { concepto: `Utilidad (${config.utilidadPct}%)`, pct: `${config.utilidadPct}%`, monto: montoUtilidad },
      { concepto: "SUBTOTAL NETO", pct: "—", monto: subtotalNeto, esSubtotal: true },
      { concepto: `IVA (${config.ivaPct}%)`, pct: `${config.ivaPct}%`, monto: montoIva },
      { concepto: "TOTAL PRESUPUESTO", pct: "—", monto: totalPresupuesto, esTotal: true },
    ];

    return {
      costoDirecto: Math.round(costoDirecto),
      montoGastosGenerales: montoGG,
      pctGGEfectivo,
      detalleGG: detalleGGCalculado,
      montoImprevistos,
      montoUtilidad,
      subtotalNeto,
      montoIva,
      totalPresupuesto,
      tabla,
    };
  }

  /** Agrupa las líneas de GG por categoría para el panel de detalle */
  static agruparPorCategoria(
    lineas: LineaGastoGeneral[],
  ): Record<CategoriaGasto, LineaGastoGeneral[]> {
    const grupos = {} as Record<CategoriaGasto, LineaGastoGeneral[]>;
    for (const l of lineas) {
      if (!grupos[l.categoria]) grupos[l.categoria] = [];
      grupos[l.categoria].push(l);
    }
    return grupos;
  }

  /** Subtotal de una categoría de GG */
  static subtotalCategoria(lineas: LineaGastoGeneral[]): number {
    return lineas.reduce((s, l) => s + (l.monto ?? 0), 0);
  }
}

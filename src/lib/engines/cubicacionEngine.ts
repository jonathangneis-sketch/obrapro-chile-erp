import type { LineaCubicacion, ResultadoCubicacion, ReferenciaPlanimetrica, EspecificacionTecnica } from "@/types/cubicacion";
export type { LineaCubicacion, ResultadoCubicacion, ReferenciaPlanimetrica, EspecificacionTecnica };
/**
 * OBRAPRO CHILE — Motor de Cubicaciones
 *
 * Implementa reglas físicas y normativas vigentes:
 *   NCh204:2020      → Enfierradura (diámetros → kg/ml, merma por despuntes)
 *                       [Reemplaza a NCh204:2006, derogada desde 30-mar-2022]
 *   NCh353:2018      → Albañilería (ley de vanos, unidades ladrillo por m²)
 *                       [Reemplaza a NCh353:2000; ver uso consistente en
 *                       los comentarios inline de este mismo archivo]
 *   Manual MOP 3.7   → Excavaciones (esponjamiento) y Pavimentos (compactación)
 *   OGUC Art.5.7.5   → Techumbres (corrección trigonométrica de pendiente)
 *   Práctica obra CL → Mezclas en obra (explosión m³ → insumos de compra)
 *
 * Regla de redondeo:
 *   - Insumos unitarios contables (sacos, camiones, un) → Math.ceil
 *   - Volúmenes, áreas, kg, litros                      → 2 decimales
 */

// ── Tipos base ────────────────────────────────────────────────────────────────

export type UnidadMedida =
  | "m2"
  | "m3"
  | "ml"
  | "kg"
  | "un"
  | "gl"
  | "saco"
  | "lt"
  | "hr";

export type EspecialidadId =
  | "hormigon_cimiento" | "hormigon_sobrecimiento" | "hormigon_radier"
  | "hormigon_muros" | "hormigon_pilares" | "hormigon_vigas" | "hormigon_losas"
  | "enfierradura_fundacion" | "enfierradura_muros" | "enfierradura_pilares"
  | "enfierradura_vigas" | "enfierradura_losas"
  | "movimientos_tierra" | "aislacion" | "revestimientos"
  | "albanileria" | "techumbre" | "pintura" | "pavimento_vial" | "obras_hidraulicas"
  // Legacy
  | "excavacion" | "hormigon" | "enfierradura" | "mezclas_obra" | "moldajes" | "traslapes" | "recubrimientos" | "ceramica" | "metalcon" | "piso_flotante" | "pastelones" | "tabiqueria" | "radier" | "presupuesto" | "verificador" | "comparador";

export type TipoCampo = "numero" | "enum" | "texto" | "grid";

export interface OpcionEnum {
  value: string;
  label: string;
}

export interface CampoPlantilla {
  key: string;
  label: string;
  tipo: TipoCampo;
  unidad?: string;
  opciones?: OpcionEnum[];
  defaultValue?: number | string | any[];
  min?: number;
  paso?: number;
  /** Ancho sugerido para la columna en la tabla */
  ancho?: "xs" | "sm" | "md" | "lg";
  /** Columnas para campos tipo grid (planillas anidadas) */
  columnas?: CampoPlantilla[];
}

export interface PlantillaCubicacion {
  id: EspecialidadId;
  nombre: string;
  icono?: string;
  unidadResultado: string;
  descripcionResultado: string;
  campos: CampoPlantilla[];
}

export interface ResultadoLinea {
  cantidadNeta: number;
  unidad: string;
  mermaFactor: number;
  cantidadConMerma: number;
  insumos: InsumoDesglosado[];
  nota: string;
}

export interface InsumoDesglosado { material: string; cantidad: number; unidad: string; nota?: string; }
export interface ResultadoLinea { cantidadNeta: number; unidad: string; mermaFactor: number; cantidadConMerma: number; insumos: InsumoDesglosado[]; nota: string; }
export interface TotalCubicacion {
  subtotalNeto: number;
  unidad: string;
  mermaPromedio: number;
  totalConMerma: number;
  insumosTotales: InsumoDesglosado[];
  lineas: LineaCubicacion[];
}

// ── Enums normativos ──────────────────────────────────────────────────────────
// Los tipos y constantes normativas viven en el KERNEL NORMATIVO compartido
// (@/lib/kernel/normativa/cubicacionNCh) — fuente única. Se re-exportan aquí
// para mantener compatibilidad con consumidores existentes.

import {
  KG_POR_ML_ACERO,
  MERMA_ENFIERRADURA,
  UMBRAL_VANO_ALBANILERIA_M2,
  UMBRAL_VANO_MOLDAJE_M2,
  UMBRAL_VANO_HORMIGON_M3,
  SOBRE_ANCHO_EXCAVACION_M,
  LADRILLOS_POR_M2,
  FACTOR_ESPONJAMIENTO,
  FACTOR_COMPACTACION,
  factorPendiente,
  TRASLAPO_CUBIERTA,
  MERMA_HORMIGON,
  type DiametroAcero,
  type TipoTerreno,
  type TipoLadrillo,
  type TipoBase,
} from "@/lib/kernel/normativa/cubicacionNCh";

export {
  KG_POR_ML_ACERO,
  MERMA_ENFIERRADURA,
  UMBRAL_VANO_ALBANILERIA_M2,
  UMBRAL_VANO_MOLDAJE_M2,
  UMBRAL_VANO_HORMIGON_M3,
  SOBRE_ANCHO_EXCAVACION_M,
  LADRILLOS_POR_M2,
  FACTOR_ESPONJAMIENTO,
  FACTOR_COMPACTACION,
  factorPendiente,
  // Agregados 07-ago-2026: se importan de cubicacionNCh (línea 118-119) y se
  // usan internamente (hormigón, techumbre) pero no se reexportaban, a
  // diferencia del resto de constantes normativas de este archivo. Detectado
  // al escribir cubicacionEngine.test.ts — sin esto, cualquier consumidor
  // externo (incluidos tests) tiene que duplicar el literal en vez de
  // importar la fuente única.
  TRASLAPO_CUBIERTA,
  MERMA_HORMIGON,
};
export type { DiametroAcero, TipoTerreno, TipoLadrillo, TipoBase };

export type TipoMezcla =
  | "estuco_1_3"
  | "estuco_1_4"
  | "mortero_1_4"
  | "hormigon_h15"
  | "hormigon_h20"
  | "hormigon_h25";
export type TipoMoldaje = "losa" | "viga" | "muro" | "pilar" | "escalera";
export type TipoObraHid =
  | "alcantarilla"
  | "cuneta_triangular"
  | "cuneta_rectangular"
  | "zanja_drenaje"
  | "canal_revestido";

// ── Recetas de mezclas en obra ────────────────────────────────────────────────

interface InsumoReceta {
  material: string;
  unidad: UnidadMedida;
  factorPorM3: number;
  redondeo: "ceil" | "dec2";
}

interface Receta {
  nombre: string;
  insumos: InsumoReceta[];
}

/** Proporciones de materiales por m³ de mezcla puesta en obra */
export const RECETAS_MEZCLAS: Record<TipoMezcla, Receta> = {
  estuco_1_3: {
    nombre: "Estuco 1:3 (cemento:arena)",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 18.0,
        redondeo: "ceil",
      },
      {
        material: "Arena fina clasificada",
        unidad: "m3",
        factorPorM3: 1.1,
        redondeo: "dec2",
      },
    ],
  },
  estuco_1_4: {
    nombre: "Estuco 1:4 (cemento:arena)",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 14.0,
        redondeo: "ceil",
      },
      {
        material: "Arena fina clasificada",
        unidad: "m3",
        factorPorM3: 1.2,
        redondeo: "dec2",
      },
    ],
  },
  mortero_1_4: {
    nombre: "Mortero 1:4 (juntas/pegas)",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 10.0,
        redondeo: "ceil",
      },
      {
        material: "Arena gruesa lavada",
        unidad: "m3",
        factorPorM3: 1.0,
        redondeo: "dec2",
      },
    ],
  },
  hormigon_h15: {
    nombre: "Hormigón H15 en obra",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 11.5,
        redondeo: "ceil",
      },
      {
        material: 'Arena 3/8"',
        unidad: "m3",
        factorPorM3: 0.6,
        redondeo: "dec2",
      },
      {
        material: 'Grava 3/4"',
        unidad: "m3",
        factorPorM3: 0.8,
        redondeo: "dec2",
      },
    ],
  },
  hormigon_h20: {
    nombre: "Hormigón H20 en obra",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 13.6,
        redondeo: "ceil",
      },
      {
        material: 'Arena 3/8"',
        unidad: "m3",
        factorPorM3: 0.55,
        redondeo: "dec2",
      },
      {
        material: 'Grava 3/4"',
        unidad: "m3",
        factorPorM3: 0.75,
        redondeo: "dec2",
      },
    ],
  },
  hormigon_h25: {
    nombre: "Hormigón H25 en obra",
    insumos: [
      {
        material: "Cemento Portland 25 kg",
        unidad: "saco",
        factorPorM3: 15.5,
        redondeo: "ceil",
      },
      {
        material: 'Arena 3/8"',
        unidad: "m3",
        factorPorM3: 0.5,
        redondeo: "dec2",
      },
      {
        material: 'Grava 3/4"',
        unidad: "m3",
        factorPorM3: 0.7,
        redondeo: "dec2",
      },
    ],
  },
};

// ── Catálogo de plantillas (definición de columnas por especialidad) ───────────

const OPC_TERRENO: OpcionEnum[] = [
  { value: "tierra_comun", label: "Tierra común (+25%)" },
  { value: "tierra_arcillosa", label: "Tierra arcillosa (+30%)" },
  { value: "roca_blanda", label: "Roca blanda (+40%)" },
  { value: "roca_dura", label: "Roca dura (+60%)" },
  { value: "arena", label: "Arena suelta (+15%)" },
  { value: "grava", label: "Grava (+20%)" },
];

const OPC_LADRILLO: OpcionEnum[] = [
  { value: "princesa", label: "Princesa (32 un/m²)" },
  { value: "fiscal", label: "Fiscal (38 un/m²)" },
  { value: "estructural", label: "Estructural (28 un/m²)" },
  { value: "perforado", label: "Perforado (36 un/m²)" },
];

const OPC_MEZCLA: OpcionEnum[] = [
  { value: "estuco_1_3", label: "Estuco 1:3" },
  { value: "estuco_1_4", label: "Estuco 1:4" },
  { value: "mortero_1_4", label: "Mortero 1:4 juntas" },
  { value: "hormigon_h15", label: "Hormigón H15 obra" },
  { value: "hormigon_h20", label: "Hormigón H20 obra" },
  { value: "hormigon_h25", label: "Hormigón H25 obra" },
];

const OPC_DIAMETRO: OpcionEnum[] = [
  { value: "6", label: "φ 6 mm  (0.222 kg/ml)" },
  { value: "8", label: "φ 8 mm  (0.395 kg/ml)" },
  { value: "10", label: "φ 10 mm (0.617 kg/ml)" },
  { value: "12", label: "φ 12 mm (0.888 kg/ml)" },
  { value: "14", label: "φ 14 mm (1.208 kg/ml)" },
  { value: "16", label: "φ 16 mm (1.578 kg/ml)" },
  { value: "18", label: "φ 18 mm (2.000 kg/ml)" },
  { value: "20", label: "φ 20 mm (2.466 kg/ml)" },
  { value: "22", label: "φ 22 mm (2.984 kg/ml)" },
  { value: "25", label: "φ 25 mm (3.854 kg/ml)" },
  { value: "32", label: "φ 32 mm (6.313 kg/ml)" },
];

const OPC_BASE: OpcionEnum[] = [
  { value: "base_granular", label: "Base granular chancada (+30%)" },
  { value: "sub_base", label: "Sub-base granular (+25%)" },
  { value: "carpeta_asfaltica", label: "Carpeta asfáltica (+20%)" },
  { value: "solado", label: "Solado H10 (+15%)" },
];

const OPC_MOLDAJE: OpcionEnum[] = [
  { value: "losa", label: "Losa" },
  { value: "viga", label: "Viga" },
  { value: "muro", label: "Muro" },
  { value: "pilar", label: "Pilar" },
  { value: "escalera", label: "Escalera" },
];

const OPC_OBRA_HID: OpcionEnum[] = [
  { value: "alcantarilla", label: "Alcantarilla" },
  { value: "cuneta_triangular", label: "Cuneta triangular" },
  { value: "cuneta_rectangular", label: "Cuneta rectangular" },
  { value: "zanja_drenaje", label: "Zanja de drenaje" },
  { value: "canal_revestido", label: "Canal revestido" },
];

const CAMPOS_PLANO: CampoPlantilla[] = [
  { key: "eje_plano", label: "Plano / Eje", tipo: "texto", ancho: "md" },
  { key: "elemento", label: "Tag / Elemento", tipo: "texto", ancho: "sm" },
];


export const PLANTILLAS: Record<string, PlantillaCubicacion> = {
  movimientos_tierra: {
    id: "movimientos_tierra",
    nombre: "Movimientos de Tierra",
    icono: "🚜",
    unidadResultado: "m3",
    descripcionResultado: "m³ neto, m³ esponjado (compra)",
    campos: [
      { key: "largo", label: "Largo (m)", tipo: "numero", ancho: "sm" },
      { key: "ancho", label: "Ancho (m)", tipo: "numero", ancho: "sm" },
      { key: "profundidad", label: "Profundidad (m)", tipo: "numero", ancho: "sm" },
      { key: "esponjamiento", label: "% Esponjamiento", tipo: "numero", defaultValue: 20, ancho: "xs" },
    ]
  },
  hormigon_cimiento: { id: "hormigon_cimiento", nombre: "Hormigón Cimientos", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  hormigon_sobrecimiento: { id: "hormigon_sobrecimiento", nombre: "Hormigón Sobrecimientos", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  hormigon_radier: { id: "hormigon_radier", nombre: "Hormigón Radier", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "area", label: "Área", tipo: "numero", unidad: "m2" }, { key: "espesor", label: "Espesor", tipo: "numero", unidad: "m" }] },
  hormigon_muros: { id: "hormigon_muros", nombre: "Hormigón Muros", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }, { key: "espesor", label: "Espesor", tipo: "numero", unidad: "m" }] },
  hormigon_pilares: { id: "hormigon_pilares", nombre: "Hormigón Pilares", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  hormigon_vigas: { id: "hormigon_vigas", nombre: "Hormigón Vigas", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  hormigon_losas: { id: "hormigon_losas", nombre: "Hormigón Losas", icono: "🏗️", unidadResultado: "m3", descripcionResultado: "m³ H°", campos: [{ key: "area", label: "Área", tipo: "numero", unidad: "m2" }, { key: "espesor", label: "Espesor", tipo: "numero", unidad: "m" }] },
  enfierradura_fundacion: { id: "enfierradura_fundacion", nombre: "Acero Fundación", icono: "⛓️", unidadResultado: "kg", descripcionResultado: "kg Acero", campos: [{ key: "largo_total", label: "Largo Total Barras", tipo: "numero", unidad: "m" }, { key: "diametro", label: "Diámetro", tipo: "numero", unidad: "mm" }] },
  enfierradura_muros: { id: "enfierradura_muros", nombre: "Acero Muros", icono: "⛓️", unidadResultado: "kg", descripcionResultado: "kg Acero", campos: [{ key: "largo_total", label: "Largo Total Barras", tipo: "numero", unidad: "m" }, { key: "diametro", label: "Diámetro", tipo: "numero", unidad: "mm" }] },
  enfierradura_pilares: { id: "enfierradura_pilares", nombre: "Acero Pilares", icono: "⛓️", unidadResultado: "kg", descripcionResultado: "kg Acero", campos: [{ key: "largo_total", label: "Largo Total Barras", tipo: "numero", unidad: "m" }, { key: "diametro", label: "Diámetro", tipo: "numero", unidad: "mm" }] },
  enfierradura_vigas: { id: "enfierradura_vigas", nombre: "Acero Vigas", icono: "⛓️", unidadResultado: "kg", descripcionResultado: "kg Acero", campos: [{ key: "largo_total", label: "Largo Total Barras", tipo: "numero", unidad: "m" }, { key: "diametro", label: "Diámetro", tipo: "numero", unidad: "mm" }] },
  enfierradura_losas: { id: "enfierradura_losas", nombre: "Acero Losas", icono: "⛓️", unidadResultado: "kg", descripcionResultado: "kg Acero", campos: [{ key: "largo_total", label: "Largo Total Barras", tipo: "numero", unidad: "m" }, { key: "diametro", label: "Diámetro", tipo: "numero", unidad: "mm" }] },
  albanileria: { id: "albanileria", nombre: "Albañilería", icono: "🧱", unidadResultado: "m2", descripcionResultado: "m² Muro", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  aislacion: { id: "aislacion", nombre: "Aislación", icono: "🌡️", unidadResultado: "m2", descripcionResultado: "m² Aislante", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  revestimientos: { id: "revestimientos", nombre: "Revestimientos", icono: "🏠", unidadResultado: "m2", descripcionResultado: "m² Revestimiento", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  techumbre: { id: "techumbre", nombre: "Techumbre", icono: "🏠", unidadResultado: "m2", descripcionResultado: "m² Cubierta", campos: [{ key: "area", label: "Área", tipo: "numero", unidad: "m2" }] },
  pintura: { id: "pintura", nombre: "Pintura", icono: "🎨", unidadResultado: "m2", descripcionResultado: "m² Pintura", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] },
  pavimento_vial: { id: "pavimento_vial", nombre: "Pavimento Vial", icono: "🛣️", unidadResultado: "m3", descripcionResultado: "m³ Pavimento", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "espesor", label: "Espesor", tipo: "numero", unidad: "m" }] },
  obras_hidraulicas: { id: "obras_hidraulicas", nombre: "Obras Hidráulicas", icono: "🌊", unidadResultado: "m3", descripcionResultado: "m³ Obra", campos: [{ key: "largo", label: "Largo", tipo: "numero", unidad: "m" }, { key: "ancho", label: "Ancho", tipo: "numero", unidad: "m" }, { key: "alto", label: "Alto", tipo: "numero", unidad: "m" }] }
};

export const ESPECIALIDADES_ORDEN: EspecialidadId[] = [
  "movimientos_tierra",
  "hormigon_cimiento", "hormigon_sobrecimiento", "hormigon_radier",
  "hormigon_muros", "hormigon_pilares", "hormigon_vigas", "hormigon_losas",
  "enfierradura_fundacion", "enfierradura_muros", "enfierradura_pilares", "enfierradura_vigas", "enfierradura_losas",
  "albanileria", "aislacion", "revestimientos",
  "techumbre", "pintura", "pavimento_vial", "obras_hidraulicas"
];

// ── Helpers internos ──────────────────────────────────────────────────────────

/** Redondea a 2 decimales */
function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Valor seguro desde campo (número) */
function n(campos: Record<string, number | string>, key: string): number {
  return Number(campos[key]) || 0;
}

/** Valor seguro desde campo (string/enum) */
function s(campos: Record<string, number | string>, key: string): string {
  return String(campos[key] ?? "");
}

// ── calcularLineaEspecializada ────────────────────────────────────────────────

export function calcularLineaEspecializada(
  id: string,
  proyectoId: string,
  capituloId: string,
  especialidadGral: string,
  especialidadId: EspecialidadId,
  referencia: ReferenciaPlanimetrica,
  camposGeometria: Record<string, any>,
  especificacionTecnica?: EspecificacionTecnica
): LineaCubicacion {
  const especialidad = especialidadId;
  const campos = camposGeometria;
  const descripcion = especialidad;
  let resultado: ResultadoLinea;

  switch (especialidad) {

    case "movimientos_tierra": {
      const l = n(campos, "largo");
      const a = n(campos, "ancho");
      const p = n(campos, "profundidad");
      const t = s(campos, "tipo") || "excavacion";
      const vol = r2(l * a * p);
      const factor = t === "excavacion" ? 1.25 : 1.30;
      const vMerma = r2(vol * factor);
      resultado = { cantidadNeta: vol, unidad: "m3", mermaFactor: factor, cantidadConMerma: vMerma, insumos: [{ material: t === "excavacion" ? "Excavación suelta" : "Material de Relleno", cantidad: vMerma, unidad: "m3" }], nota: factor > 1.25 ? "+30% compactación" : "+25% esponjamiento" };
      break;
    }
    case "hormigon_cimiento":
    case "hormigon_sobrecimiento":
    case "hormigon_radier":
    case "hormigon_muros":
    case "hormigon_losas": {
      const l = n(campos, "largo");
      const a = n(campos, "ancho") || n(campos, "espesor");
      const h = n(campos, "alto") || n(campos, "espesor") || 1;
      let vol = r2(l * a * h);
      const vano = n(campos, "vol_vano");
      if (vano > 0.05) vol = Math.max(0, vol - vano);
      const vMerma = r2(vol * 1.05);
      resultado = { cantidadNeta: vol, unidad: "m3", mermaFactor: 1.05, cantidadConMerma: vMerma, insumos: [{ material: "Hormigón premezclado", cantidad: vMerma, unidad: "m3" }], nota: "NCh 353 aplicable (5% despunte)" };
      break;
    }
    case "hormigon_pilares":
    case "hormigon_vigas": {
      const c = n(campos, "cantidad") || 1;
      const l = n(campos, "largo") || n(campos, "alto") || 1;
      const a = n(campos, "lado_a") || n(campos, "ancho") || 1;
      const b = n(campos, "lado_b") || n(campos, "alto") || 1;
      let vol = 0;
      if (especialidad === "hormigon_pilares") {
        vol = r2(c * a * b * l);
      } else {
        const ancho = n(campos, "ancho");
        const alto = n(campos, "alto");
        const largo = n(campos, "largo");
        vol = r2(c * ancho * alto * largo);
      }
      const vMerma = r2(vol * 1.05);
      resultado = { cantidadNeta: vol, unidad: "m3", mermaFactor: 1.05, cantidadConMerma: vMerma, insumos: [{ material: "Hormigón premezclado", cantidad: vMerma, unidad: "m3" }], nota: c + " elementos idénticos" };
      break;
    }
    case "enfierradura_fundacion":
    case "enfierradura_muros":
    case "enfierradura_pilares":
    case "enfierradura_vigas":
    case "enfierradura_losas": {
      const diam = Number(s(campos, "diametro") || 12) as DiametroAcero;
      const L = n(campos, "longitud");
      const nb = n(campos, "n_barras") || 1;
      const kgml = KG_POR_ML_ACERO[diam] ?? 0.888;
      const peso = r2(L * nb * kgml);
      const pesoMerma = r2(peso * 1.12);
      resultado = { cantidadNeta: peso, unidad: "kg", mermaFactor: 1.12, cantidadConMerma: pesoMerma, insumos: [{ material: "Acero A630 φ" + diam + "mm", cantidad: pesoMerma, unidad: "kg" }], nota: "NCh 204: 12% despunte" };
      break;
    }
    case "aislacion":
    case "revestimientos": {
      const l = n(campos, "largo");
      const a = n(campos, "alto");
      const area = r2(l * a);
      const m = especialidad === "aislacion" ? 1.05 : 1.1;
      const areaMerma = r2(area * m);
      resultado = { cantidadNeta: area, unidad: "m2", mermaFactor: m, cantidadConMerma: areaMerma, insumos: [{ material: especialidad === "aislacion" ? "Aislante térmico" : "Revestimiento", cantidad: areaMerma, unidad: "m2" }], nota: "+"+Math.round((m-1)*100)+"% cortes" };
      break;
    }

    // ── Excavación (MOP Manual de Carreteras §3.7 y NCh353) ─────────────────
    case "excavacion": {
      const largo = n(campos, "largo");
      const anchoBase = n(campos, "ancho");
      const prof = n(campos, "profundidad");
      const talud = n(campos, "talud");
      const terreno = (s(campos, "terreno") || "tierra_comun") as TipoTerreno;
      const reqMoldaje = s(campos, "requiere_moldaje") === "si";
      
      // NCh353:2018 - Sobre-ancho por espacio de trabajo
      const ancho = reqMoldaje ? anchoBase + SOBRE_ANCHO_EXCAVACION_M : anchoBase;
      const factor = FACTOR_ESPONJAMIENTO[terreno] ?? 1.25;

      // Volumen geométrico neto (con talud): V = largo × (ancho + talud × prof) × prof
      const volNeto = r2(largo * (ancho + talud * prof) * prof);
      const volSuelto = r2(volNeto * factor);
      const camiones = Math.ceil(volSuelto / 15);

      resultado = {
        cantidadNeta: volNeto,
        unidad: "m3",
        mermaFactor: factor, // incluye esponjamiento como factor de información
        cantidadConMerma: volSuelto,
        insumos: [
          {
            material: "Vol. suelto retiro (APU)",
            cantidad: volSuelto,
            unidad: "m3",
            nota: `Factor ${factor}x (${terreno.replace("_", " ")})`,
          },
          {
            material: "Camiones 15 m³ estimados",
            cantidad: camiones,
            unidad: "un",
            nota: `${volSuelto} m³ ÷ 15`,
          },
        ],
          nota: reqMoldaje 
          ? `+${SOBRE_ANCHO_EXCAVACION_M}m ancho (NCh353) | Esponj. ${Math.round((factor - 1) * 100)}%`
          : `Esponj. ${Math.round((factor - 1) * 100)}% — Manual MOP §3.7`,
      };
      break;
    }

    // ── Hormigón (NCh353:2018) ──────────────────────────────────────────
    case "hormigon": {
      // Acepta formato `despiece: []` o campos planos {largo, ancho, alto, vol_vano}
      let despiece: any[] = Array.isArray(campos.despiece) ? campos.despiece : [];
      if (despiece.length === 0 && (campos.largo || campos.ancho || campos.alto)) {
        despiece = [
          {
            elemento: "1",
            largo: campos.largo ?? 0,
            ancho: campos.ancho ?? 0,
            alto: campos.alto ?? 0,
            vol_vano: campos.vol_vano ?? 0,
          },
        ];
      }

      let volNeto = 0;
      for (const fila of despiece) {
        const l = Number(fila.largo) || 0;
        const a = Number(fila.ancho) || 0;
        const h = Number(fila.alto) || 0;
        const vVano = Number(fila.vol_vano) || 0;

        let volParcial = l * a * h;
        // NCh353:2018 - Descuento sólo si vano > 0.05 m3
        if (vVano > UMBRAL_VANO_HORMIGON_M3) {
          volParcial = Math.max(0, volParcial - vVano);
        }
        volNeto += volParcial;
      }

      volNeto = r2(volNeto);
      const volConMermaInfo = r2(volNeto * (1 + MERMA_HORMIGON)); // info APU

      resultado = {
        cantidadNeta: volNeto,
          unidad: "m3",
          mermaFactor: 1 + MERMA_HORMIGON,
          cantidadConMerma: volConMermaInfo,
        insumos: [
          {
            material: "Hormigón de compra (APU)",
            cantidad: volConMermaInfo,
            unidad: "m3",
            nota: "+5% tolerancia obra",
          },
        ],
        nota: `Cálculo por despiece (${despiece.length} líneas) — Regla vanos NCh353 aplicada`,
      };
      break;
    }

    // ── Mezclas en obra ───────────────────────────────────────────────────
    case "mezclas_obra": {
      const tipoMezcla = (s(campos, "tipo_mezcla") ||
        "hormigon_h20") as TipoMezcla;
      const volumen = n(campos, "volumen");
      const receta = RECETAS_MEZCLAS[tipoMezcla];

      const insumos: InsumoDesglosado[] = receta.insumos.map((ins) => ({
        material: ins.material,
        cantidad:
          ins.redondeo === "ceil"
            ? Math.ceil(volumen * ins.factorPorM3)
            : r2(volumen * ins.factorPorM3),
        unidad: ins.unidad,
        nota: `${ins.factorPorM3} ${ins.unidad}/m³`,
      }));

      resultado = {
        cantidadNeta: volumen,
        unidad: "m3",
        mermaFactor: 1.0,
        cantidadConMerma: volumen,
        insumos,
        nota: receta.nombre,
      };
      break;
    }

    // ── Moldajes (NCh353:2018) ──────────────────────────────────────────
    case "moldajes": {
      // Acepta `despiece: []` o campos planos {largo, alto, usos}
      let despiece: any[] = Array.isArray(campos.despiece) ? campos.despiece : [];
      const usos = Math.max(1, n(campos, "usos") || 3);
      if (despiece.length === 0 && (campos.largo || campos.alto)) {
        despiece = [
          { tipo: "losa", largo: campos.largo ?? 0, alto: campos.alto ?? 0, caras: 1, area_vano: 0 },
        ];
      }

      let m2Neto = 0;
      for (const fila of despiece) {
        const l = Number(fila.largo) || 0;
        const a = Number(fila.alto) || 0;
        const caras = Number(fila.caras) || 1;
        const aVano = Number(fila.area_vano) || 0;

        let areaParcial = l * a * caras;
        // NCh353:2018 - Descuento sólo si vano > 3.0 m2
        if (aVano > UMBRAL_VANO_MOLDAJE_M2) {
          areaParcial = Math.max(0, areaParcial - aVano);
        }
        m2Neto += areaParcial;
      }

      m2Neto = r2(m2Neto);
      const m2uso = r2(m2Neto / usos);

      resultado = {
        cantidadNeta: m2Neto,
        unidad: "m2",
        mermaFactor: 1.0, // NCh353:2018 geométrica
        // Para moldajes la métrica de compra útil es m² por uso (m2uso)
        cantidadConMerma: m2uso,
        insumos: [
          {
            material: "Tablero por uso (APU)",
            cantidad: m2uso,
            unidad: "m2",
            nota: `${usos} usos prorrateados`,
          },
        ],
        nota: `${despiece.length} líneas despiece | ${usos} usos | NCh353 vanos > 3m²`,
      };
      break;
    }

    // ── Enfierradura (NCh204:2006 y NCh353:2018) ─────────────────────────
    case "enfierradura": {
      // Acepta `despiece: []` o campos planos {diametro, largo, cantidad}
      let despiece: any[] = Array.isArray(campos.despiece) ? campos.despiece : [];
      if (despiece.length === 0 && (campos.diametro || campos.largo || campos.cantidad)) {
        despiece = [
          {
            elemento: "1",
            diametro: campos.diametro ?? 12,
            longitud: campos.largo ?? 0,
            ganchos: 0,
            n_elementos: 1,
            n_barras: campos.cantidad ?? 1,
          },
        ];
      }

      let kgNeto = 0;
      const kgPorDiametro: Record<number, number> = {};

      for (const fila of despiece) {
        const diam = Number(fila.diametro || 12) as DiametroAcero;
        const L = Number(fila.longitud) || 0;
        const ganchos = Number(fila.ganchos) || 0;
        const nEle = Number(fila.n_elementos) || 1;
        const nBar = Number(fila.n_barras) || 1;

        const kgml = KG_POR_ML_ACERO[diam] ?? 0.888;
        const longTotal = (L + ganchos) * nEle * nBar;
        const pesoParcial = longTotal * kgml;

        kgNeto += pesoParcial;
        kgPorDiametro[diam] = (kgPorDiametro[diam] || 0) + pesoParcial;
      }

      kgNeto = r2(kgNeto);
      const kgConMermaInfo = r2(kgNeto * (1 + MERMA_ENFIERRADURA));

      resultado = {
        cantidadNeta: kgNeto,
        unidad: "kg",
        mermaFactor: 1.0,
        cantidadConMerma: kgConMermaInfo,
        insumos: Object.entries(kgPorDiametro).map(([diam, peso]) => ({
          material: `Acero A630 φ${diam}mm (APU)`,
          cantidad: r2(peso * (1 + MERMA_ENFIERRADURA)),
          unidad: "kg",
          nota: `12% merma NCh204 inc. en APU`,
        })),
        nota: `Despiece de ${despiece.length} líneas — Total Nominal: ${kgNeto} kg`,
      };
      break;
    }

    // ── Albañilería (NCh353:2018) ──────────────────────────────────────────
    case "albanileria": {
      // Acepta `despiece: []` o campos planos {largo, alto, area_vano, tipo_ladrillo}
      let despiece: any[] = Array.isArray(campos.despiece) ? campos.despiece : [];
      if (despiece.length === 0 && (campos.largo || campos.alto)) {
        despiece = [
          {
            eje: "1",
            tipo_ladrillo: campos.tipo_ladrillo ?? "princesa",
            largo: campos.largo ?? 0,
            alto: campos.alto ?? 0,
            area_vano: campos.area_vano ?? 0,
          },
        ];
      }

      let m2Neto = 0;
      let ladrillosTotales = 0;

      for (const fila of despiece) {
        const l = Number(fila.largo) || 0;
        const a = Number(fila.alto) || 0;
        const aVano = Number(fila.area_vano) || 0;
        const tipoLad = String(fila.tipo_ladrillo || "princesa") as TipoLadrillo;

        let areaParcial = l * a;
        // Ley de vanos NCh353:2018: descuento sólo si vano > 3.0 m²
        if (aVano > UMBRAL_VANO_ALBANILERIA_M2) {
          areaParcial = Math.max(0, areaParcial - aVano);
        }
        m2Neto += areaParcial;

        const unxm2 = LADRILLOS_POR_M2[tipoLad] ?? 32;
        ladrillosTotales += areaParcial * unxm2;
      }

      m2Neto = r2(m2Neto);
      const ladrillosCompra = Math.ceil(ladrillosTotales * 1.05); // 5% despunte para APU

      resultado = {
        cantidadNeta: m2Neto,
        unidad: "m2",
        mermaFactor: 1.0, // NCh353:2018
        cantidadConMerma: m2Neto,
        insumos: [
          {
            material: `Ladrillos surtidos (APU)`,
            cantidad: ladrillosCompra,
            unidad: "un",
            nota: `5% despunte incluido`,
          },
        ],
        nota: `${despiece.length} muros | Ley de Vanos NCh353:2018 aplicada`,
      };
      break;
    }

    // ── Techumbre (OGUC Art.5.7.5) ─────────────────────────────────────────
    case "techumbre": {
      const largo = n(campos, "largo");
      const anchoplanta = n(campos, "ancho_planta");
      const pendiente = n(campos, "pendiente");
      const factor = factorPendiente(pendiente);
      const m2Planta = r2(largo * anchoplanta);
      const m2Real = r2(m2Planta * factor);
      const m2Compra = r2(m2Real * (1 + TRASLAPO_CUBIERTA)); // +10% traslapo

      resultado = {
        cantidadNeta: m2Real,
        unidad: "m2",
        mermaFactor: factor,
        cantidadConMerma: m2Compra,
        insumos: [
          {
            material: "m² cubierta (con traslapo)",
            cantidad: m2Compra,
            unidad: "m2",
            nota: `+10% traslapo — factor pendiente ${r2(factor)}x`,
          },
        ],
        nota: `Pendiente ${pendiente}% → ×${r2(factor)} | planta ${m2Planta}m² → real ${m2Real}m² | compra ${m2Compra}m²`,
      };
      break;
    }

    // ── Pintura ────────────────────────────────────────────────────────────
    case "pintura": {
      const m2 = r2(n(campos, "largo") * n(campos, "alto"));
      const manos = n(campos, "manos") || 2;
      const rendim = n(campos, "rendimiento") || 10;
      const litros = Math.ceil((m2 * manos) / rendim);

      resultado = {
        cantidadNeta: m2,
        unidad: "m2",
        mermaFactor: 1.0,
        cantidadConMerma: m2,
        insumos: [
          {
            material: "Pintura",
            cantidad: litros,
            unidad: "lt",
            nota: `${m2}m² × ${manos} manos ÷ ${rendim}m²/lt`,
          },
        ],
        nota: `${m2}m² × ${manos} manos = ${litros}lt (${rendim}m²/lt)`,
      };
      break;
    }

    // ── Pavimento Vial (MOP §3.703) ───────────────────────────────────────
    case "pavimento_vial": {
      const largo = n(campos, "largo");
      const ancho = n(campos, "ancho");
      const espesor = n(campos, "espesor");
      const tipoBase = (s(campos, "tipo_base") || "base_granular") as TipoBase;
      const factor = FACTOR_COMPACTACION[tipoBase] ?? 1.3;
      const m3Compact = r2(largo * ancho * espesor);
      const m3Suelto = r2(m3Compact * factor);

      resultado = {
        cantidadNeta: m3Compact,
        unidad: "m3",
        mermaFactor: factor,
        cantidadConMerma: m3Suelto,
        insumos: [
          {
            material: `${tipoBase.replace(/_/g, " ")} (suelto en pozo)`,
            cantidad: m3Suelto,
            unidad: "m3",
            nota: `Factor compactación ${factor}x — MOP §3.703`,
          },
        ],
        nota: `Compact. ${m3Compact}m³ → compra suelto ${m3Suelto}m³ (+${Math.round((factor - 1) * 100)}%)`,
      };
      break;
    }

    // ── Obras Hidráulicas ─────────────────────────────────────────────────
    case "obras_hidraulicas": {
      const largo = n(campos, "largo");
      const seccion = n(campos, "seccion");
      const vol = r2(largo * seccion);

      resultado = {
        cantidadNeta: vol,
        unidad: "m3",
        mermaFactor: 1.0,
        cantidadConMerma: vol,
        insumos: [],
        nota: `${largo}ml × ${seccion}m² = ${vol}m³`,
      };
      break;
    }

    case "traslapes": {
      const cant = n(campos, "cantidad");
      const diam = s(campos, "diametro");
      resultado = {
        cantidadNeta: cant,
        unidad: "un",
        mermaFactor: 1,
        cantidadConMerma: cant,
        insumos: [],
        nota: "Traslapes A/B/C",
      };
      break;
    }
    case "recubrimientos": {
      const area = n(campos, "area");
      resultado = {
        cantidadNeta: area,
        unidad: "m2",
        mermaFactor: 1,
        cantidadConMerma: area,
        insumos: [],
        nota: "Recubrimiento",
      };
      break;
    }
    case "ceramica": {
      const area = n(campos, "largo") * n(campos, "ancho");
      resultado = {
        cantidadNeta: area,
        unidad: "m2",
        mermaFactor: 1.1,
        cantidadConMerma: r2(area * 1.1),
        insumos: [
          { material: "Cerámica", cantidad: r2(area * 1.1), unidad: "m2" },
          {
            material: "Adhesivo Cerámico",
            cantidad: Math.ceil((area * 4) / 25),
            unidad: "saco",
          },
        ],
        nota: "Muros/Pisos",
      };
      break;
    }
    case "metalcon": {
      const largo = n(campos, "largo");
      resultado = {
        cantidadNeta: largo,
        unidad: "ml",
        mermaFactor: 1.05,
        cantidadConMerma: r2(largo * 1.05),
        insumos: [],
        nota: "Metalcon",
      };
      break;
    }
    case "piso_flotante": {
      const area = n(campos, "area");
      resultado = {
        cantidadNeta: area,
        unidad: "m2",
        mermaFactor: 1.1,
        cantidadConMerma: r2(area * 1.1),
        insumos: [],
        nota: "Piso",
      };
      break;
    }
    case "pastelones": {
      const area = n(campos, "area");
      resultado = {
        cantidadNeta: area,
        unidad: "m2",
        mermaFactor: 1.05,
        cantidadConMerma: r2(area * 1.05),
        insumos: [],
        nota: "Pastelones",
      };
      break;
    }
    case "tabiqueria": {
      const area = n(campos, "largo") * n(campos, "alto");
      resultado = {
        cantidadNeta: area,
        unidad: "m2",
        mermaFactor: 1.05,
        cantidadConMerma: r2(area * 1.05),
        insumos: [],
        nota: "Tabiquería",
      };
      break;
    }
    case "radier": {
      const vol = r2(n(campos, "area") * (n(campos, "espesor") / 100));
      resultado = {
        cantidadNeta: vol,
        unidad: "m3",
        mermaFactor: 1.05,
        cantidadConMerma: r2(vol * 1.05),
        insumos: [],
        nota: "Radier",
      };
      break;
    }
    case "presupuesto": {
      const monto = n(campos, "monto");
      resultado = {
        cantidadNeta: monto,
        unidad: "un",
        mermaFactor: 1,
        cantidadConMerma: monto,
        insumos: [],
        nota: "Presupuesto",
      };
      break;
    }
    case "verificador": {
      const monto = n(campos, "monto");
      resultado = {
        cantidadNeta: monto,
        unidad: "un",
        mermaFactor: 1,
        cantidadConMerma: monto,
        insumos: [],
        nota: "Verificador",
      };
      break;
    }
    case "comparador": {
      const monto = n(campos, "montoA");
      resultado = {
        cantidadNeta: monto,
        unidad: "un",
        mermaFactor: 1,
        cantidadConMerma: monto,
        insumos: [],
        nota: "Comparador",
      };
      break;
    }

    default: {
      resultado = {
        cantidadNeta: 0,
        unidad: "m3",
        mermaFactor: 1.0,
        cantidadConMerma: 0,
        insumos: [],
        nota: "",
      };
    }
  }

  const resultadoNeto: ResultadoCubicacion = {
    unidadNormativa: resultado.unidad as any,
    cantidadNeta: resultado.cantidadNeta,
    precision: 3,
    cantidadCompra: resultado.cantidadConMerma,
    mermaCompraPct: Math.round((resultado.mermaFactor - 1) * 100),
  };

  return {
    id,
    proyectoId,
    capituloId,
    especialidadId,
    partidaId: especialidadGral,
    reglaCubicacionId: especialidadGral,
    versionRegla: "NCh353:2018",
    metodoIngreso: "PARAMETRICO",
    referencia,
    cantidadElementos: Number(campos.n_elementos) || 1,
    camposGeometria,
    especificacionTecnica,
    descuentos: [],
    intersecciones: [],
    formulaSnapshot: resultado.nota || "",
    variablesFormulaSnapshot: campos,
    resultadoNeto,
    estado: "BORRADOR",
    organizationId: "pending",
    calculistaId: "current_user", // To be injected by UI
    creadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
    version: 1
  };
}

// ── calcularTotalCubicacion ───────────────────────────────────────────────────


export function calcularTotalCubicacion(lineas: LineaCubicacion[]): TotalCubicacion {
  if (lineas.length === 0) {
    return {
      subtotalNeto: 0,
      unidad: "m3" as any,
      mermaPromedio: 0,
      totalConMerma: 0,
      insumosTotales: [],
      lineas: [],
    };
  }

  const unidad = lineas[0].resultadoNeto.unidadNormativa;
  const subtotalNeto = Number(lineas.reduce((s, l) => s + l.resultadoNeto.cantidadNeta, 0).toFixed(2));
  const totalConMerma = Number(lineas.reduce((s, l) => s + (l.resultadoNeto.cantidadCompra || l.resultadoNeto.cantidadNeta), 0).toFixed(2));
  const mermaPromedio = subtotalNeto > 0 ? Number(((totalConMerma / subtotalNeto - 1) * 100).toFixed(2)) : 0;

  return {
    subtotalNeto,
    unidad: unidad as any,
    mermaPromedio,
    totalConMerma,
    insumosTotales: [],
    lineas,
  };
}
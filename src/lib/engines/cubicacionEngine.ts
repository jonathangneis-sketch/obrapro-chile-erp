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
  | "excavacion"
  | "hormigon"
  | "mezclas_obra"
  | "moldajes"
  | "enfierradura"
  | "albanileria"
  | "techumbre"
  | "pintura"
  | "pavimento_vial"
  | "obras_hidraulicas"
  | "traslapes"
  | "recubrimientos"
  | "ceramica"
  | "metalcon"
  | "piso_flotante"
  | "pastelones"
  | "tabiqueria"
  | "radier"
  | "presupuesto"
  | "verificador"
  | "comparador";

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
  icono: string;
  unidadResultado: UnidadMedida;
  descripcionResultado: string;
  campos: CampoPlantilla[];
}

// ── Resultado por línea ───────────────────────────────────────────────────────

export interface InsumoDesglosado {
  material: string;
  cantidad: number;
  unidad: UnidadMedida;
  nota?: string;
}

export interface ResultadoLinea {
  cantidadNeta: number;
  unidad: UnidadMedida;
  mermaFactor: number;
  cantidadConMerma: number;
  insumos: InsumoDesglosado[];
  nota: string;
}

export interface LineaCubicacion {
  id: string;
  partidaId?: string; // Gancho para Gantt/Presupuesto Maestro
  especialidad: EspecialidadId;
  descripcion: string;
  campos: Record<string, any>;
  resultado: ResultadoLinea;
}

export interface TotalCubicacion {
  subtotalNeto: number;
  unidad: UnidadMedida;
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

export const PLANTILLAS: Record<EspecialidadId, PlantillaCubicacion> = {
  excavacion: {
    id: "excavacion",
    nombre: "Excavación",
    icono: "🚜",
    unidadResultado: "m3",
    descripcionResultado: "m³ banco + m³ suelto (camiones)",
    campos: [
      {
        key: "largo",
        label: "Largo",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "ancho",
        label: "Ancho",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "profundidad",
        label: "Prof.",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "talud",
        label: "Talud H:V",
        tipo: "numero",
        defaultValue: 0,
        ancho: "xs",
      },
      {
        key: "terreno",
        label: "Terreno",
        tipo: "enum",
        opciones: OPC_TERRENO,
        ancho: "md",
      },
      {
        key: "requiere_moldaje",
        label: "Moldaje/Entibación",
        tipo: "enum",
        opciones: [
          { value: "no", label: "No" },
          { value: "si", label: "Sí (sobre-ancho normativo NCh353)" }
        ],
        defaultValue: "no",
        ancho: "sm",
      }
    ],
  },

  hormigon: {
    id: "hormigon",
    nombre: "Hormigón",
    icono: "🏗️",
    unidadResultado: "m3",
    descripcionResultado: "m³ neto colocado",
    campos: [
      {
        key: "despiece",
        label: "Planilla de Elementos (Despiece)",
        tipo: "grid",
        ancho: "lg",
        columnas: [
          { key: "elemento", label: "Elemento", tipo: "texto", ancho: "md" },
          { key: "largo", label: "Largo (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "ancho", label: "Ancho (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "alto", label: "Alto (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "vol_vano", label: "Vano/Vacío (m³)", tipo: "numero", unidad: "m³", defaultValue: 0, ancho: "sm" },
        ],
        defaultValue: []
      }
    ],
  },

  mezclas_obra: {
    id: "mezclas_obra",
    nombre: "Mezclas Obra",
    icono: "🪣",
    unidadResultado: "m3",
    descripcionResultado: "m³ + explosión insumos de compra",
    campos: [
      {
        key: "tipo_mezcla",
        label: "Tipo mezcla",
        tipo: "enum",
        opciones: OPC_MEZCLA,
        ancho: "lg",
      },
      {
        key: "volumen",
        label: "Volumen (m³)",
        tipo: "numero",
        unidad: "m³",
        ancho: "md",
      },
    ],
  },

  moldajes: {
    id: "moldajes",
    nombre: "Moldajes",
    icono: "🪵",
    unidadResultado: "m2",
    descripcionResultado: "m² colocado / m² por uso",
    campos: [
      {
        key: "despiece",
        label: "Planilla de Moldajes",
        tipo: "grid",
        ancho: "lg",
        columnas: [
          { key: "tipo", label: "Elemento", tipo: "enum", opciones: OPC_MOLDAJE, ancho: "md" },
          { key: "largo", label: "Largo (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "alto", label: "Alto (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "caras", label: "Caras", tipo: "numero", defaultValue: 1, min: 1, ancho: "xs" },
          { key: "area_vano", label: "Vanos (m²)", tipo: "numero", unidad: "m²", defaultValue: 0, ancho: "sm" },
        ],
        defaultValue: []
      },
      {
        key: "usos",
        label: "Usos previstos",
        tipo: "numero",
        defaultValue: 3,
        ancho: "sm",
      }
    ],
  },

  enfierradura: {
    id: "enfierradura",
    nombre: "Enfierradura",
    icono: "🦺",
    unidadResultado: "kg",
    descripcionResultado: "kg acero A630-420H + 12% merma (NCh204)",
    campos: [
      {
        key: "despiece",
        label: "Planilla de Fierro",
        tipo: "grid",
        ancho: "lg",
        columnas: [
          { key: "elemento", label: "Elemento/Posición", tipo: "texto", ancho: "md" },
          { key: "diametro", label: "Diámetro (φ)", tipo: "enum", opciones: OPC_DIAMETRO, ancho: "sm" },
          { key: "longitud", label: "L. Barra (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "ganchos", label: "Ganchos/Traslapes (m)", tipo: "numero", unidad: "m", defaultValue: 0, ancho: "sm" },
          { key: "n_elementos", label: "N° Elementos", tipo: "numero", defaultValue: 1, min: 1, ancho: "xs" },
          { key: "n_barras", label: "N° Barras", tipo: "numero", defaultValue: 1, min: 1, ancho: "xs" },
        ],
        defaultValue: []
      }
    ],
  },

  albanileria: {
    id: "albanileria",
    nombre: "Albañilería",
    icono: "🧱",
    unidadResultado: "m2",
    descripcionResultado: "m² neto + unidades ladrillo (NCh353)",
    campos: [
      {
        key: "despiece",
        label: "Planilla de Muros Albañilería",
        tipo: "grid",
        ancho: "lg",
        columnas: [
          { key: "eje", label: "Eje/Elemento", tipo: "texto", ancho: "md" },
          { key: "tipo_ladrillo", label: "Ladrillo", tipo: "enum", opciones: OPC_LADRILLO, ancho: "md" },
          { key: "largo", label: "Largo (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "alto", label: "Alto (m)", tipo: "numero", unidad: "m", ancho: "sm" },
          { key: "area_vano", label: "Vano/Puerta (m²)", tipo: "numero", unidad: "m²", defaultValue: 0, ancho: "sm" },
        ],
        defaultValue: []
      }
    ],
  },

  techumbre: {
    id: "techumbre",
    nombre: "Techumbre",
    icono: "🏠",
    unidadResultado: "m2",
    descripcionResultado: "m² real cubierta (corregido pendiente OGUC)",
    campos: [
      {
        key: "largo",
        label: "Largo",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "ancho_planta",
        label: "Ancho planta",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "pendiente",
        label: "Pendiente",
        tipo: "numero",
        unidad: "%",
        ancho: "xs",
      },
    ],
  },

  pintura: {
    id: "pintura",
    nombre: "Pintura",
    icono: "🎨",
    unidadResultado: "m2",
    descripcionResultado: "m² + litros de pintura",
    campos: [
      {
        key: "largo",
        label: "Largo",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      { key: "alto", label: "Alto", tipo: "numero", unidad: "m", ancho: "sm" },
      {
        key: "manos",
        label: "Manos",
        tipo: "numero",
        defaultValue: 2,
        ancho: "xs",
      },
      {
        key: "rendimiento",
        label: "m²/lt",
        tipo: "numero",
        defaultValue: 10,
        ancho: "xs",
      },
    ],
  },

  pavimento_vial: {
    id: "pavimento_vial",
    nombre: "Pavimento Vial",
    icono: "🛣️",
    unidadResultado: "m3",
    descripcionResultado: "m³ compactado + m³ suelto compra (MOP)",
    campos: [
      {
        key: "largo",
        label: "Largo",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "ancho",
        label: "Ancho",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      {
        key: "espesor",
        label: "Espesor",
        tipo: "numero",
        unidad: "m",
        ancho: "xs",
      },
      {
        key: "tipo_base",
        label: "Material",
        tipo: "enum",
        opciones: OPC_BASE,
        ancho: "lg",
      },
    ],
  },

  traslapes: {
    id: "traslapes",
    nombre: "Traslapes",
    icono: "🔗",
    unidadResultado: "ml",
    descripcionResultado: "Longitud extra",
    campos: [
      {
        key: "diametro",
        label: "Diámetro",
        tipo: "enum",
        opciones: OPC_DIAMETRO,
      },
      { key: "cantidad", label: "Cant. Empalmes", tipo: "numero" },
    ],
  },
  recubrimientos: {
    id: "recubrimientos",
    nombre: "Recubrimientos",
    icono: "🛡",
    unidadResultado: "m2",
    descripcionResultado: "Área recubierta",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" },
      { key: "espesor", label: "Espesor (cm)", tipo: "numero" },
    ],
  },
  ceramica: {
    id: "ceramica",
    nombre: "Cerámica",
    icono: "🔳",
    unidadResultado: "m2",
    descripcionResultado: "Área + 10% merma",
    campos: [
      { key: "largo", label: "Largo (m)", tipo: "numero" },
      { key: "ancho", label: "Ancho (m)", tipo: "numero" },
    ],
  },
  metalcon: {
    id: "metalcon",
    nombre: "Metalcon",
    icono: "🏗",
    unidadResultado: "ml",
    descripcionResultado: "Perfilería",
    campos: [{ key: "largo", label: "Largo Total (m)", tipo: "numero" }],
  },
  piso_flotante: {
    id: "piso_flotante",
    nombre: "Piso Flotante",
    icono: "🪵",
    unidadResultado: "m2",
    descripcionResultado: "Piso",
    campos: [{ key: "area", label: "Área (m²)", tipo: "numero" }],
  },
  pastelones: {
    id: "pastelones",
    nombre: "Pastelones",
    icono: "🟫",
    unidadResultado: "m2",
    descripcionResultado: "Pavimento exterior",
    campos: [{ key: "area", label: "Área (m²)", tipo: "numero" }],
  },
  tabiqueria: {
    id: "tabiqueria",
    nombre: "Tabiquería",
    icono: "🧱",
    unidadResultado: "m2",
    descripcionResultado: "Muros livianos",
    campos: [
      { key: "largo", label: "Largo (m)", tipo: "numero" },
      { key: "alto", label: "Alto (m)", tipo: "numero" },
    ],
  },
  radier: {
    id: "radier",
    nombre: "Radier",
    icono: "⬜",
    unidadResultado: "m3",
    descripcionResultado: "Hormigón radier",
    campos: [
      { key: "area", label: "Área (m²)", tipo: "numero" },
      { key: "espesor", label: "Espesor (cm)", tipo: "numero" },
    ],
  },
  presupuesto: {
    id: "presupuesto",
    nombre: "Presupuesto",
    icono: "💰",
    unidadResultado: "un",
    descripcionResultado: "Presupuesto",
    campos: [{ key: "monto", label: "Monto", tipo: "numero" }],
  },
  verificador: {
    id: "verificador",
    nombre: "Verificador",
    icono: "✅",
    unidadResultado: "un",
    descripcionResultado: "Validación",
    campos: [{ key: "monto", label: "Monto Neto", tipo: "numero" }],
  },
  comparador: {
    id: "comparador",
    nombre: "Comparador",
    icono: "⚖",
    unidadResultado: "un",
    descripcionResultado: "Comparativa",
    campos: [
      { key: "montoA", label: "Monto A", tipo: "numero" },
      { key: "montoB", label: "Monto B", tipo: "numero" },
    ],
  },
  obras_hidraulicas: {
    id: "obras_hidraulicas",
    nombre: "Obras Hidráulicas",
    icono: "🌊",
    unidadResultado: "m3",
    descripcionResultado: "Volumen de obra hidráulica",
    campos: [
      {
        key: "tipo_obra",
        label: "Tipo",
        tipo: "enum",
        opciones: OPC_OBRA_HID,
        ancho: "lg",
      },
      {
        key: "largo",
        label: "Largo",
        tipo: "numero",
        unidad: "m",
        ancho: "sm",
      },
      { key: "seccion", label: "Sección (m²)", tipo: "numero", ancho: "sm" },
    ],
  },
};

export const ESPECIALIDADES_ORDEN: EspecialidadId[] = [
  "excavacion",
  "hormigon",
  "mezclas_obra",
  "moldajes",
  "enfierradura",
  "albanileria",
  "techumbre",
  "pintura",
  "pavimento_vial",
  "obras_hidraulicas",
  "traslapes",
  "recubrimientos",
  "ceramica",
  "metalcon",
  "piso_flotante",
  "pastelones",
  "tabiqueria",
  "radier",
  "presupuesto",
  "verificador",
  "comparador",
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
  especialidad: EspecialidadId,
  campos: Record<string, number | string>,
  descripcion = "",
  lineaId?: string,
): LineaCubicacion {
  const id = lineaId ?? crypto.randomUUID();
  let resultado: ResultadoLinea;

  switch (especialidad) {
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

  return { id, especialidad, descripcion, campos, resultado };
}

// ── calcularTotalCubicacion ───────────────────────────────────────────────────

export function calcularTotalCubicacion(
  lineas: LineaCubicacion[],
): TotalCubicacion {
  if (lineas.length === 0) {
    return {
      subtotalNeto: 0,
      unidad: "m3",
      mermaPromedio: 0,
      totalConMerma: 0,
      insumosTotales: [],
      lineas: [],
    };
  }

  const unidad = lineas[0].resultado.unidad;
  const subtotalNeto = r2(
    lineas.reduce((s, l) => s + l.resultado.cantidadNeta, 0),
  );
  const totalMerma = r2(
    lineas.reduce((s, l) => s + l.resultado.cantidadConMerma, 0),
  );
  const mermaPromedio =
    subtotalNeto > 0 ? r2((totalMerma / subtotalNeto - 1) * 100) : 0;

  // Consolidar insumos por material+unidad
  const mapa = new Map<string, InsumoDesglosado>();
  for (const linea of lineas) {
    for (const ins of linea.resultado.insumos) {
      const key = `${ins.material}__${ins.unidad}`;
      const ex = mapa.get(key);
      if (ex) {
        ex.cantidad = r2(ex.cantidad + ins.cantidad);
      } else {
        mapa.set(key, { ...ins });
      }
    }
  }

  return {
    subtotalNeto,
    unidad,
    mermaPromedio,
    totalConMerma: totalMerma,
    insumosTotales: [...mapa.values()],
    lineas,
  };
}

// ── crearLineaVacia ───────────────────────────────────────────────────────────

/**
 * Genera una línea vacía con los valores por defecto de la plantilla.
 * La propiedad `resultado` se inicializa en cero (sin necesidad de llamar al motor).
 */
export function crearLineaVacia(especialidad: EspecialidadId): LineaCubicacion {
  const plantilla = PLANTILLAS[especialidad];
  // Se deriva del tipo destino en vez de redeclararlo: al incorporarse el tipo
  // de campo "grid" (cuyo defaultValue es un arreglo de filas), esta variable
  // quedó más estrecha que `LineaCubicacion.campos` y el typecheck falló.
  // Con `LineaCubicacion["campos"]` cualquier cambio futuro del contrato se
  // propaga solo.
  const campos: LineaCubicacion["campos"] = {};

  for (const campo of plantilla.campos) {
    campos[campo.key] =
      campo.defaultValue ??
      (campo.tipo === "enum" ? (campo.opciones?.[0]?.value ?? "") : 0);
  }

  return calcularLineaEspecializada(especialidad, campos, "");
}

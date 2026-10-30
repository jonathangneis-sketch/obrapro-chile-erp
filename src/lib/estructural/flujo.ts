/**
 * Flujo guiado de Ingeniería Estructural: pasos, plantillas y pendientes.
 *
 * Lógica pura. Las cifras (suelo, Cs, R, cortante) las calcula
 * `src/lib/engines/motor-nch433-2026.ts`; aquí solo viven etiquetas, la
 * secuencia de pasos y la regla de qué falta. La zona sísmica NUNCA se asigna
 * sola: el profesional la elige y la confirma (NCh 433 cl. 4.1).
 */

import {
  estadoFlujoInicial,
  normalizarEstadoFlujo,
  type DefinicionPaso,
  type EstadoFlujo,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";
import {
  pendientesDatosProyecto,
  type CampoDato,
  type DatosProyectoIng,
} from "@/lib/ingenieria/datosProyecto";
import type {
  SistemaEstructural,
  ZonaSismica,
} from "@/lib/engines/motor-nch433-2026";

export const PASOS_ESTRUCTURAL: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Sistema estructural y categoría de ocupación.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Propietario, predio y profesional responsable.",
  },
  {
    id: "sismico",
    titulo: "Análisis sísmico",
    descripcion: "Zona, suelo, peso sísmico y cortante basal (NCh 433).",
  },
  {
    id: "elementos",
    titulo: "Elementos",
    descripcion: "Predimensionamiento de losa, viga, pilar y zapata.",
    opcional: true,
  },
  {
    id: "revision",
    titulo: "Revisión",
    descripcion: "Advertencias del motor y alcance del prediseño.",
  },
];

export const DATOS_REQUERIDOS_ESTRUCTURAL: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "profesional",
];

// ── Etiquetas (la clasificación de suelo, R y las cotas las calcula el motor) ──

export const ZONAS_SISMICAS: readonly { value: ZonaSismica; label: string }[] =
  [
    { value: "Z1", label: "Zona 1 — Ao=0.20g" },
    { value: "Z2", label: "Zona 2 — Ao=0.30g" },
    { value: "Z3", label: "Zona 3 — Ao=0.40g" },
  ];

export const SISTEMAS_ESTRUCTURALES: readonly {
  value: SistemaEstructural;
  label: string;
}[] = [
  { value: "hormigon_muros", label: "Muros de hormigón armado" },
  { value: "hormigon_porticos", label: "Pórticos de hormigón armado" },
  { value: "albanileria", label: "Albañilería confinada o reforzada" },
  { value: "acero", label: "Estructura de acero" },
  { value: "madera_ligero", label: "Madera liviana (plataforma)" },
  { value: "madera_clt", label: "Madera CLT (paneles masivos)" },
];

export type CategoriaOcupacion = "I" | "II" | "III" | "IV";

/** Tabla 6.1 NCh433: las categorías III y IV exigen I = 1,2. */
export const CATEGORIAS_OCUPACION: readonly {
  value: CategoriaOcupacion;
  label: string;
  importancia: number;
}[] = [
  { value: "I", label: "I — Menor (obras provisorias)", importancia: 1.0 },
  { value: "II", label: "II — Normal (habitacional)", importancia: 1.0 },
  {
    value: "III",
    label: "III — Importante (escuelas, recintos públicos)",
    importancia: 1.2,
  },
  {
    value: "IV",
    label: "IV — Esencial (hospitales, cuarteles)",
    importancia: 1.2,
  },
];

export function importanciaDeCategoria(categoria: string): number {
  return (
    CATEGORIAS_OCUPACION.find((c) => c.value === categoria)?.importancia ?? 1.0
  );
}

// ── Plantillas ─────────────────────────────────────────────────────────────

export interface PlantillaEstructural {
  id: string;
  nombre: string;
  descripcion: string;
  sistema: SistemaEstructural;
  categoria: CategoriaOcupacion;
}

export const PLANTILLAS_ESTRUCTURALES: readonly PlantillaEstructural[] = [
  {
    id: "vivienda-albanileria",
    nombre: "Vivienda de albañilería",
    descripcion: "Vivienda de 1 a 2 pisos en albañilería confinada o reforzada.",
    sistema: "albanileria",
    categoria: "II",
  },
  {
    id: "vivienda-madera",
    nombre: "Vivienda de madera liviana",
    descripcion: "Vivienda en entramado de madera (plataforma).",
    sistema: "madera_ligero",
    categoria: "II",
  },
  {
    id: "edificio-muros-hormigon",
    nombre: "Edificio de muros de hormigón",
    descripcion: "Edificio habitacional con muros de hormigón armado.",
    sistema: "hormigon_muros",
    categoria: "II",
  },
  {
    id: "edificio-porticos-hormigon",
    nombre: "Edificio de pórticos de hormigón",
    descripcion: "Edificio con pórticos de hormigón armado.",
    sistema: "hormigon_porticos",
    categoria: "II",
  },
  {
    id: "estructura-acero",
    nombre: "Estructura de acero",
    descripcion: "Galpón o edificio con estructura de acero.",
    sistema: "acero",
    categoria: "II",
  },
];

export function plantillaEstructuralPorId(
  id: string | null | undefined,
): PlantillaEstructural | null {
  return PLANTILLAS_ESTRUCTURALES.find((p) => p.id === id) ?? null;
}

// ── Estado ─────────────────────────────────────────────────────────────────

/** Campos del análisis sísmico que pueden venir propuestos (estimativos). */
export type CampoSismico = "zona" | "vs30" | "pisos" | "pesoW";

export interface EstadoFlujoEstructural {
  flujo: EstadoFlujo;
  sistema: SistemaEstructural | "";
  categoria: CategoriaOcupacion | "";
  zona: ZonaSismica | "";
  /** El profesional confirmó la zona para el emplazamiento. */
  zonaConfirmada: boolean;
  vs30: string;
  pisos: string;
  pesoW: string;
  /** Hay un resultado sísmico guardado que corresponde a estos datos. */
  calculado: boolean;
  /** Advertencias del motor: cuántas hay en el último resultado. */
  advertencias: number;
  /** El profesional revisó las advertencias del último cálculo. */
  revisado: boolean;
  /** Tipos de elemento ya predimensionados (losa, viga, pilar, zapata). */
  elementos: string[];
  /** Campos cargados desde el caso de ejemplo y aún no confirmados. */
  propuestos: CampoSismico[];
}

export function estadoEstructuralInicial(): EstadoFlujoEstructural {
  return {
    flujo: estadoFlujoInicial(PASOS_ESTRUCTURAL),
    sistema: "",
    categoria: "",
    zona: "",
    zonaConfirmada: false,
    vs30: "",
    pisos: "",
    pesoW: "",
    calculado: false,
    advertencias: 0,
    revisado: false,
    elementos: [],
    propuestos: [],
  };
}

const CAMPOS_SISMICOS: readonly CampoSismico[] = [
  "zona",
  "vs30",
  "pisos",
  "pesoW",
];

export function normalizarEstadoEstructural(
  raw: unknown,
): EstadoFlujoEstructural {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const zona = r.zona === "Z1" || r.zona === "Z2" || r.zona === "Z3" ? r.zona : "";
  const sistema = SISTEMAS_ESTRUCTURALES.some((s) => s.value === r.sistema)
    ? (r.sistema as SistemaEstructural)
    : "";
  const categoria = CATEGORIAS_OCUPACION.some((c) => c.value === r.categoria)
    ? (r.categoria as CategoriaOcupacion)
    : "";
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_ESTRUCTURAL),
    sistema,
    categoria,
    zona,
    zonaConfirmada: zona !== "" && r.zonaConfirmada === true,
    vs30: str(r.vs30),
    pisos: str(r.pisos),
    pesoW: str(r.pesoW),
    calculado: r.calculado === true,
    advertencias:
      typeof r.advertencias === "number" && r.advertencias > 0
        ? Math.round(r.advertencias)
        : 0,
    revisado: r.revisado === true,
    elementos: Array.isArray(r.elementos)
      ? [...new Set(r.elementos.filter((e): e is string => typeof e === "string"))]
      : [],
    propuestos: Array.isArray(r.propuestos)
      ? [
          ...new Set(
            r.propuestos.filter((c): c is CampoSismico =>
              CAMPOS_SISMICOS.includes(c as CampoSismico),
            ),
          ),
        ]
      : [],
  };
}

/** Número > 0 desde un campo de texto, o null. */
export function numeroPositivo(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Los cuatro datos que el motor necesita están completos y válidos. */
export function entradaSismicaCompleta(e: EstadoFlujoEstructural): boolean {
  return (
    e.zona !== "" &&
    e.zonaConfirmada &&
    e.sistema !== "" &&
    numeroPositivo(e.vs30) !== null &&
    numeroPositivo(e.pisos) !== null &&
    numeroPositivo(e.pesoW) !== null
  );
}

// ── Pendientes ─────────────────────────────────────────────────────────────

export function pendientesEstructural(entrada: {
  estado: EstadoFlujoEstructural;
  datos: DatosProyectoIng;
}): Pendiente[] {
  const { estado, datos } = entrada;
  const p: Pendiente[] = [];

  if (!estado.sistema) {
    p.push({
      texto: "Elige el sistema estructural",
      pasoId: "tipo",
      tipo: "falta",
    });
  }
  if (!estado.categoria) {
    p.push({
      texto: "Elige la categoría de ocupación (Tabla 6.1)",
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  p.push(
    ...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_ESTRUCTURAL, "datos"),
  );

  if (!estado.zona || !estado.zonaConfirmada) {
    p.push({
      texto: "Elige y confirma la zona sísmica del emplazamiento (NCh 433 cl. 4.1)",
      pasoId: "sismico",
      tipo: "falta",
    });
  }
  if (numeroPositivo(estado.vs30) === null) {
    p.push({ texto: "Falta el Vs30 (m/s)", pasoId: "sismico", tipo: "falta" });
  }
  if (numeroPositivo(estado.pisos) === null) {
    p.push({
      texto: "Falta el número de pisos",
      pasoId: "sismico",
      tipo: "falta",
    });
  }
  if (numeroPositivo(estado.pesoW) === null) {
    p.push({
      texto: "Falta el peso sísmico W (kN)",
      pasoId: "sismico",
      tipo: "falta",
    });
  }
  if (estado.propuestos.length > 0) {
    p.push({
      texto: `${estado.propuestos.length} dato(s) del análisis sísmico vienen del caso de ejemplo (estimativos): confirma o corrige`,
      pasoId: "sismico",
      tipo: "falta",
    });
  }
  if (entradaSismicaCompleta(estado) && !estado.calculado) {
    p.push({
      texto: "Calcula el análisis sísmico",
      pasoId: "sismico",
      tipo: "falta",
    });
  }

  if (estado.calculado && estado.advertencias > 0 && !estado.revisado) {
    p.push({
      texto: `Revisa las ${estado.advertencias} advertencia(s) del motor`,
      pasoId: "revision",
      tipo: "falta",
    });
  }
  return p;
}

/** Puntos que la revisión siempre deja a cargo del profesional (nunca «cumple»). */
export const VERIFICACIONES_ESTRUCTURAL: readonly string[] = [
  "El período fundamental T* es una estimación empírica, no un análisis modal (NCh 433 Art. 6.2.4).",
  "La zona sísmica la confirmó el profesional para el emplazamiento; el sistema no la asigna por comuna.",
  "La tensión admisible de las zapatas viene del informe geotécnico firmado, no de una correlación.",
  "Detalles de armado ACI 318 / NCh 430 no cubiertos por texto oficial en el repositorio: verificar.",
  "El proyecto ejecutivo lo calcula y lo firma un ingeniero civil estructural (DS N°10/2018, LGUC Art. 17).",
];

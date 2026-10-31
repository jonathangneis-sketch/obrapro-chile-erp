/**
 * Tipo de proyecto eléctrico: fuente única de la categoría del proyecto.
 *
 * El tipo que elige el proyectista en el paso «Tipo» gobierna, desde un solo
 * lugar:
 *  - la clase de instalación que ve el verificador de pliegos (`TipoInstalacion`),
 *    con lo que se activan —o no— RIC N°10 5.2 / 5.3, N°08, N°12, N°14 y la
 *    memoria explicativa (RIC N°18 6.2.1);
 *  - el tipo de edificio del alimentador (RIC N°03 Tabla 3.1), que antes se
 *    adivinaba con una expresión regular sobre el texto libre del destino;
 *  - los circuitos de partida (sin potencias ni largos) y la presentación
 *    del cortocircuito;
 *  - los documentos que el RIC N°18 exige para esa categoría.
 *
 * Los identificadores `vivienda-nueva`, `ampliacion-vivienda` y
 * `local-comercial` son los mismos de las plantillas anteriores: los estados
 * ya guardados siguen siendo válidos sin migración. Un id desconocido se lee
 * como «sin tipo elegido».
 *
 * Lógica pura. No contiene constantes numéricas de normativa: los umbrales
 * (10 kW, 20 kW, media tensión) viven en `pliegos/verificador.ts`
 * (`criteriosMemoriaExplicativa`) y aquí solo se delega.
 */

import type { TipoEdificio } from "@/lib/engines/electric";
import type { RiesgoDS92 } from "@/lib/electrico/licenciaInstalador";
import {
  criteriosMemoriaExplicativa,
  type TipoInstalacion,
} from "@/lib/electrico/pliegos/verificador";

export type TipoProyectoId =
  | "vivienda-nueva"
  | "ampliacion-vivienda"
  | "conjunto-habitacional"
  | "edificio-viviendas"
  | "oficina"
  | "local-comercial"
  | "local-reunion"
  | "industrial"
  | "ambiente-explosivo"
  | "otro";

export type GrupoTipoProyecto =
  | "Vivienda"
  | "Edificios y conjuntos"
  | "Comercio y servicios"
  | "Industria y recintos especiales";

export type TipoCircuitoPlantilla =
  "iluminacion" | "enchufes" | "especial" | "climatizacion";

/** Exigible, no exigible o dependiente de un dato que el flujo aún no tiene. */
export type EstadoExigencia = "exigible" | "no-exigible" | "condicional";

export interface DefinicionTipoProyecto {
  id: TipoProyectoId;
  grupo: GrupoTipoProyecto;
  nombre: string;
  descripcion: string;
  /** Clase que recibe el verificador de pliegos. */
  instalacion: TipoInstalacion;
  /** Conjunto habitacional (RIC N°18 6.2.1.2) aunque la clase sea vivienda. */
  conjuntoHabitacional: boolean;
  /** Categoría del alimentador para la demanda (RIC N°03 Tabla 3.1). */
  edificio: TipoEdificio;
  /** Aclaración cuando la categoría de demanda es una aproximación. */
  notaDemanda?: string;
  /** Circuitos de partida; vacíos de potencia y largo. */
  circuitos: { tipo: TipoCircuitoPlantilla; ubicacion: string }[];
  /** En vivienda el cortocircuito queda en «avanzado»; en el resto se muestra. */
  cortocircuitoVisible: boolean;
  /** Vivienda: el cuadro debe declarar el circuito de cocina. */
  exigeCocina: boolean;
  /** RIC N°18 5.5: detalle de montaje de empalmes si el proyecto es un edificio. */
  montajeEmpalme: EstadoExigencia;
  /** Pliegos que el verificador activa por este tipo (probado contra el verificador). */
  pliegosPropios: string[];
}

const ALUMBRADO_ENCHUFES: DefinicionTipoProyecto["circuitos"] = [
  { tipo: "iluminacion", ubicacion: "Alumbrado" },
  { tipo: "enchufes", ubicacion: "Enchufes" },
];

export const TIPOS_PROYECTO_ELECTRICO: readonly DefinicionTipoProyecto[] = [
  {
    id: "vivienda-nueva",
    grupo: "Vivienda",
    nombre: "Vivienda unifamiliar nueva",
    descripcion:
      "Tablero único con alumbrado, enchufes y un circuito especial.",
    instalacion: "VIVIENDA",
    conjuntoHabitacional: false,
    edificio: "VIVIENDA",
    circuitos: [
      ...ALUMBRADO_ENCHUFES,
      { tipo: "especial", ubicacion: "Cocina / calefón" },
    ],
    cortocircuitoVisible: false,
    exigeCocina: true,
    montajeEmpalme: "no-exigible",
    pliegosPropios: ["RIC N°10 5.2"],
  },
  {
    id: "ampliacion-vivienda",
    grupo: "Vivienda",
    nombre: "Ampliación de vivienda",
    descripcion: "Circuitos nuevos que se suman a un tablero existente.",
    instalacion: "VIVIENDA",
    conjuntoHabitacional: false,
    edificio: "VIVIENDA",
    circuitos: [
      { tipo: "iluminacion", ubicacion: "Alumbrado ampliación" },
      { tipo: "enchufes", ubicacion: "Enchufes ampliación" },
    ],
    cortocircuitoVisible: false,
    exigeCocina: true,
    montajeEmpalme: "no-exigible",
    pliegosPropios: ["RIC N°10 5.2"],
  },
  {
    id: "conjunto-habitacional",
    grupo: "Edificios y conjuntos",
    nombre: "Conjunto habitacional",
    descripcion:
      "Varias viviendas en un mismo proyecto; la memoria es obligatoria sin importar la potencia.",
    instalacion: "VIVIENDA",
    conjuntoHabitacional: true,
    edificio: "VIVIENDA",
    circuitos: ALUMBRADO_ENCHUFES,
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: ["RIC N°10 5.2"],
  },
  {
    id: "edificio-viviendas",
    grupo: "Edificios y conjuntos",
    nombre: "Edificio de viviendas",
    descripcion:
      "Departamentos con servicios comunes; exige memoria y detalle de montaje de empalmes.",
    instalacion: "EDIFICIO_VIVIENDAS",
    conjuntoHabitacional: false,
    edificio: "VIVIENDA",
    notaDemanda:
      "La Tabla 3.1 se aplica como «casa habitación»; verificar si corresponde otra fila para el edificio.",
    circuitos: [
      { tipo: "iluminacion", ubicacion: "Alumbrado áreas comunes" },
      { tipo: "enchufes", ubicacion: "Enchufes servicios comunes" },
      { tipo: "especial", ubicacion: "Ascensores y bombas" },
    ],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "exigible",
    pliegosPropios: [],
  },
  {
    id: "oficina",
    grupo: "Comercio y servicios",
    nombre: "Oficina",
    descripcion: "Alumbrado, enchufes y climatización.",
    instalacion: "OFICINA",
    conjuntoHabitacional: false,
    edificio: "COMERCIO",
    circuitos: [
      ...ALUMBRADO_ENCHUFES,
      { tipo: "climatizacion", ubicacion: "Climatización" },
    ],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: ["RIC N°10 5.3"],
  },
  {
    id: "local-comercial",
    grupo: "Comercio y servicios",
    nombre: "Local comercial pequeño",
    descripcion: "Alumbrado, enchufes y climatización.",
    instalacion: "LOCAL_COMERCIAL",
    conjuntoHabitacional: false,
    edificio: "COMERCIO",
    circuitos: [
      ...ALUMBRADO_ENCHUFES,
      { tipo: "climatizacion", ubicacion: "Climatización" },
    ],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: ["RIC N°10 5.3"],
  },
  {
    id: "local-reunion",
    grupo: "Comercio y servicios",
    nombre: "Local de reunión de personas",
    descripcion:
      "Salas de espectáculos, culto, educación u otros; memoria obligatoria y conductores libres de halógenos.",
    instalacion: "LOCAL_REUNION",
    conjuntoHabitacional: false,
    edificio: "LUGAR_REUNION",
    circuitos: [...ALUMBRADO_ENCHUFES, { tipo: "especial", ubicacion: "Especial" }],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: ["RIC N°08"],
  },
  {
    id: "industrial",
    grupo: "Industria y recintos especiales",
    nombre: "Industrial o bodega",
    descripcion: "Fuerza, alumbrado y enchufes; la demanda no se reduce.",
    instalacion: "INDUSTRIAL",
    conjuntoHabitacional: false,
    edificio: "INDUSTRIAL",
    circuitos: [...ALUMBRADO_ENCHUFES, { tipo: "especial", ubicacion: "Fuerza" }],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: [],
  },
  {
    id: "ambiente-explosivo",
    grupo: "Industria y recintos especiales",
    nombre: "Ambiente explosivo",
    descripcion:
      "Áreas clasificadas; la memoria es obligatoria y se verifica RIC N°12. Sin circuitos de partida.",
    instalacion: "AMBIENTE_EXPLOSIVO",
    conjuntoHabitacional: false,
    edificio: "INDUSTRIAL",
    notaDemanda:
      "Se usa la categoría «todo otro tipo» (100 % sin reducción) por no existir fila propia; verificar.",
    circuitos: [],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: ["RIC N°12"],
  },
  {
    id: "otro",
    grupo: "Industria y recintos especiales",
    nombre: "Otro (sin clasificar)",
    descripcion:
      "Instalación que no calza en las categorías anteriores; ningún pliego específico se activa por el tipo.",
    instalacion: "OTRO",
    conjuntoHabitacional: false,
    edificio: "INDUSTRIAL",
    notaDemanda:
      "Se usa la categoría «todo otro tipo» (100 % sin reducción) por no existir fila propia; verificar.",
    circuitos: [],
    cortocircuitoVisible: true,
    exigeCocina: false,
    montajeEmpalme: "condicional",
    pliegosPropios: [],
  },
];

/**
 * ¿Aplica el tipo C del DS 92 art. 6° (riesgo de explosión o incendio, o
 * espectáculos públicos o de diversión)? Determina desde qué clase de licencia
 * se puede firmar. «posible» = depende del recinto concreto, que la app no
 * conoce: el resultado queda por verificar, no se asume que no aplica.
 * Exhaustivo a propósito: un tipo nuevo sin clasificar no compila.
 */
export const RIESGO_DS92: Record<TipoProyectoId, RiesgoDS92> = {
  "vivienda-nueva": "no",
  "ampliacion-vivienda": "no",
  "conjunto-habitacional": "no",
  "edificio-viviendas": "no",
  oficina: "no",
  "local-comercial": "no",
  "local-reunion": "posible",
  industrial: "posible",
  "ambiente-explosivo": "si",
  otro: "posible",
};

export function riesgoDS92DeTipo(id: string | null | undefined): RiesgoDS92 {
  const tipo = tipoProyectoPorId(id);
  // Sin tipo elegido no se sabe: no se asume que no hay riesgo.
  return tipo ? RIESGO_DS92[tipo.id] : "posible";
}

export function tipoProyectoPorId(
  id: string | null | undefined,
): DefinicionTipoProyecto | null {
  return TIPOS_PROYECTO_ELECTRICO.find((t) => t.id === id) ?? null;
}

/** Clase de instalación para el verificador; null si no hay tipo elegido. */
export function tipoInstalacionDeTipo(
  id: string | null | undefined,
): TipoInstalacion | null {
  return tipoProyectoPorId(id)?.instalacion ?? null;
}

/** Tipo de edificio del alimentador; null si no hay tipo elegido. */
export function tipoEdificioDeTipo(
  id: string | null | undefined,
): TipoEdificio | null {
  return tipoProyectoPorId(id)?.edificio ?? null;
}

/** ¿El tipo es de un conjunto habitacional (RIC N°18 6.2.1.2)? */
export function esConjuntoHabitacional(id: string | null | undefined): boolean {
  return tipoProyectoPorId(id)?.conjuntoHabitacional ?? false;
}

// ── Documentos exigidos ──────────────────────────────────────────────────

export type CoberturaApp = "genera" | "parcial" | "no-genera";

export interface ExigenciaDocumental {
  id:
    | "planos"
    | "memoria"
    | "verificacion-inicial"
    | "informe-imagenes"
    | "anexos-memoria"
    | "montaje-empalme";
  nombre: string;
  numeral: string;
  estado: EstadoExigencia;
  motivo: string;
  /** Qué hace ObraPro con este documento; nunca se presenta como más de lo que es. */
  app: CoberturaApp;
  nota: string;
}

export interface EntradaExigencias {
  potenciaKw: number;
  /** true/false si se declaró el empalme; null = el flujo aún no lo recoge. */
  empalmeMT: boolean | null;
}

/**
 * Documentos que el RIC N°18 exige para el tipo elegido. Devuelve [] si no hay
 * tipo. Los umbrales se delegan en `criteriosMemoriaExplicativa`; el dato de
 * media tensión que no se declaró deja la exigencia «condicional», nunca
 * «no exigible».
 */
export function exigenciasDocumentales(
  id: string | null | undefined,
  entrada: EntradaExigencias,
): ExigenciaDocumental[] {
  const tipo = tipoProyectoPorId(id);
  if (!tipo) return [];
  const potenciaKw = Number.isFinite(entrada.potenciaKw)
    ? Math.max(entrada.potenciaKw, 0)
    : 0;

  const criterios = criteriosMemoriaExplicativa({
    tipo: tipo.instalacion,
    potenciaInstaladaKw: potenciaKw,
    empalmeMT: entrada.empalmeMT === true,
    conjuntoHabitacional: tipo.conjuntoHabitacional,
  }).filter((c) => c.aplica);

  const memoria: EstadoExigencia =
    criterios.length > 0
      ? "exigible"
      : entrada.empalmeMT === null
        ? "condicional"
        : "no-exigible";
  const motivoMemoria =
    criterios.length > 0
      ? criterios.map((c) => `${c.numeral}: ${c.criterio}`).join(" · ")
      : entrada.empalmeMT === null
        ? "No la activan el tipo ni la potencia declarada; sería exigible con empalme en media tensión (6.2.1.4)."
        : "No la activan el tipo, la potencia ni el empalme.";

  const anexos: EstadoExigencia =
    potenciaKw > 20 || entrada.empalmeMT === true
      ? "exigible"
      : entrada.empalmeMT === null
        ? "condicional"
        : "no-exigible";

  return [
    {
      id: "planos",
      nombre: "Planos del proyecto",
      numeral: "RIC N°18 6.1.1",
      estado: "exigible",
      motivo: "Parte de todo proyecto eléctrico.",
      app: "parcial",
      nota: "ObraPro entrega el unilineal (SVG/DXF) y los cuadros de carga; los planos de planta los aporta el proyectista.",
    },
    {
      id: "memoria",
      nombre: "Memoria explicativa",
      numeral: "RIC N°18 6.2.1",
      estado: memoria,
      motivo: motivoMemoria,
      app: "genera",
      nota: "Se genera en el paso «Documentos».",
    },
    {
      id: "verificacion-inicial",
      nombre: "Informe de verificación inicial",
      numeral: "RIC N°18 6.2.6",
      estado: "exigible",
      motivo:
        "Todo proyecto declarado ante la SEC; con certificados de calibración de los instrumentos (6.2.6.2).",
      app: "no-genera",
      nota: "Lo emite el instalador con los ensayos y mediciones hechos en la obra.",
    },
    {
      id: "informe-imagenes",
      nombre: "Informe de imágenes",
      numeral: "RIC N°18 6.4.1",
      estado: memoria,
      motivo:
        "Es obligatorio cada vez que el proyecto requiere memoria explicativa.",
      app: "no-genera",
      nota: "Se confecciona antes de comunicar la puesta en servicio, con la instalación ejecutada.",
    },
    {
      id: "anexos-memoria",
      nombre:
        "Anexos de la memoria: coordinación y selectividad, cálculo de iluminación y diseño de puesta a tierra con mediciones",
      numeral: "RIC N°18 6.2.3.2.8",
      estado: anexos,
      motivo:
        anexos === "exigible"
          ? "Potencia declarada sobre 20 kW o empalme en media tensión."
          : anexos === "condicional"
            ? "Se exigen con más de 20 kW o con empalme en media tensión."
            : "Ni la potencia ni el empalme lo activan.",
      app: "parcial",
      nota: "La memoria incluye los datos de puesta a tierra declarados; la coordinación y selectividad y el cálculo de iluminación no se generan.",
    },
    {
      id: "montaje-empalme",
      nombre: "Detalle de montaje de empalmes (vista de elevación)",
      numeral: "RIC N°18 5.5 · RIC N°01",
      estado: tipo.montajeEmpalme,
      motivo:
        tipo.montajeEmpalme === "exigible"
          ? "Proyecto de instalación de consumo de un edificio."
          : tipo.montajeEmpalme === "condicional"
            ? "Se exige si el proyecto es el de un edificio; confirmarlo según la obra."
            : "No es un edificio.",
      app: "no-genera",
      nota: "Plano a cargo del proyectista.",
    },
  ];
}

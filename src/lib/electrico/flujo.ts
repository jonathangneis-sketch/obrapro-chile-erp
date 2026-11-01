/**
 * Flujo guiado de Ingeniería Eléctrica: pasos, plantillas y pendientes.
 *
 * Lógica pura. No contiene constantes normativas: las reglas de cálculo viven
 * en `src/lib/engines/electric.ts` y los pliegos en `src/lib/electrico/pliegos/`.
 * Las plantillas solo proponen una lista de circuitos de partida vacía (sin
 * potencias ni largos inventados); el usuario los completa.
 */

import {
  estadoFlujoInicial,
  normalizarEstadoFlujo,
  type DefinicionPaso,
  type EstadoFlujo,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";
import {
  evaluarLicenciaElectrica,
  normalizarClaseInstalador,
  type ClaseInstalador,
  type EvaluacionLicenciaElectrica,
} from "@/lib/electrico/licenciaInstalador";
import { iccDeclaradaKA } from "@/lib/electrico/iccTablero";
import {
  TIPOS_PROYECTO_ELECTRICO,
  riesgoDS92DeTipo,
  tipoProyectoPorId,
  type DefinicionTipoProyecto,
} from "@/lib/electrico/tipoProyecto";
import {
  pendientesDatosProyecto,
  type CampoDato,
  type DatosProyectoIng,
} from "@/lib/ingenieria/datosProyecto";

export const PASOS_ELECTRICO: readonly DefinicionPaso[] = [
  {
    id: "tipo",
    titulo: "Tipo",
    descripcion: "Qué instalación es y con qué licencia se firma.",
  },
  {
    id: "datos",
    titulo: "Datos",
    descripcion: "Propietario, predio, profesional y empalme.",
  },
  {
    id: "circuitos",
    titulo: "Circuitos",
    descripcion: "Cuadro de cargas del tablero.",
  },
  {
    id: "calculo",
    titulo: "Cálculo",
    descripcion: "Alimentador, protecciones y puesta a tierra.",
  },
  {
    id: "revision",
    titulo: "Revisión",
    descripcion: "Verificación contra los pliegos RIC.",
  },
  {
    id: "documentos",
    titulo: "Documentos",
    descripcion: "Memoria, cuadro de cargas y expediente.",
  },
];

export const TEXTO_FALTA_ICC_EMPALME =
  "Falta la Icc del empalme (la informa la distribuidora; sin ella no se contrasta el poder de corte)";

export const TEXTO_FALTA_TENSION_EMPALME =
  "Falta la tensión del empalme (baja o media): de ella depende si la memoria explicativa es obligatoria por RIC N°18 6.2.1.4 y si se exigen los anexos de 6.2.3.2.8";

export const TEXTO_FALTA_LARGO_ALIMENTADOR =
  "Falta el largo del alimentador (sin él no se verifica su caída de tensión)";

/** Datos comunes que debe tener la memoria eléctrica antes de generarse. */
export const DATOS_REQUERIDOS_ELECTRICO: readonly CampoDato[] = [
  "propietario",
  "direccion",
  "comuna",
  "superficieM2",
  "profesional",
];

export type { TipoCircuitoPlantilla } from "@/lib/electrico/tipoProyecto";

/**
 * Las «plantillas» del flujo son los tipos de proyecto: una sola lista
 * (`tipoProyecto.ts`) gobierna circuitos de partida, verificador y documentos.
 */
export type PlantillaElectrica = DefinicionTipoProyecto;
export const PLANTILLAS_ELECTRICAS: readonly PlantillaElectrica[] =
  TIPOS_PROYECTO_ELECTRICO;

export function plantillaPorId(
  id: string | null | undefined,
): PlantillaElectrica | null {
  return tipoProyectoPorId(id);
}

export interface EstadoFlujoElectrico {
  flujo: EstadoFlujo;
  licencia: ClaseInstalador | "";
  /**
   * ¿La instalación tiene alimentadores o subalimentadores (tableros
   * secundarios)? Decide si es tipo F/G (sin alimentadores) o D/E del DS 92
   * art. 6°. Vacío = sin declarar: la licencia queda «por verificar».
   */
  alimentadores: "" | "no" | "si";
  distribuidora: string;
  tipoEmpalme: "" | "monofasico" | "trifasico";
  /**
   * Tensión del empalme. Vacío = sin declarar: no se supone baja tensión, los
   * documentos que dependen de ella quedan «por confirmar» (RIC N°18 6.2.1.4).
   */
  tensionEmpalme: "" | "baja" | "media";
  /**
   * Largo del alimentador (m), del empalme al tablero. Texto para poder
   * escribirlo; vacío = sin declarar. Sin él no hay caída de tensión del
   * alimentador y no se exportan memoria, DXF ni SVG.
   */
  alimentadorLargoM: string;
  /**
   * Icc trifásica (o fase-neutro en monofásico) en el empalme, en kA, que
   * informa la distribuidora. Vacío = sin declarar: no se estima nada.
   */
  iccEmpalmeKA: string;
  /** Temperatura ambiente del alimentador (°C). Vacío = valor de partida (25 °C). */
  alimentadorTempC: string;
  /** Conductores con carga en el ducto del alimentador. Vacío = valor de partida. */
  alimentadorCondDucto: string;
  /**
   * Designación de los tableros para los cuadros del Anexo 18.4 (columnas
   * TDA, TDF y T.D.C.). Vacías = «Sin registro»: no se inventa un nombre.
   */
  tableroTDA: string;
  tableroTDF: string;
  tableroTDC: string;
}

/** Condiciones del alimentador (RIC N°04): lo declarado o el valor de partida. */
export function condicionesAlimentador(
  estado: Pick<EstadoFlujoElectrico, "alimentadorTempC" | "alimentadorCondDucto">,
  fases: 1 | 3,
): { temperaturaAmbC: number; numCondDucto: number; declaradas: boolean } {
  const t = parseFloat(String(estado.alimentadorTempC ?? "").replace(",", "."));
  const n = Math.floor(parseFloat(String(estado.alimentadorCondDucto ?? "")));
  const tOk = Number.isFinite(t);
  const nOk = Number.isFinite(n) && n >= 1;
  return {
    temperaturaAmbC: tOk ? t : 25,
    numCondDucto: nOk ? n : fases === 3 ? 3 : 2,
    declaradas: tOk && nOk,
  };
}

/**
 * ¿El empalme es en media tensión? `null` mientras no se declare: quien lo
 * reciba debe tratarlo como «por confirmar», nunca como baja tensión.
 */
export function empalmeEnMediaTension(
  estado: Pick<EstadoFlujoElectrico, "tensionEmpalme">,
): boolean | null {
  return estado.tensionEmpalme === ""
    ? null
    : estado.tensionEmpalme === "media";
}

/** Largo del alimentador como número > 0, o null si falta o es inválido. */
export function largoAlimentadorM(
  estado: Pick<EstadoFlujoElectrico, "alimentadorLargoM">,
): number | null {
  const n = parseFloat(
    String(estado.alimentadorLargoM ?? "").replace(",", "."),
  );
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function estadoElectricoInicial(): EstadoFlujoElectrico {
  return {
    flujo: estadoFlujoInicial(PASOS_ELECTRICO),
    licencia: "",
    alimentadores: "",
    distribuidora: "",
    tipoEmpalme: "",
    tensionEmpalme: "",
    alimentadorLargoM: "",
    iccEmpalmeKA: "",
    alimentadorTempC: "",
    alimentadorCondDucto: "",
    tableroTDA: "",
    tableroTDF: "",
    tableroTDC: "",
  };
}

/** Lee un estado guardado (de cualquier versión) sin confiar en su forma. */
export function normalizarEstadoElectrico(raw: unknown): EstadoFlujoElectrico {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const empalme = r.tipoEmpalme;
  const tension = r.tensionEmpalme;
  return {
    flujo: normalizarEstadoFlujo(r.flujo, PASOS_ELECTRICO),
    licencia: normalizarClaseInstalador(r.licencia),
    alimentadores:
      r.alimentadores === "no" || r.alimentadores === "si"
        ? r.alimentadores
        : "",
    distribuidora: typeof r.distribuidora === "string" ? r.distribuidora : "",
    tipoEmpalme:
      empalme === "monofasico" || empalme === "trifasico" ? empalme : "",
    tensionEmpalme: tension === "baja" || tension === "media" ? tension : "",
    alimentadorLargoM:
      typeof r.alimentadorLargoM === "string"
        ? r.alimentadorLargoM
        : typeof r.alimentadorLargoM === "number"
          ? String(r.alimentadorLargoM)
          : "",
    iccEmpalmeKA: textoNumerico(r.iccEmpalmeKA),
    alimentadorTempC: textoNumerico(r.alimentadorTempC),
    alimentadorCondDucto: textoNumerico(r.alimentadorCondDucto),
    tableroTDA: typeof r.tableroTDA === "string" ? r.tableroTDA : "",
    tableroTDF: typeof r.tableroTDF === "string" ? r.tableroTDF : "",
    tableroTDC: typeof r.tableroTDC === "string" ? r.tableroTDC : "",
  };
}

/** Acepta texto o número guardado y lo devuelve como texto editable. */
function textoNumerico(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

export type EstadoGlobalCircuitos =
  "ok" | "revisar" | "no-cumple" | "incompleto";

export interface ResumenElectrico {
  circuitos: number;
  potenciaInstaladaKw: number;
  demandaMaximaKw: number;
  estadoGlobal: EstadoGlobalCircuitos;
  alertasActivas: number;
  /** Alumbrado + enchufes (kW), para la clase de licencia (DS 92 art. 6°). */
  potenciaAlumbradoKw?: number;
  /** Climatización + fuerza (kW), para la clase de licencia. */
  potenciaFuerzaKw?: number;
  /** Circuitos con cantidad, potencia o largo sin declarar. */
  incompletos: number;
  /** Circuitos que incumplen (regla de oro, caída de tensión). */
  criticos: number;
  /** Circuitos con valores propuestos (estimativos) que aún no se confirman. */
  propuestos?: number;
  /** Protecciones (circuitos + general) sin marca, modelo o Icu declarados. */
  proteccionesPorDeclarar?: number;
}

export interface HallazgosResumen {
  incumplen: number;
  verificar: number;
  /** RIC N°18 6.2.1: si la memoria es obligatoria y por qué criterio(s). */
  memoria?: { exige: boolean; motivos: string[] };
}

/**
 * Evaluación única de la licencia del instalador para este proyecto
 * (DS 92 arts. 6° y 7°): la usan el paso «Tipo», los pendientes y las memorias.
 */
export function evaluarLicenciaDelProyecto(
  estado: Pick<
    EstadoFlujoElectrico,
    "licencia" | "alimentadores" | "tensionEmpalme" | "flujo"
  >,
  resumen: Pick<
    ResumenElectrico,
    "potenciaInstaladaKw" | "potenciaAlumbradoKw" | "potenciaFuerzaKw"
  >,
): EvaluacionLicenciaElectrica {
  return evaluarLicenciaElectrica({
    clase: estado.licencia,
    potenciaKw: resumen.potenciaInstaladaKw,
    alumbradoKw: resumen.potenciaAlumbradoKw,
    fuerzaKw: resumen.potenciaFuerzaKw,
    mediaTension: empalmeEnMediaTension(estado),
    riesgo: riesgoDS92DeTipo(estado.flujo.plantilla),
    alimentadores:
      estado.alimentadores === "" ? null : estado.alimentadores === "si",
  });
}

function textoIncertidumbre(e: EvaluacionLicenciaElectrica): string {
  if (e.incertidumbres.includes("alimentadores"))
    return "si la instalación tiene alimentadores";
  if (e.incertidumbres.includes("riesgo"))
    return "si el recinto es de riesgo de explosión/incendio o de espectáculos";
  return "la clasificación de los circuitos";
}

/** Todos los pendientes de la especialidad, cada uno con el paso que lo resuelve. */
export function pendientesElectrico(entrada: {
  estado: EstadoFlujoElectrico;
  datos: DatosProyectoIng;
  resumen: ResumenElectrico;
  hallazgos: HallazgosResumen | null;
}): Pendiente[] {
  const { estado, datos, resumen, hallazgos } = entrada;
  const pendientes: Pendiente[] = [];

  const tipoProyecto = tipoProyectoPorId(estado.flujo.plantilla);
  if (!tipoProyecto) {
    pendientes.push({
      texto: "Elige el tipo de proyecto",
      pasoId: "tipo",
      tipo: "falta",
    });
  } else if (tipoProyecto.instalacion === "OTRO") {
    pendientes.push({
      texto:
        "Clasifica el proyecto: «Otro» no activa ningún pliego específico ni su memoria por tipo",
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  pendientes.push(
    ...pendientesDatosProyecto(datos, DATOS_REQUERIDOS_ELECTRICO, "datos"),
  );
  if (!estado.tipoEmpalme) {
    pendientes.push({
      texto: "Falta el tipo de empalme",
      pasoId: "datos",
      tipo: "falta",
    });
  }
  if (!estado.distribuidora.trim()) {
    pendientes.push({
      texto: "Falta la distribuidora",
      pasoId: "datos",
      tipo: "falta",
    });
  }
  if (empalmeEnMediaTension(estado) === null) {
    pendientes.push({
      texto: TEXTO_FALTA_TENSION_EMPALME,
      pasoId: "datos",
      tipo: "falta",
    });
  }
  if (largoAlimentadorM(estado) === null) {
    pendientes.push({
      texto: TEXTO_FALTA_LARGO_ALIMENTADOR,
      pasoId: "datos",
      tipo: "falta",
    });
  }

  if (resumen.circuitos === 0) {
    pendientes.push({
      texto: "Agrega al menos un circuito",
      pasoId: "circuitos",
      tipo: "falta",
    });
  } else {
    if (resumen.incompletos > 0) {
      pendientes.push({
        texto: `${resumen.incompletos} circuito(s) con datos incompletos`,
        pasoId: "circuitos",
        tipo: "falta",
      });
    }
    if ((resumen.propuestos ?? 0) > 0) {
      pendientes.push({
        texto: `${resumen.propuestos} circuito(s) con valores propuestos (estimativos): confirma o corrige potencia y largo`,
        pasoId: "circuitos",
        tipo: "falta",
      });
    }
    if (resumen.criticos > 0) {
      pendientes.push({
        texto: `${resumen.criticos} circuito(s) no cumplen`,
        pasoId: "circuitos",
        tipo: "problema",
      });
    }
  }

  if (resumen.circuitos > 0 && iccDeclaradaKA(estado.iccEmpalmeKA) === null) {
    pendientes.push({
      texto: TEXTO_FALTA_ICC_EMPALME,
      pasoId: "calculo",
      tipo: "falta",
    });
  }

  if ((resumen.proteccionesPorDeclarar ?? 0) > 0) {
    pendientes.push({
      texto: `${resumen.proteccionesPorDeclarar} protección(es) sin marca, modelo o Icu declarados (RIC N°18 6.3.15.3)`,
      pasoId: "calculo",
      tipo: "falta",
    });
  }

  const licencia = evaluarLicenciaDelProyecto(estado, resumen);
  if (licencia.estado === "excede") {
    pendientes.push({
      texto: `La licencia clase ${estado.licencia} no alcanza para este proyecto: requiere clase ${licencia.claseMinima} o superior (DS 92 arts. 6° y 7°)`,
      pasoId: "tipo",
      tipo: "problema",
    });
  } else if (
    licencia.estado === "verificar" &&
    licencia.incertidumbres.some((i) => i !== "tension")
  ) {
    // Si solo falta la tensión del empalme, ya hay un pendiente propio en «Datos».
    pendientes.push({
      texto: `Licencia clase ${estado.licencia}: confirma ${textoIncertidumbre(licencia)} para saber si alcanza (DS 92 art. 6°)`,
      pasoId: "tipo",
      tipo: "falta",
    });
  }

  if (hallazgos) {
    if (hallazgos.incumplen > 0) {
      pendientes.push({
        texto: `${hallazgos.incumplen} exigencia(s) de los pliegos no se cumplen`,
        pasoId: "revision",
        tipo: "problema",
      });
    }
    if (hallazgos.verificar > 0) {
      pendientes.push({
        texto: `${hallazgos.verificar} exigencia(s) quedan por verificar`,
        pasoId: "revision",
        tipo: "falta",
      });
    }
  }
  return pendientes;
}

/**
 * DS 66 Arts. 62-66 — dimensionamiento y ubicación de equipos de cilindros de GLP.
 *
 * Reglas con texto oficial a la vista (BCN, DS 66/2007): 62.2, 62.5, 63.3.3-63.3.5,
 * 64.1-64.4, 65.1-65.5 (notas), 66.1-66.3.
 * Reglas que dependen de tablas del Diario Oficial (XVI, XVII, XVIII, XIX, temperaturas
 * y fórmula f.7): vienen de `glpTablasTranscritas.ts`, que NO está contrastada. Todo
 * resultado que las use lo declara (`contrastado: false`) y se presenta como estimación
 * de referencia, nunca como cumplimiento.
 *
 * Funciones puras y deterministas. Un dato no declarado es «verificar», no «cumple».
 */

import {
  cantidadCilindrosGLP,
  superficiePatioGLPMinM2,
  verificarRecintoInteriorGLP,
  CILINDROS_MAX_EQUIPO,
  type EquipoGLP,
} from "./glp";
import {
  ARTEFACTOS_GLP_REFERENCIA,
  CONSUMO_DIARIO_KW_DIA,
  DISTANCIAS_SEGURIDAD_GLP,
  ESTADO_TABLAS_GLP,
  FACTOR_F7_CONSUMO_DIARIO,
  RAZON_VAPORIZACION_KWH,
  TABLAS_GLP_CONTRASTADAS,
  TEMPERATURA_CALCULO_COMUNA,
  UMBRAL_NIVEL_BAJO_M2,
  UMBRAL_NIVEL_MEDIO_M2,
  type BandaDistanciasGLP,
  type CapacidadCilindroKg,
  type EstadoTablaGLP,
  type FrecuenciaConsumo,
  type NivelConsumo,
} from "./glpTablasTranscritas";

/** 1 kcal/h = 1,163 W. Las potencias se manejan en kW; los Mcal/h son sólo de presentación. */
export const KW_POR_MCAL_H = 1.163;
export const mcalHDesdeKw = (kw: number) => kw / KW_POR_MCAL_H;

// ── Temperatura, nivel y tablas ──────────────────────────────────────────────

export const comunasConTemperatura = (): string[] =>
  Object.keys(TEMPERATURA_CALCULO_COMUNA).sort((a, b) =>
    a.localeCompare(b, "es"),
  );

/** 63.3.3 — temperatura de cálculo de la comuna, o `null` si no está en la tabla (no se inventa una). */
export function temperaturaCalculoComuna(
  comuna: string | undefined,
): number | null {
  if (!comuna) return null;
  return Object.prototype.hasOwnProperty.call(
    TEMPERATURA_CALCULO_COMUNA,
    comuna,
  )
    ? TEMPERATURA_CALCULO_COMUNA[comuna]
    : null;
}

/** 63.1 / Tabla XVI (no contrastada) — nivel de consumo según superficie construida de la vivienda. */
export function nivelConsumoPorSuperficie(superficieM2: number): NivelConsumo {
  if (superficieM2 < UMBRAL_NIVEL_BAJO_M2) return "Bajo";
  return superficieM2 <= UMBRAL_NIVEL_MEDIO_M2 ? "Medio" : "Alto";
}

/** Tabla XVIII (no contrastada): razón de vaporización en kW/h, sólo para temperaturas que la tabla trae. */
export function razonVaporizacionKwH(
  frecuencia: FrecuenciaConsumo,
  temperaturaC: number,
  capacidadKg: CapacidadCilindroKg,
): number | null {
  const fila = RAZON_VAPORIZACION_KWH[frecuencia]?.[String(temperaturaC)];
  return fila ? (fila[capacidadKg] ?? null) : null;
}

export interface CombinacionArtefactos {
  estufas: number;
  calefones: number;
  cocinas: number;
}

/** Tabla XVII (no contrastada): consumo diario en kW/día para la combinación exacta, o `null` si la tabla no la trae. */
export function consumoDiarioKwDia(
  nivel: NivelConsumo,
  temperaturaC: number,
  c: CombinacionArtefactos,
): number | null {
  const filas = CONSUMO_DIARIO_KW_DIA[nivel]?.[String(temperaturaC)];
  const f = filas?.find(
    (x) =>
      x.estufas === c.estufas &&
      x.calefones === c.calefones &&
      x.cocinas === c.cocinas,
  );
  return f ? f.kwDia : null;
}

// ── Dimensionamiento ─────────────────────────────────────────────────────────

export interface ArtefactoGLPEntrada {
  /** Clave de `ARTEFACTOS_GLP_REFERENCIA` o nombre libre si se informa `kwUnitario`. */
  nombre: string;
  cantidad: number;
  /** Potencia nominal real (placa del artefacto certificado). Tiene prioridad sobre la tabla de referencia. */
  kwUnitario?: number;
}

export interface EntradaDimensionamientoGLP {
  comuna?: string;
  /** Si se informa, se usa en vez de la de la comuna (63.3.3). Debe ser una temperatura que traiga la Tabla XVIII. */
  temperaturaC?: number;
  superficieM2: number;
  frecuencia: FrecuenciaConsumo;
  capacidadKg: CapacidadCilindroKg;
  artefactos: ArtefactoGLPEntrada[];
  /** Combinación para la Tabla XVII; si no se informa se deduce de los artefactos. */
  combinacionManual?: CombinacionArtefactos;
}

export interface ResultadoDimensionamientoGLP {
  pitKw: number;
  temperaturaC: number | null;
  nivel: NivelConsumo;
  combinacion: CombinacionArtefactos;
  /** Artefactos que la Tabla XVII no clasifica (no entran al método de consumo diario). */
  artefactosSinClase: string[];
  vaporizacion: {
    rvKwH: number;
    nCalculado: number;
    nEnServicio: number;
  } | null;
  consumo: { kwDia: number; nCalculado: number; nEnServicio: number } | null;
  equipo: EquipoGLP | null;
  gobernadoPor: "vaporizacion" | "consumo" | null;
  /** `false` mientras alguna tabla usada no esté contrastada con el Diario Oficial. */
  contrastado: boolean;
  tablasUsadas: EstadoTablaGLP[];
  errores: string[];
  avisos: string[];
}

function kwDe(a: ArtefactoGLPEntrada): number {
  const kw = a.kwUnitario ?? ARTEFACTOS_GLP_REFERENCIA[a.nombre]?.kw ?? 0;
  return kw * a.cantidad;
}

/** Deduce la combinación de la Tabla XVII (estufas / calefones / cocinas) desde la lista de artefactos. */
export function combinacionDesdeArtefactos(arts: ArtefactoGLPEntrada[]): {
  combinacion: CombinacionArtefactos;
  sinClase: string[];
} {
  const c: CombinacionArtefactos = { estufas: 0, calefones: 0, cocinas: 0 };
  const sinClase: string[] = [];
  for (const a of arts) {
    if (!(a.cantidad > 0)) continue;
    const clase = ARTEFACTOS_GLP_REFERENCIA[a.nombre]?.clase ?? null;
    if (clase === "estufa") c.estufas += a.cantidad;
    else if (clase === "calefon") c.calefones += a.cantidad;
    else if (clase === "cocina") c.cocinas += a.cantidad;
    else sinClase.push(a.nombre);
  }
  return { combinacion: c, sinClase };
}

/**
 * 63.3 — cantidad de cilindros: se calculan los dos métodos (vaporización f.6 y consumo f.7),
 * se adopta el que da más cilindros (63.3.4) y se duplica por la reposición (63.3.5).
 * A diferencia de la aplicación de origen, NO se recorta el resultado a 12: si el cálculo pide
 * más, es un error (62.2) y el proyectista decide dividir el equipo o usar tanque.
 */
export function dimensionarEquipoGLP(
  e: EntradaDimensionamientoGLP,
): ResultadoDimensionamientoGLP {
  const errores: string[] = [];
  const avisos: string[] = [];
  const pitKw = e.artefactos.reduce((s, a) => s + kwDe(a), 0);
  const nivel = nivelConsumoPorSuperficie(e.superficieM2);
  const deducida = combinacionDesdeArtefactos(e.artefactos);
  const combinacion = e.combinacionManual ?? deducida.combinacion;

  if (!(e.superficieM2 > 0))
    errores.push(
      "Superficie construida inválida: se necesita para el nivel de consumo (Tabla XVI).",
    );
  if (!(pitKw > 0))
    errores.push(
      "La potencia instalada total (suma de las potencias nominales, 63.3.1) debe ser mayor que 0.",
    );
  for (const a of e.artefactos) {
    if (
      a.cantidad > 0 &&
      a.kwUnitario === undefined &&
      !ARTEFACTOS_GLP_REFERENCIA[a.nombre]
    ) {
      errores.push(
        `Artefacto «${a.nombre}» sin potencia nominal: ingrésela desde la placa del artefacto.`,
      );
    }
  }

  const temperaturaC = e.temperaturaC ?? temperaturaCalculoComuna(e.comuna);
  if (temperaturaC === null) {
    errores.push(
      "Temperatura de cálculo no determinada (63.3.3): la comuna no está en la tabla; ingrese la temperatura (mínima del mes más frío + 5 °C).",
    );
  }

  const tablasUsadas: EstadoTablaGLP[] = [
    ESTADO_TABLAS_GLP.XVIII,
    ESTADO_TABLAS_GLP.temperaturas,
  ];
  let vaporizacion: ResultadoDimensionamientoGLP["vaporizacion"] = null;
  let consumo: ResultadoDimensionamientoGLP["consumo"] = null;

  if (temperaturaC !== null && pitKw > 0) {
    const rv = razonVaporizacionKwH(e.frecuencia, temperaturaC, e.capacidadKg);
    if (rv === null) {
      errores.push(
        `La Tabla XVIII no trae ${temperaturaC} °C: no se interpola. Ingrese la razón de vaporización del Diario Oficial en la verificación DS 66.`,
      );
    } else {
      const n = pitKw / rv;
      vaporizacion = {
        rvKwH: rv,
        nCalculado: n,
        nEnServicio: Math.max(1, Math.ceil(n - 1e-9)),
      };
    }

    tablasUsadas.push(ESTADO_TABLAS_GLP.XVI);
    const cd = consumoDiarioKwDia(nivel, temperaturaC, combinacion);
    if (cd !== null) {
      tablasUsadas.push(ESTADO_TABLAS_GLP.XVII, ESTADO_TABLAS_GLP.f7);
      const n = cd * FACTOR_F7_CONSUMO_DIARIO;
      consumo = {
        kwDia: cd,
        nCalculado: n,
        nEnServicio: Math.max(1, Math.ceil(n - 1e-9)),
      };
    } else {
      avisos.push(
        `La Tabla XVII no trae la combinación ${combinacion.estufas} estufa(s) + ${combinacion.calefones} calefón(es) + ${combinacion.cocinas} cocina(s) para nivel ${nivel} a ${temperaturaC} °C: sólo se calculó por vaporización. Revise el método de consumo diario con el Diario Oficial.`,
      );
    }
  }
  if (deducida.sinClase.length && !e.combinacionManual) {
    avisos.push(
      `La Tabla XVII sólo clasifica estufas, calefones y cocinas: ${deducida.sinClase.join(", ")} no entra(n) al método de consumo diario y su consumo no está considerado en él (sí en la potencia instalada).`,
    );
  }
  if (
    e.artefactos.some((a) => a.cantidad > 0 && a.nombre.startsWith("Termo"))
  ) {
    avisos.push(
      "Los termos se clasificaron como calefón para la Tabla XVII (supuesto: la tabla no los nombra). Confírmelo con el Diario Oficial.",
    );
  }

  let equipo: EquipoGLP | null = null;
  let gobernadoPor: ResultadoDimensionamientoGLP["gobernadoPor"] = null;
  if (vaporizacion) {
    equipo = cantidadCilindrosGLP({
      potenciaTotalKw: pitKw,
      razonVaporizacionKwH: vaporizacion.rvKwH,
      cilindrosPorConsumo: consumo?.nEnServicio,
      tipo: e.capacidadKg === 15 ? "15" : "33_45",
    });
    errores.push(...equipo.errores);
    avisos.push(
      ...equipo.avisos.filter((a) => !a.startsWith("Consumo diario")),
    );
    gobernadoPor =
      consumo && consumo.nEnServicio > vaporizacion.nEnServicio
        ? "consumo"
        : "vaporizacion";
  }

  const contrastado =
    TABLAS_GLP_CONTRASTADAS || tablasUsadas.every((t) => t.contrastada);
  if (!contrastado) {
    avisos.push(
      "Resultado ESTIMATIVO: las tablas usadas (" +
        tablasUsadas
          .filter((t) => !t.contrastada)
          .map((t) => t.tabla.split(" — ")[0])
          .join(", ") +
        ") vienen de una transcripción no contrastada con el Diario Oficial del 19-07-2007. Verifíquelas antes de firmar.",
    );
  }

  return {
    pitKw,
    temperaturaC,
    nivel,
    combinacion,
    artefactosSinClase: deducida.sinClase,
    vaporizacion,
    consumo,
    equipo,
    gobernadoPor,
    contrastado,
    tablasUsadas,
    errores,
    avisos,
  };
}

// ── Distancias (Art. 65) ─────────────────────────────────────────────────────

export interface DistanciasEquipoGLP {
  banda: BandaDistanciasGLP | null;
  contrastada: boolean;
  /** Notas del Art. 65 que sí figuran en el texto oficial, ya cuantificadas para este equipo. */
  notas: { ref: string; texto: string }[];
}

/** 65 / Tabla XIX (no contrastada) + notas del texto: interiores 3 m, piletas sin sifón, subdivisión, vapor, muro combustible. */
export function distanciasSeguridadGLP(cilindros: number): DistanciasEquipoGLP {
  const banda =
    cilindros >= 1
      ? (DISTANCIAS_SEGURIDAD_GLP.find(
          (b) => cilindros > b.cilindrosDesde && cilindros <= b.cilindrosHasta,
        ) ?? null)
      : null;
  const paresExtra = Math.max(0, Math.ceil((cilindros - 4) / 2));
  const notas = [
    {
      ref: "65 (c)",
      texto:
        "Equipo dentro de un edificio: sólo se considera la distancia a fuegos abiertos u otras fuentes de ignición (quemadores, hogares, motores, aberturas a sótanos): al menos 3 m.",
    },
    {
      ref: "65 (e)",
      texto: `Piletas con sifón: sin distancia mínima. Piletas sin sifón: al menos ${(1.5 + 0.5 * paresExtra).toFixed(1)} m para ${cilindros} cilindros (1,5 m hasta 4 cilindros, +0,5 m por cada par adicional). Cámaras de alcantarilla dentro de locales: al menos 3 m.`,
    },
    {
      ref: "65 (d)",
      texto:
        "Material eléctrico antideflagrante y conductores en canalizaciones embutidas no requieren distancia mínima.",
    },
    {
      ref: "65.1",
      texto:
        "Gabinete bajo aberturas: el borde inferior de la abertura debe quedar al menos 0,60 m sobre la parte superior del gabinete.",
    },
    {
      ref: "65.2",
      texto:
        "Equipo subdividido en grupos de cilindros aproximadamente iguales: las distancias a aberturas se consideran por grupo si entre los grupos hay al menos el 50 % de la distancia de «Aberturas de edificios» del total.",
    },
    {
      ref: "65.3",
      texto:
        "Tuberías de vapor: 1 m (0,5 m si el aislante limita el aumento de temperatura exterior a 30 °C sobre el ambiente).",
    },
    {
      ref: "65.4",
      texto:
        "Sin muro medianero: pared de concreto vibrado, pandereta u otra resistente al golpeteo, de al menos 1,5 m de alto y de largo igual al equipo (o caseta metálica).",
    },
    {
      ref: "65.5",
      texto:
        "Pared adyacente combustible: plancha no combustible y no quebradiza que deje al menos 2 cm entre la pared y el equipo.",
    },
  ];
  return { banda, contrastada: ESTADO_TABLAS_GLP.XIX.contrastada, notas };
}

// ── Gabinete (Art. 66) ───────────────────────────────────────────────────────

export interface GabineteGLP {
  obligatorio: boolean;
  motivo: string;
  /** Mínimas para 2 cilindros más el incremento por pares adicionales. */
  dimensionesMinimasM: { alto: number; fondo: number; ancho: number };
  aberturasVentilacion: {
    total: number;
    porCilindro: number;
    areaMinimaCm2Cada: number;
    rejillaTramaMinMm: number | null;
  };
  /** El texto dice «incrementarse en 0,90 m por cada par»; se aplica al ancho (disposición lineal). Confirmar si el equipo se dispone en más de una fila. */
  supuestoIncrementoEnAncho: true;
}

/** 66.1 — gabinete obligatorio con más de 2 cilindros o con tránsito de público; dimensiones y aberturas por cilindro. */
export function gabineteGLP(
  cilindros: number,
  transitoPublico: boolean,
): GabineteGLP {
  const pares = Math.max(1, Math.ceil(cilindros / 2));
  const obligatorio = cilindros > 2 || transitoPublico;
  return {
    obligatorio,
    motivo:
      cilindros > 2
        ? "Más de dos cilindros (66.1)."
        : transitoPublico
          ? "Lugar con tránsito de público (66.1)."
          : "Equipo de hasta dos cilindros sin tránsito de público: gabinete no exigido por 66.1 (sí protección contra la intemperie, 66).",
    dimensionesMinimasM: {
      alto: 1.5,
      fondo: 0.5,
      ancho: Number((0.9 + 0.9 * (pares - 1)).toFixed(2)),
    },
    aberturasVentilacion: {
      total: 2 * cilindros,
      porCilindro: 2,
      areaMinimaCm2Cada: 150,
      rejillaTramaMinMm: transitoPublico ? 6 : null,
    },
    supuestoIncrementoEnAncho: true,
  };
}

// ── Ubicación (Art. 64) ──────────────────────────────────────────────────────

export type TipoUbicacionGLP = "patio" | "recinto" | "techo" | "prohibida";
export type EstadoHallazgoGLP = "cumple" | "incumple" | "verificar";

export interface HallazgoUbicacionGLP {
  id: string;
  norma: string;
  estado: EstadoHallazgoGLP;
  detalle: string;
}

export interface DatosUbicacionGLP {
  tipo: TipoUbicacionGLP;
  cilindros: number;
  // patio (64.1)
  patioSuperficieM2?: number;
  patioCieloAbierto?: boolean;
  patioNivelNoInferior?: boolean;
  // recinto (64.2)
  recintoVolumenM3?: number;
  recintoSuperficieM2?: number;
  recintoVentilacionM2?: number;
  recintoPisoNivelCalle?: boolean;
  // techo (64.3)
  techoJustificadoSEC?: boolean;
  techoSinDanoEstructural?: boolean;
  techoAireLibreDistancias?: boolean;
  techoSinMurosEncerrados?: boolean;
}

const declarado = (
  v: boolean | undefined,
  ok: string,
  mal: string,
  norma: string,
  id: string,
): HallazgoUbicacionGLP =>
  v === undefined
    ? { id, norma, estado: "verificar", detalle: "Sin declarar." }
    : v
      ? { id, norma, estado: "cumple", detalle: ok }
      : { id, norma, estado: "incumple", detalle: mal };

/** 64 — evalúa la ubicación del equipo con datos numéricos cuando los hay y declaraciones del proyectista cuando no. */
export function evaluarUbicacionGLP(
  d: DatosUbicacionGLP,
): HallazgoUbicacionGLP[] {
  const h: HallazgoUbicacionGLP[] = [];
  if (d.tipo === "prohibida") {
    h.push({
      id: "64.4",
      norma: "64.4",
      estado: "incumple",
      detalle:
        "Ubicación prohibida: locales bajo el nivel de la calle o sótanos, patios bajo nivel, cajas de escala, pasillos, recintos interiores de departamentos en edificios en altura, terrazas o balcones.",
    });
    return h;
  }
  if (d.tipo === "patio") {
    const req = superficiePatioGLPMinM2(d.cilindros);
    h.push(
      d.patioSuperficieM2 === undefined
        ? {
            id: "64.1.1",
            norma: "64.1.1",
            estado: "verificar",
            detalle: `Superficie requerida ≥ ${req} m² para ${d.cilindros} cilindros (6 m² + 4 m² por par adicional). Ingrese la superficie del patio.`,
          }
        : d.patioSuperficieM2 >= req
          ? {
              id: "64.1.1",
              norma: "64.1.1",
              estado: "cumple",
              detalle: `${d.patioSuperficieM2} m² ≥ ${req} m² requeridos.`,
            }
          : {
              id: "64.1.1",
              norma: "64.1.1",
              estado: "incumple",
              detalle: `${d.patioSuperficieM2} m² < ${req} m² requeridos para ${d.cilindros} cilindros.`,
            },
    );
    h.push(
      declarado(
        d.patioCieloAbierto,
        "Patio de cielo abierto.",
        "El patio debe ser de cielo abierto.",
        "64.1.1",
        "64.1.1-cielo",
      ),
    );
    h.push(
      declarado(
        d.patioNivelNoInferior,
        "Patio no está bajo el nivel de los recintos circundantes.",
        "Patio bajo el nivel de los recintos circundantes.",
        "64.1.2",
        "64.1.2",
      ),
    );
  } else if (d.tipo === "recinto") {
    if (d.cilindros > 2) {
      h.push({
        id: "64.2",
        norma: "64.2",
        estado: "incumple",
        detalle: `En el interior de una construcción sólo un equipo de hasta 2 cilindros (hay ${d.cilindros}).`,
      });
    } else {
      h.push({
        id: "64.2",
        norma: "64.2",
        estado: "cumple",
        detalle: "Equipo de hasta 2 cilindros.",
      });
    }
    if (
      d.recintoVolumenM3 === undefined ||
      d.recintoSuperficieM2 === undefined ||
      d.recintoVentilacionM2 === undefined
    ) {
      h.push({
        id: "64.2.1-3",
        norma: "64.2.1 a 64.2.3",
        estado: "verificar",
        detalle:
          "Ingrese volumen (> 1.000 m³), superficie (≥ 150 m²) y ventilación a ras de suelo (≥ 1/15 de la superficie).",
      });
    } else {
      const r = verificarRecintoInteriorGLP({
        cilindros: Math.min(d.cilindros, 2),
        volumenM3: d.recintoVolumenM3,
        superficieM2: d.recintoSuperficieM2,
        areaVentilacionM2: d.recintoVentilacionM2,
      });
      h.push(
        r.ok
          ? {
              id: "64.2.1-3",
              norma: "64.2.1 a 64.2.3",
              estado: "cumple",
              detalle: "Volumen, superficie y ventilación cumplen.",
            }
          : {
              id: "64.2.1-3",
              norma: "64.2.1 a 64.2.3",
              estado: "incumple",
              detalle: r.errores.join(" "),
            },
      );
    }
    h.push(
      declarado(
        d.recintoPisoNivelCalle,
        "Piso al menos al nivel de la calle o terreno.",
        "Piso bajo el nivel de la calle: ubicación prohibida (64.4.1).",
        "64.2.4",
        "64.2.4",
      ),
    );
  } else {
    h.push({
      id: "64.3.1",
      norma: "64.3.1",
      estado: "verificar",
      detalle:
        "Instalación en techos sólo si no existe otra posibilidad técnicamente factible, justificada ante la Superintendencia.",
    });
    h.push(
      declarado(
        d.techoJustificadoSEC,
        "Justificación presentada ante la SEC.",
        "Sin justificación ante la SEC.",
        "64.3.1",
        "64.3.1-just",
      ),
    );
    h.push(
      declarado(
        d.techoSinDanoEstructural,
        "Techo diseñado para no sufrir daño estructural severo ante incendio.",
        "El techo debe resistir un incendio sin daño estructural severo.",
        "64.3.2",
        "64.3.2",
      ),
    );
    h.push(
      declarado(
        d.techoAireLibreDistancias,
        "Aire circula libremente; ≥ 3 m de aberturas y ≥ 6 m de entradas de aire acondicionado y ventilación.",
        "No cumple distancias de 3 m / 6 m o falta circulación libre de aire.",
        "64.3.3",
        "64.3.3",
      ),
    );
    h.push(
      declarado(
        d.techoSinMurosEncerrados,
        "Sin encierro por muros de más de 40 cm (o con troneras ≤ 6 m).",
        "Techo encerrado por muros de más de 40 cm sin aberturas tipo tronera.",
        "64.3.4",
        "64.3.4",
      ),
    );
  }
  if (d.cilindros > CILINDROS_MAX_EQUIPO) {
    h.push({
      id: "62.2",
      norma: "62.2",
      estado: "incumple",
      detalle: `${d.cilindros} cilindros exceden el máximo de ${CILINDROS_MAX_EQUIPO} por equipo.`,
    });
  }
  return h;
}

// ── Resumen serializable para la memoria (PDF/DOCX) ──────────────────────────

export interface ResumenEquipoGLP {
  /** Filas [parámetro, valor, referencia]. */
  filas: [string, string, string][];
  /** Errores y avisos del cálculo, más hallazgos de ubicación que no cumplen o quedan por verificar. */
  observaciones: string[];
  contrastado: boolean;
  /** Nulo si el cálculo tiene errores; el BOM sólo usa cantidades válidas. */
  cilindrosTotales: number | null;
  capacidadKg: CapacidadCilindroKg;
}

/** Condensa el dimensionamiento en filas para la memoria. No calcula nada nuevo. */
export function resumirEquipoGLP(
  entrada: Pick<EntradaDimensionamientoGLP, "frecuencia" | "capacidadKg">,
  r: ResultadoDimensionamientoGLP,
  extra?: {
    gabinete?: GabineteGLP | null;
    distancias?: DistanciasEquipoGLP | null;
    ubicacion?: HallazgoUbicacionGLP[];
  },
): ResumenEquipoGLP {
  const f = (n: number, d = 1) => n.toFixed(d).replace(".", ",");
  const filas: [string, string, string][] = [
    ["Potencia instalada total", `${f(r.pitKw)} kW`, "63.3.1"],
    [
      "Temperatura de cálculo",
      r.temperaturaC === null ? "No determinada" : `${r.temperaturaC} °C`,
      "63.3.3",
    ],
    ["Nivel de consumo", r.nivel, "Tabla XVI (sin contrastar)"],
    [
      "Cilindro / régimen",
      `${entrada.capacidadKg} kg · ${entrada.frecuencia}`,
      "Tabla XVIII",
    ],
  ];
  if (r.vaporizacion) {
    filas.push([
      "Razón de vaporización",
      `${f(r.vaporizacion.rvKwH, 0)} kW/h por cilindro`,
      "Tabla XVIII (sin contrastar)",
    ]);
    filas.push([
      "Cilindros por vaporización",
      `${f(r.vaporizacion.nCalculado, 2)} → ${r.vaporizacion.nEnServicio}`,
      "63.3.1 · f.6",
    ]);
  }
  if (r.consumo) {
    filas.push([
      "Consumo diario",
      `${f(r.consumo.kwDia, 0)} kW/día`,
      "Tabla XVII (sin contrastar)",
    ]);
    filas.push([
      "Cilindros por consumo",
      `${f(r.consumo.nCalculado, 2)} → ${r.consumo.nEnServicio}`,
      "63.3.2 · f.7 (sin contrastar)",
    ]);
  }
  if (r.equipo) {
    filas.push([
      "Cilindros en servicio",
      String(r.equipo.cilindrosEnServicio),
      `63.3.4 (gobierna ${r.gobernadoPor})`,
    ]);
    filas.push([
      "Total con reposición",
      String(r.equipo.cilindrosTotales),
      "63.3.5",
    ]);
  }
  if (extra?.gabinete) {
    const g = extra.gabinete;
    filas.push([
      "Gabinete",
      `${g.obligatorio ? "Obligatorio" : "No exigido"}; mín. ${f(g.dimensionesMinimasM.alto, 2)} × ${f(g.dimensionesMinimasM.fondo, 2)} × ${f(g.dimensionesMinimasM.ancho, 2)} m; ${g.aberturasVentilacion.total} aberturas ≥ ${g.aberturasVentilacion.areaMinimaCm2Cada} cm²`,
      "66.1",
    ]);
  }
  if (extra?.distancias?.banda) {
    const b = extra.distancias.banda;
    filas.push([
      "Distancias de seguridad",
      `Aberturas ${b.aberturasM} m; conductores <380 V ${b.conductoresMenor380VM} m, ≥380 V ${b.conductoresMayorIgual380VM} m; cámaras/vías ${b.camarasViasM} m`,
      extra.distancias.contrastada ? "Tabla XIX" : "Tabla XIX (sin contrastar)",
    ]);
  }
  const observaciones = [
    ...r.errores,
    ...r.avisos,
    ...(extra?.ubicacion ?? [])
      .filter((h) => h.estado !== "cumple")
      .map((h) => `${h.norma}: ${h.detalle}`),
  ];
  return {
    filas,
    observaciones,
    contrastado: r.contrastado,
    cilindrosTotales:
      r.equipo && r.errores.length === 0 ? r.equipo.cilindrosTotales : null,
    capacidadKg: entrada.capacidadKg,
  };
}

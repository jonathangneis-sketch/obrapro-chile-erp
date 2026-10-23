/**
 * RIC N°15 — Infraestructura para la recarga de vehículos eléctricos (IRVE),
 * versión 2024 (SEC). Secciones 5 a 17. El pliego EXISTE y está vigente; las
 * versiones previas de este repositorio afirmaban lo contrario.
 *
 * Reglas de honestidad: un dato no declarado queda «verificar», nunca «cumple».
 * Las normas IEC/UL/GB/T citadas por el pliego y los procedimientos que debe
 * emitir la Superintendencia (declaración, protocolos de ensayo,
 * interoperabilidad) no se codifican aquí.
 */

import { crearHallazgo as hz, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export type ServicioRecarga = "PRIVADO" | "PUBLICO" | "ELECTROTERMINAL";
export type ModoCarga = 1 | 2 | 3 | 4;
export type TipoDiferencial = "AC" | "A" | "B" | "F";

/** 9.2 — sección mínima de alimentadores y subalimentadores de IRVE (cobre, BT). */
export const SECCION_MIN_ALIMENTADOR_MM2 = 4.0;
/** 12.4 — sección mínima de conductores de los circuitos de recarga. */
export const SECCION_MIN_CIRCUITO_MM2 = 2.5;
/** 9.3.1 — largo máximo de la derivación sin protección propia al tablero dedicado. */
export const DERIVACION_MAX_M = 5;
/** 8.6 — altura de dispositivos de comando en tablero (m); público hasta 4,0 m con acceso seguro. */
export const ALTURA_COMANDO_M = {
  min: 0.45,
  max: 2.0,
  maxPublico: 4.0,
} as const;
/** 15.1 — iluminancia horizontal mínima a nivel de suelo (lux). */
export const ILUMINANCIA_MIN_LUX = { exterior: 20, interior: 50 } as const;
/** 15.2 — altura mínima del SAVE sobre el suelo (cm). */
export const ALTURA_MIN_SAVE_CM = 10;
/** 15.3 — distancia máxima SAVE–entrada del vehículo (m); buses y camiones según fabricante. */
export const DISTANCIA_MAX_SAVE_VEHICULO_M = 5;
/** 15.4 — altura del conector (m). */
export const ALTURA_CONECTOR_M = {
  pared: { min: 1.0, max: 1.3 },
  totem: { min: 0.6, max: 1.3 },
} as const;
/** 14.3.1 — potencia mínima de salida por conector en servicio público (BNUP / áreas de servicio interurbanas). */
export const POTENCIA_MIN_CONECTOR_PUBLICO_KW = {
  trifasico: 11,
  monofasico: 7,
} as const;
/** 14.2.1 — potencia nominal/configurada mínima de los SAVE en edificios preparados (kW). */
export const POTENCIA_MIN_SAVE_EDIFICIO_KW = 3.7;
/** 14.2.1.1 / 14.2.1.2 — fracción mínima de estacionamientos subterráneos equipados. */
export const FRACCION_EDIFICIO_PREPARADO = 1.0;
export const FRACCION_EDIFICIO_SEMIPREPARADO = 0.5;
/** 12.5.5 / 12.5.6 — sobre esta potencia total del SAVE se admite diferencial de hasta 300 mA. */
export const POTENCIA_DIFERENCIAL_300MA_KW = 100;
/** 12.5.4 — fuga de CC (mA) a partir de la cual debe desconectarse el SAVE con diferencial tipo A. */
export const FUGA_CC_DESCONEXION_MA = 6;
/** 14.4.5 — sobre esta potencia un centro de carga de transporte público exige ≥ 2 transformadores. */
export const POTENCIA_CENTRO_CARGA_DOS_TRAFOS_KW = 1000;
/** 17.5 — tiempo máximo de desconexión anti-isla (s). */
export const ANTI_ISLA_MAX_S = 2;
/** 14.3.5 / 14.3.6 — tensión mínima de carga del conector FF (V) y fracción de conectores FF en modo 4 público en BNUP/interurbano. */
export const FF_TENSION_MIN_V = 900;
export const FF_FRACCION_MIN = 0.5;

/** 16.3.4 / 16.4.8 — largo del cable del conector (m). */
export function rangoLargoCableM(
  modo: 3 | 4,
  transportePublico = false,
): { min: number; max: number } {
  if (modo === 3) return { min: 3, max: 8 };
  return { min: 3, max: transportePublico ? 10 : 7.5 };
}

/**
 * Carga SAVE para el dimensionamiento (9.4.1). Sin SGC se conserva la suma de
 * las potencias declaradas. Con SGC, la Tabla 15.1 no está cotejada con un
 * ejemplar oficial legible: no se transcribe su factor y el mínimo queda null.
 */
export function cargaSaveDimensionamientoKw(
  _servicio: ServicioRecarga,
  potenciaSaveKw: number,
  conSGC: boolean,
): {
  minimoKw: number | null;
  maximoKw: number;
  estado: "referencia" | "verificar";
  tabla15_1Contrastada: false;
} {
  if (!conSGC)
    return {
      minimoKw: potenciaSaveKw,
      maximoKw: potenciaSaveKw,
      estado: "referencia",
      tabla15_1Contrastada: false,
    };
  return {
    minimoKw: null,
    maximoKw: potenciaSaveKw,
    estado: "verificar",
    tabla15_1Contrastada: false,
  };
}

/** 7.5 — potencia instalada de la IRVE: PCS + (factor mínimo de gestión de carga × SAVE). */
export function potenciaInstaladaIRVEKw(p: {
  potenciaPCSKw: number;
  potenciaSAVEKw: number;
  factorGestionCargaMin?: number;
}): number {
  return p.potenciaPCSKw + (p.factorGestionCargaMin ?? 1) * p.potenciaSAVEKw;
}

/** 5.14 — clases de instalador exigidas. */
export function clasesInstaladorIRVE(modo: ModoCarga): string[] {
  return modo === 4 ? ["A", "B"] : ["A", "B", "C", "D"];
}

export interface SaveIRVE {
  id: string;
  modo: ModoCarga;
  potenciaKw: number;
  /** Circuito de recarga. */
  inProteccionA?: number;
  inSaveA?: number;
  seccionCircuitoMm2?: number;
  proteccionOmnipolar?: boolean;
  circuitoExclusivo?: boolean;
  circuitoIndividual?: boolean;
  diferencial?: {
    tipo: TipoDiferencial;
    sensibilidadMa: number;
    deteccionFugaCC6mA?: boolean;
  };
  /** Equipo y montaje. */
  exterior?: boolean;
  enBNUP?: boolean;
  enVivienda?: boolean;
  ip?: number; // dos dígitos, p. ej. 54
  ik?: number;
  alturaSueloCm?: number;
  distanciaVehiculoM?: number;
  transportePublicoPesado?: boolean;
  montaje?: "PARED" | "TOTEM";
  alturaConectorM?: number;
  largoCableM?: number;
  cableSinContactoConSuelo?: boolean;
  iluminanciaLux?: number;
  protegidoImpactoAG3?: boolean;
  botonParadaEmergencia?: boolean;
  gestionRemotaSGC?: boolean;
  /** Modo 4: sistema IT con vigilancia de aislación (16.4.9.4) y caso de conexión C (16.4.1). */
  vigilanciaAislacionIT?: boolean;
  casoConexion?: "A" | "B" | "C";
  /** Servicio público. */
  conectorTipo2SinCable?: boolean;
  conectoresFF900V?: number;
  conectoresTotal?: number;
  ocpp16?: boolean;
  potenciaPorConectorKw?: number;
  trifasico?: boolean;
  antivandalica?: boolean;
}

export interface DatosIRVE {
  servicio: ServicioRecarga;
  saves: SaveIRVE[];
  /** 11.2 / 11.3 — esquema de conexión a tierra. */
  esquemaTierra?: "TN-S" | "TN-C-S" | "TN-C" | "TT" | "IT";
  alimentadorCobreSeccionMm2?: number;
  /** 8.3 — tablero con puerta, cubierta cubre equipos y placa «Alimentación de infraestructura de recarga de vehículos eléctricos IRVE». */
  tableroConPlacaIRVE?: boolean;
  alturaComandoTableroM?: { min: number; max: number };
  /** 12.5.7, 8.4 — protecciones y barras identificadas y reflejadas en el unilineal. */
  identificacionEnUnilineal?: boolean;
  estudioCoordinacionSelectividad?: boolean;
  proteccionSobretensionTipo2?: boolean;
  /** 7.3 — alimentada desde servicios comunes: autorización del administrador y SGC si se supera la capacidad. */
  desdeServiciosComunes?: boolean;
  autorizacionAdministrador?: boolean;
  empalmeSuperadoSinModificar?: boolean;
  sgcInstalado?: boolean;
  /** 13.2 — interconexión a tablero existente. */
  tableroExistente?: {
    potenciaInstalacionKw: number;
    circuitosConDiferencial: boolean;
    conductoresProtegidosSobrecarga: boolean;
    inspeccionPuntosCalientes: "VISUAL" | "TERMOGRAFICA" | "NO_REALIZADA";
    instalacionAnteriorDS8?: boolean;
    soloEnchufesConDiferencial?: boolean;
  };
  /** 14.2 — edificios y conjuntos habitacionales. */
  edificio?: {
    estacionamientosSubterraneos: number;
    estacionamientosEquipados: number;
    medicionIndependiente?: boolean;
    sgcYSpaRemoto?: boolean;
  };
  /** 14.4 — electroterminales. */
  centroCarga?: {
    potenciaIRVEKw: number;
    transformadores: number;
    respaldoEmergencia100Pct?: boolean;
    respaldoEmergenciaDiseno?: boolean;
    manualesYProtocolo?: boolean;
    factibilidadDistribuidora?: boolean;
  };
  /** 17 — V2G. */
  v2g?: {
    proteccionRIExterna?: boolean;
    interruptorAcoplamiento?: boolean;
    antiIslaTiempoS?: number;
  };
  /** 5.11 — altitud (m s.n.m.). */
  altitudM?: number;
  /** 5.14 — clase del instalador proyectista. */
  claseInstalador?: "A" | "B" | "C" | "D";
}

function dif(tipo: TipoDiferencial): number {
  return tipo === "AC" ? 0 : tipo === "A" ? 1 : tipo === "F" ? 2 : 3;
}

/** Evalúa el diferencial del circuito según el modo de carga (12.5.2 – 12.5.6). */
export function diferencialCumple(
  modo: ModoCarga,
  potenciaKw: number,
  d: SaveIRVE["diferencial"],
): { ok: boolean | undefined; numeral: string; exigencia: string } {
  if (modo === 1 || modo === 2) {
    const numeral = modo === 1 ? "12.5.2" : "12.5.3";
    const exigencia = "Diferencial al menos tipo A, sensibilidad ≤ 30 mA";
    return {
      ok: d ? dif(d.tipo) >= dif("A") && d.sensibilidadMa <= 30 : undefined,
      numeral,
      exigencia,
    };
  }
  if (modo === 3) {
    const limite = potenciaKw > POTENCIA_DIFERENCIAL_300MA_KW ? 300 : 30;
    const exigencia = `Diferencial tipo B, o tipo A ≤ ${limite} mA más desconexión por fuga de CC > ${FUGA_CC_DESCONEXION_MA} mA`;
    if (!d) return { ok: undefined, numeral: "12.5.4 · 12.5.5", exigencia };
    const tipoB = d.tipo === "B";
    const tipoAmasDC =
      dif(d.tipo) >= dif("A") &&
      d.deteccionFugaCC6mA === true &&
      d.sensibilidadMa <= limite;
    return { ok: tipoB || tipoAmasDC, numeral: "12.5.4 · 12.5.5", exigencia };
  }
  const limite = potenciaKw > POTENCIA_DIFERENCIAL_300MA_KW ? 300 : 30;
  return {
    ok: d ? dif(d.tipo) >= dif("A") && d.sensibilidadMa <= limite : undefined,
    numeral: "12.5.6",
    exigencia: `Diferencial al menos tipo A, sensibilidad ≤ ${limite} mA`,
  };
}

export function verificarIRVERIC15(d: DatosIRVE): HallazgoRIC[] {
  const P = "RIC N°15";
  const out: HallazgoRIC[] = [];
  const publico = d.servicio === "PUBLICO";
  const c = (v: boolean | null | undefined, ok: string, no: string) =>
    v === undefined ? "No declarado." : v === null ? "No aplica." : v ? ok : no;

  // 5.14 — clase del instalador
  const modos = new Set(d.saves.map((s) => s.modo));
  const clasesOk = [...modos].map(clasesInstaladorIRVE);
  const permitidas = clasesOk.length
    ? clasesOk.reduce((a, b) => a.filter((x) => b.includes(x)))
    : [];
  out.push(
    hz(
      "N15-5.14",
      P,
      "5.14",
      "bloqueante",
      `Proyecto por instalador clase ${permitidas.join("/") || "A/B"} (modo 4: solo A o B)`,
      d.claseInstalador === undefined
        ? undefined
        : permitidas.includes(d.claseInstalador),
      `Clase declarada: ${d.claseInstalador ?? "—"}.`,
    ),
  );
  if (d.altitudM !== undefined && d.altitudM > 1000) {
    out.push(
      hz(
        "N15-5.11",
        P,
        "5.11",
        "advertencia",
        "Sobre 1.000 m s.n.m.: factores de corrección e indicaciones del fabricante",
        undefined,
        `Altitud ${d.altitudM} m: aplicar los factores de corrección del fabricante.`,
      ),
    );
  }

  // 9 alimentadores
  out.push(
    hz(
      "N15-9.2",
      P,
      "9.2",
      "bloqueante",
      `Alimentadores/subalimentadores de cobre, sección ≥ ${SECCION_MIN_ALIMENTADOR_MM2} mm²`,
      d.alimentadorCobreSeccionMm2 === undefined
        ? undefined
        : d.alimentadorCobreSeccionMm2 >= SECCION_MIN_ALIMENTADOR_MM2,
      `Sección declarada ${mostrar(d.alimentadorCobreSeccionMm2, "mm²")}.`,
    ),
  );

  // 11 tierra
  const tieneModo1o2 = d.saves.some((s) => s.modo === 1 || s.modo === 2);
  if (tieneModo1o2) {
    out.push(
      hz(
        "N15-11.2",
        P,
        "11.2",
        "bloqueante",
        "Tomas de modo 1 y PCS en esquema TN-S",
        d.esquemaTierra === undefined ? undefined : d.esquemaTierra === "TN-S",
        `Esquema ${d.esquemaTierra ?? "—"}.`,
      ),
    );
  }
  if (d.saves.some((s) => s.modo === 3 || s.modo === 4)) {
    out.push(
      hz(
        "N15-11.3",
        P,
        "11.3",
        "bloqueante",
        "SAVE en esquema TN-S o TT",
        d.esquemaTierra === undefined
          ? undefined
          : d.esquemaTierra === "TN-S" || d.esquemaTierra === "TT",
        `Esquema ${d.esquemaTierra ?? "—"}.`,
      ),
    );
  }
  out.push(
    hz(
      "N15-11.5",
      P,
      "11.5",
      "informativa",
      "Resistencia de puesta a tierra: tensiones de contacto de RIC N°05 sec. 5 y límite de RIC N°06 sec. 7; medición por caída de potencial (Anexo N°6)",
      null,
      "Verificar con el módulo de puesta a tierra (RIC N°06).",
    ),
  );

  // 8 tableros
  out.push(
    hz(
      "N15-8.3",
      P,
      "8.3 · 8.4",
      "advertencia",
      "Tablero con puerta, cubierta y placa «Alimentación de infraestructura de recarga de vehículos eléctricos IRVE»; protecciones y barras identificadas en el unilineal",
      d.tableroConPlacaIRVE === undefined ||
        d.identificacionEnUnilineal === undefined
        ? undefined
        : d.tableroConPlacaIRVE && d.identificacionEnUnilineal,
      `Placa/cubierta ${d.tableroConPlacaIRVE === undefined ? "—" : d.tableroConPlacaIRVE ? "sí" : "no"} · identificación en unilineal ${d.identificacionEnUnilineal === undefined ? "—" : d.identificacionEnUnilineal ? "sí" : "no"}.`,
    ),
  );
  if (d.alturaComandoTableroM) {
    const max = publico ? ALTURA_COMANDO_M.maxPublico : ALTURA_COMANDO_M.max;
    out.push(
      hz(
        "N15-8.6",
        P,
        "8.6",
        "advertencia",
        `Dispositivos de comando entre ${ALTURA_COMANDO_M.min} m y ${max} m${publico ? " (servicio público: hasta 4,0 m con acceso seguro)" : ""}`,
        d.alturaComandoTableroM.min >= ALTURA_COMANDO_M.min &&
          d.alturaComandoTableroM.max <= max,
        `Declarado ${d.alturaComandoTableroM.min}–${d.alturaComandoTableroM.max} m.`,
      ),
    );
  }

  // 12 generales
  out.push(
    hz(
      "N15-12.6.5",
      P,
      "12.6.5",
      "advertencia",
      "Estudio de coordinación y selectividad de la protección general y las individuales de SAVE",
      d.estudioCoordinacionSelectividad,
      c(
        d.estudioCoordinacionSelectividad,
        "Presente.",
        "Falta el estudio de coordinación y selectividad.",
      ),
    ),
  );
  out.push(
    hz(
      "N15-12.7",
      P,
      "12.7.1 · 12.7.3",
      "bloqueante",
      "Servicio público: protector contra sobretensiones transitorias al menos tipo 2 (IEC 61643-11), aguas abajo de una protección de sobrecorriente",
      publico ? d.proteccionSobretensionTipo2 : null,
      publico
        ? c(
            d.proteccionSobretensionTipo2,
            "Declarada.",
            "Falta el protector tipo 2.",
          )
        : "No es servicio público.",
    ),
  );

  // 7.3
  if (d.desdeServiciosComunes) {
    out.push(
      hz(
        "N15-7.3",
        P,
        "7.3",
        "bloqueante",
        "IRVE desde servicios comunes: autorización previa del administrador y SGC si se supera la capacidad del empalme",
        d.autorizacionAdministrador === undefined
          ? undefined
          : d.autorizacionAdministrador &&
              (!d.empalmeSuperadoSinModificar || d.sgcInstalado === true),
        `Autorización ${d.autorizacionAdministrador === undefined ? "—" : d.autorizacionAdministrador ? "sí" : "no"}; empalme superado sin modificar: ${d.empalmeSuperadoSinModificar ? "sí" : "no"}; SGC ${d.sgcInstalado ? "sí" : "no"}.`,
      ),
    );
  }

  if (d.sgcInstalado) {
    const potenciaSaveKw = d.saves.reduce(
      (total, save) => total + save.potenciaKw,
      0,
    );
    const demanda = cargaSaveDimensionamientoKw(
      d.servicio,
      potenciaSaveKw,
      true,
    );
    out.push(
      hz(
        "N15-9.4.1-tabla15.1",
        P,
        "9.4.1 · Tabla 15.1",
        "advertencia",
        "Factor de demanda de la gestión de carga del SGC",
        undefined,
        `Tabla 15.1 no contrastada: no se aplica un factor de demanda. Potencia SAVE sin reducción ${demanda.maximoKw} kW; verificar con el ejemplar oficial impreso.`,
      ),
    );
  }

  // 13.2 tablero existente
  if (d.tableroExistente) {
    const t = d.tableroExistente;
    const difOk = t.instalacionAnteriorDS8
      ? (t.soloEnchufesConDiferencial ?? t.circuitosConDiferencial)
      : t.circuitosConDiferencial;
    out.push(
      hz(
        "N15-13.2.1",
        P,
        "13.2.1",
        "bloqueante",
        "Tablero a intervenir: todos los circuitos con diferencial (instalaciones previas al DS N°8/2019: al menos los de enchufes)",
        difOk,
        `Diferenciales: ${difOk ? "sí" : "no"}.`,
      ),
    );
    out.push(
      hz(
        "N15-13.2.2",
        P,
        "13.2.2",
        "bloqueante",
        "Alimentadores y conductores del tablero protegidos contra sobrecarga",
        t.conductoresProtegidosSobrecarga,
        c(
          t.conductoresProtegidosSobrecarga,
          "Sí.",
          "Hay conductores sin protección de sobrecarga adecuada.",
        ),
      ),
    );
    const necesitaTermo = t.potenciaInstalacionKw > 10;
    const insOk =
      t.inspeccionPuntosCalientes === "NO_REALIZADA"
        ? false
        : necesitaTermo
          ? t.inspeccionPuntosCalientes === "TERMOGRAFICA"
          : true;
    out.push(
      hz(
        "N15-13.2.3",
        P,
        "13.2.3",
        "bloqueante",
        `Inspección de puntos calientes: ${necesitaTermo ? "termográfica (> 10 kW)" : "visual (< 10 kW)"}`,
        insOk,
        `Inspección declarada: ${t.inspeccionPuntosCalientes}.`,
      ),
    );
  }

  // 14.2 edificios
  if (d.edificio) {
    const e = d.edificio;
    const fraccion =
      e.estacionamientosSubterraneos > 0
        ? e.estacionamientosEquipados / e.estacionamientosSubterraneos
        : 0;
    const nivel =
      fraccion >= FRACCION_EDIFICIO_PREPARADO
        ? "PREPARADO"
        : fraccion >= FRACCION_EDIFICIO_SEMIPREPARADO
          ? "SEMI_PREPARADO"
          : "SIN_NIVEL";
    out.push(
      hz(
        "N15-14.2.1",
        P,
        "14.2.1.1 · 14.2.1.2",
        "informativa",
        "Nivel de preparación para electromovilidad (100% = preparado; ≥ 50% = semi preparado de los estacionamientos subterráneos)",
        nivel !== "SIN_NIVEL",
        `${e.estacionamientosEquipados}/${e.estacionamientosSubterraneos} equipados (${(fraccion * 100).toFixed(0)}%) → ${nivel}.`,
      ),
    );
    out.push(
      hz(
        "N15-14.2.1.3",
        P,
        "14.2.1.3",
        "advertencia",
        "Consumo energético medido de forma independiente en cada PCS/SAVE",
        e.medicionIndependiente,
        c(
          e.medicionIndependiente,
          "Sí.",
          "Falta medición independiente por punto.",
        ),
      ),
    );
    out.push(
      hz(
        "N15-14.2.7",
        P,
        "14.2.7",
        "advertencia",
        "Potencia de recarga gestionable por SGC y SPA remoto",
        e.sgcYSpaRemoto,
        c(
          e.sgcYSpaRemoto,
          "Sí.",
          "Los SAVE deben poder gestionarse por SGC y SPA remoto.",
        ),
      ),
    );
  }

  // 14.4 centros de carga
  if (d.centroCarga) {
    const cc = d.centroCarga;
    out.push(
      hz(
        "N15-14.4.4",
        P,
        "14.4.4",
        "advertencia",
        "Respaldo de emergencia de energía ante pérdida de suministro (dimensionado por criterio del operador)",
        cc.respaldoEmergenciaDiseno,
        c(
          cc.respaldoEmergenciaDiseno,
          "Previsto.",
          "Falta el respaldo de emergencia.",
        ),
      ),
    );
    if (cc.potenciaIRVEKw > POTENCIA_CENTRO_CARGA_DOS_TRAFOS_KW) {
      out.push(
        hz(
          "N15-14.4.5",
          P,
          "14.4.5",
          "bloqueante",
          "> 1 MW: al menos dos transformadores (la falla de uno no afecta a más del 50% de los SAVE) o respaldo de emergencia del 100%",
          cc.transformadores >= 2 || cc.respaldoEmergencia100Pct === true,
          `${cc.transformadores} transformador(es); respaldo 100%: ${cc.respaldoEmergencia100Pct ? "sí" : "no"}.`,
        ),
      );
    }
    out.push(
      hz(
        "N15-14.4.3",
        P,
        "14.4.3",
        "advertencia",
        "Manual de operación, manual de mantenimiento preventivo, protocolo de emergencia y contactos",
        cc.manualesYProtocolo,
        c(cc.manualesYProtocolo, "Presentes.", "Faltan manuales o protocolo."),
      ),
    );
    out.push(
      hz(
        "N15-14.4.7",
        P,
        "14.4.7",
        "advertencia",
        "Factibilidad técnica de suministro solicitada (Título 5-1 NT de Distribución)",
        cc.factibilidadDistribuidora,
        c(
          cc.factibilidadDistribuidora,
          "Solicitada.",
          "Falta solicitar la factibilidad.",
        ),
      ),
    );
  }

  // 17 V2G
  if (d.v2g) {
    const v = d.v2g;
    out.push(
      hz(
        "N15-17.3",
        P,
        "17.3 · 17.5",
        "bloqueante",
        "IRVE-V2G: protección RI externa, interruptor de acoplamiento y anti-isla con desconexión ≤ 2 s",
        v.proteccionRIExterna === undefined ||
          v.interruptorAcoplamiento === undefined ||
          v.antiIslaTiempoS === undefined
          ? undefined
          : v.proteccionRIExterna &&
              v.interruptorAcoplamiento &&
              v.antiIslaTiempoS <= ANTI_ISLA_MAX_S,
        `RI externa ${v.proteccionRIExterna ? "sí" : "no/—"} · acoplamiento ${v.interruptorAcoplamiento ? "sí" : "no/—"} · anti-isla ${mostrar(v.antiIslaTiempoS, "s")}.`,
      ),
    );
    out.push(
      hz(
        "N15-17.1",
        P,
        "17.1 · 17.2",
        "informativa",
        "Proceso de conexión (Reglamento de Generación Distribuida) y factibilidad (NT Netbilling); el VE se considera sistema con inversores y almacenamiento",
        null,
        "Trámite ante la distribuidora; no verificable con datos de proyecto.",
      ),
    );
  }

  // por SAVE
  for (const s of d.saves) {
    const id = s.id;
    const nombre = `${id} (modo ${s.modo})`;
    // 6.1
    if (s.modo === 1) {
      out.push(
        hz(
          `N15-6.1.1-${id}`,
          P,
          "6.1.1 · 14.1.2",
          "bloqueante",
          `${nombre}: el modo 1 no se permite para vehículos eléctricos (solo ciclos, < 10 A, caso A)`,
          (s.potenciaKw * 1000) / 220 < 10 ? undefined : false,
          "Confirmar que el punto recarga solo ciclos/motocicletas con corriente < 10 A en caso A.",
        ),
      );
    }
    if (s.modo === 2 && publico) {
      out.push(
        hz(
          `N15-6.1.2-${id}`,
          P,
          "6.1.2 · 14.3.3",
          "bloqueante",
          `${nombre}: modo 2 no permitido en servicio de recarga público`,
          false,
          "Usar modos 3 y/o 4.",
        ),
      );
    }
    // 12.1 / 12.2
    out.push(
      hz(
        `N15-12.1-${id}`,
        P,
        "12.1 · 12.2",
        "bloqueante",
        `${nombre}: circuito de uso exclusivo e individual`,
        s.circuitoExclusivo === undefined || s.circuitoIndividual === undefined
          ? undefined
          : s.circuitoExclusivo && s.circuitoIndividual,
        `Exclusivo ${s.circuitoExclusivo ?? "—"} · individual ${s.circuitoIndividual ?? "—"}.`,
      ),
    );
    out.push(
      hz(
        `N15-12.4-${id}`,
        P,
        "12.4",
        "bloqueante",
        `${nombre}: conductores ≥ ${SECCION_MIN_CIRCUITO_MM2} mm²`,
        s.seccionCircuitoMm2 === undefined
          ? undefined
          : s.seccionCircuitoMm2 >= SECCION_MIN_CIRCUITO_MM2,
        `Sección ${mostrar(s.seccionCircuitoMm2, "mm²")}.`,
      ),
    );
    // 12.5 diferencial
    const dc = diferencialCumple(s.modo, s.potenciaKw, s.diferencial);
    out.push(
      hz(
        `N15-${dc.numeral.split(" ")[0]}-${id}`,
        P,
        dc.numeral,
        "bloqueante",
        `${nombre}: ${dc.exigencia}`,
        dc.ok,
        s.diferencial
          ? `Declarado tipo ${s.diferencial.tipo}, ${s.diferencial.sensibilidadMa} mA${s.diferencial.deteccionFugaCC6mA ? ", con detección de fuga CC" : ""}.`
          : "No declarado.",
      ),
    );
    // 12.6 sobrecorriente
    if (s.modo === 3 || s.modo === 4) {
      out.push(
        hz(
          `N15-12.6.2-${id}`,
          P,
          "12.6.2",
          "advertencia",
          `${nombre}: protección de sobrecorriente ajustada a 1,10 × In del SAVE`,
          s.inProteccionA === undefined || s.inSaveA === undefined
            ? undefined
            : s.inProteccionA >= 1.1 * s.inSaveA,
          `Protección ${mostrar(s.inProteccionA, "A")} frente a 1,10 × ${mostrar(s.inSaveA, "A")} = ${s.inSaveA === undefined ? "—" : (1.1 * s.inSaveA).toFixed(1) + " A"}. El pliego fija 1,10 × In; se verifica que el calibre no sea menor.`,
        ),
      );
    }
    if (s.modo === 1) {
      out.push(
        hz(
          `N15-12.6.6-${id}`,
          P,
          "12.6.6",
          "bloqueante",
          `${nombre}: protección de 10 A`,
          s.inProteccionA === undefined ? undefined : s.inProteccionA === 10,
          `Protección ${mostrar(s.inProteccionA, "A")}.`,
        ),
      );
    }
    if (s.modo === 2) {
      out.push(
        hz(
          `N15-12.6.7-${id}`,
          P,
          "12.6.7",
          "bloqueante",
          `${nombre}: protección de capacidad ≥ 16 A`,
          s.inProteccionA === undefined ? undefined : s.inProteccionA >= 16,
          `Protección ${mostrar(s.inProteccionA, "A")}.`,
        ),
      );
    }
    out.push(
      hz(
        `N15-12.6.4-${id}`,
        P,
        "12.6.4",
        "bloqueante",
        `${nombre}: interruptor magnetotérmico omnipolar (bipolar monofásico / tetrapolar trifásico)`,
        s.proteccionOmnipolar,
        c(
          s.proteccionOmnipolar,
          "Omnipolar.",
          "La protección debe ser omnipolar.",
        ),
      ),
    );

    // montaje 15
    if (s.modo === 3 || s.modo === 4) {
      if (s.iluminanciaLux !== undefined || s.exterior !== undefined) {
        const lim = s.exterior
          ? ILUMINANCIA_MIN_LUX.exterior
          : ILUMINANCIA_MIN_LUX.interior;
        out.push(
          hz(
            `N15-15.1-${id}`,
            P,
            "15.1",
            "advertencia",
            `${nombre}: iluminancia horizontal a nivel de suelo ≥ ${lim} lux (${s.exterior ? "exterior" : "interior"})`,
            s.iluminanciaLux === undefined
              ? undefined
              : s.iluminanciaLux >= lim,
            `Declarado ${mostrar(s.iluminanciaLux, "lux")}.`,
          ),
        );
      }
      out.push(
        hz(
          `N15-15.2-${id}`,
          P,
          "15.2",
          "advertencia",
          `${nombre}: SAVE a más de ${ALTURA_MIN_SAVE_CM} cm del suelo (salvo base propia)`,
          s.alturaSueloCm === undefined
            ? undefined
            : s.alturaSueloCm > ALTURA_MIN_SAVE_CM,
          `Altura ${mostrar(s.alturaSueloCm, "cm")}.`,
        ),
      );
      if (!s.transportePublicoPesado) {
        out.push(
          hz(
            `N15-15.3-${id}`,
            P,
            "15.3",
            "advertencia",
            `${nombre}: SAVE a ≤ ${DISTANCIA_MAX_SAVE_VEHICULO_M} m de la entrada del vehículo`,
            s.distanciaVehiculoM === undefined
              ? undefined
              : s.distanciaVehiculoM <= DISTANCIA_MAX_SAVE_VEHICULO_M,
            `Distancia ${mostrar(s.distanciaVehiculoM, "m")}.`,
          ),
        );
      }
      if (s.montaje && s.alturaConectorM !== undefined) {
        const r =
          s.montaje === "PARED"
            ? ALTURA_CONECTOR_M.pared
            : ALTURA_CONECTOR_M.totem;
        out.push(
          hz(
            `N15-15.4-${id}`,
            P,
            "15.4",
            "advertencia",
            `${nombre}: altura del conector ${r.min}–${r.max} m (${s.montaje === "PARED" ? "montaje en pared" : "tótem"})`,
            s.alturaConectorM >= r.min && s.alturaConectorM <= r.max,
            `Altura ${s.alturaConectorM} m.`,
          ),
        );
      }
      out.push(
        hz(
          `N15-15.6-${id}`,
          P,
          "15.6",
          "advertencia",
          `${nombre}: el cable no queda en contacto con el suelo (soporte en el SAVE o a < 1 m)`,
          s.cableSinContactoConSuelo,
          c(s.cableSinContactoConSuelo, "Sí.", "Falta soporte del cable."),
        ),
      );
      out.push(
        hz(
          `N15-15.8-${id}`,
          P,
          "15.8",
          "advertencia",
          `${nombre}: protección frente a impacto de severidad elevada (AG3) donde circulan vehículos`,
          s.protegidoImpactoAG3,
          c(
            s.protegidoImpactoAG3,
            "Sí.",
            "Falta protección mecánica o ubicación fuera de riesgo.",
          ),
        ),
      );

      // 16.3 / 16.4
      const numIP = s.modo === 3 ? "16.3" : "16.4";
      if (s.exterior !== undefined) {
        const ipMin = s.enVivienda ? 44 : s.exterior ? 54 : 44;
        const ikMin = s.exterior ? (s.enBNUP ? 10 : 8) : 8;
        out.push(
          hz(
            `N15-${numIP}-IP-${id}`,
            P,
            s.modo === 3
              ? s.exterior
                ? "16.3.5"
                : "16.3.6"
              : s.exterior
                ? "16.4.3"
                : "16.4.4",
            "bloqueante",
            `${nombre}: IP${ipMin} e IK${String(ikMin).padStart(2, "0")} como mínimo (${s.exterior ? "exterior" : "interior"}${s.enVivienda ? ", vivienda/edificio" : ""}${s.enBNUP ? ", BNUP" : ""})`,
            s.ip === undefined || s.ik === undefined
              ? undefined
              : s.ip >= ipMin && s.ik >= ikMin,
            `Declarado IP${mostrar(s.ip)} · IK${mostrar(s.ik)}.`,
          ),
        );
      }
      if (s.largoCableM !== undefined) {
        const r = rangoLargoCableM(s.modo, s.transportePublicoPesado);
        out.push(
          hz(
            `N15-${numIP}-cable-${id}`,
            P,
            s.modo === 3 ? "16.3.4" : "16.4.8",
            "advertencia",
            `${nombre}: largo del cable del conector entre ${r.min} m y ${r.max} m`,
            s.largoCableM >= r.min && s.largoCableM <= r.max,
            `Largo ${s.largoCableM} m.`,
          ),
        );
      }
      if (publico) {
        out.push(
          hz(
            `N15-16.3.9-${id}`,
            P,
            s.modo === 3 ? "16.3.9" : "16.4.11",
            "bloqueante",
            `${nombre}: servicio público con botón de parada de emergencia visible y accesible (o aviso de desconexión remota)`,
            s.botonParadaEmergencia,
            c(
              s.botonParadaEmergencia,
              "Sí.",
              "Falta botón de emergencia o desconexión remota.",
            ),
          ),
        );
      }
      if (s.potenciaKw > POTENCIA_DIFERENCIAL_300MA_KW) {
        out.push(
          hz(
            `N15-${numIP}-SGC-${id}`,
            P,
            s.modo === 3 ? "16.3.10" : "16.4.7",
            "advertencia",
            `${nombre}: IRVE > 100 kW — SAVE con gestión de potencia por SGC remoto`,
            s.gestionRemotaSGC,
            c(
              s.gestionRemotaSGC,
              "Sí.",
              "El SAVE debe poder gestionarse por SGC remoto.",
            ),
          ),
        );
      }
    }
    if (s.modo === 4) {
      out.push(
        hz(
          `N15-16.4.1-${id}`,
          P,
          "16.4.1",
          "bloqueante",
          `${nombre}: modo 4 solo con caso de conexión C`,
          s.casoConexion === undefined ? undefined : s.casoConexion === "C",
          `Caso declarado ${s.casoConexion ?? "—"}.`,
        ),
      );
      out.push(
        hz(
          `N15-16.4.9.4-${id}`,
          P,
          "16.4.9.4",
          "bloqueante",
          `${nombre}: convertidor CA/CC externo diseñado como sistema IT con vigilancia de aislación del circuito de carga completo`,
          s.vigilanciaAislacionIT,
          c(s.vigilanciaAislacionIT, "Sí.", "Falta vigilancia de aislación."),
        ),
      );
    }

    // servicio público 14.3
    if (publico && (s.modo === 3 || s.modo === 4)) {
      if (s.potenciaPorConectorKw !== undefined && s.trifasico !== undefined) {
        const min = s.trifasico
          ? POTENCIA_MIN_CONECTOR_PUBLICO_KW.trifasico
          : POTENCIA_MIN_CONECTOR_PUBLICO_KW.monofasico;
        out.push(
          hz(
            `N15-14.3.1-${id}`,
            P,
            "14.3.1",
            "advertencia",
            `${nombre}: potencia mínima por conector ${min} kW (${s.trifasico ? "trifásico" : "monofásico"}) en BNUP/áreas de servicio interurbanas`,
            s.potenciaPorConectorKw >= min,
            `Declarado ${s.potenciaPorConectorKw} kW.`,
          ),
        );
      }
      out.push(
        hz(
          `N15-14.3.2-${id}`,
          P,
          "14.3.2",
          "bloqueante",
          `${nombre}: comunicación de estado, energía, potencia y errores con marca temporal vía OCPP 1.6 o superior`,
          s.ocpp16,
          c(s.ocpp16, "Sí.", "Falta OCPP 1.6+."),
        ),
      );
      if (s.modo === 3) {
        out.push(
          hz(
            `N15-14.3.4-${id}`,
            P,
            "14.3.4",
            "advertencia",
            `${nombre}: al menos un SAVE con conector Tipo 2 sin cable; en BNUP, protección antivandálica`,
            s.conectorTipo2SinCable === undefined
              ? undefined
              : s.conectorTipo2SinCable &&
                  (!s.enBNUP || s.antivandalica === true),
            `Tipo 2 sin cable ${s.conectorTipo2SinCable ?? "—"} · antivandálica ${s.antivandalica ?? "—"}.`,
          ),
        );
      }
      if (
        s.modo === 4 &&
        s.conectoresTotal !== undefined &&
        s.conectoresFF900V !== undefined
      ) {
        const exige50 = !!s.enBNUP;
        const ok =
          s.conectoresFF900V >= 1 &&
          (!exige50 ||
            s.conectoresFF900V / s.conectoresTotal >= FF_FRACCION_MIN);
        out.push(
          hz(
            `N15-14.3.5-${id}`,
            P,
            "14.3.5 · 14.3.6",
            "bloqueante",
            `${nombre}: conector configuración FF (≥ ${FF_TENSION_MIN_V} V)${exige50 ? " en al menos el 50% de los conectores (BNUP/interurbano)" : ""}`,
            ok,
            `${s.conectoresFF900V}/${s.conectoresTotal} FF.`,
          ),
        );
      }
    }
  }

  out.push(
    hz(
      "N15-5.3",
      "RIC N°15",
      "5.3",
      "informativa",
      "Comunicación de energización por instalador autorizado según procedimiento que defina la SEC",
      null,
      "El procedimiento de declaración lo fija la Superintendencia; no codificado.",
    ),
  );
  out.push(
    hz(
      "N15-14.1.7",
      "RIC N°15",
      "14.1.7 · 14.3.7",
      "informativa",
      "Señalética de servicio privado en ambiente con acceso público / señalética IRVE para servicio público (altura recomendada 1,8–2,0 m, Anexo 15.6)",
      null,
      "Verificar en obra; no verificable con datos de proyecto.",
    ),
  );
  return out;
}

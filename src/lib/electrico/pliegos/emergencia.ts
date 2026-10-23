/**
 * RIC N°08 — Sistemas de emergencia (Res. Ex. SEC N°33.877/2020).
 * Cada valor lleva su numeral. Las curvas fotométricas de los anexos 8.1–8.4
 * son figuras y no se codifican: se verifican en terreno con luxómetro.
 */

import { crearHallazgo as hz, mayorOIgual, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

/** 7.1 — grupos por continuidad de servicio (tiempo máximo de interrupción). */
export const GRUPOS_EMERGENCIA = {
  0: {
    maxInterrupcionS: 15 * 60,
    descripcion: "no tolera interrupciones superiores a 15 minutos",
  },
  1: {
    maxInterrupcionS: 15,
    descripcion: "no tolera interrupciones superiores a 15 segundos",
  },
  2: { maxInterrupcionS: 0, descripcion: "no tolera interrupciones" },
} as const;
export type GrupoEmergencia = keyof typeof GRUPOS_EMERGENCIA;

export type DestinoEmergencia =
  | "ASISTENCIAL"
  | "EDUCACIONAL"
  | "HOTEL"
  | "TEATRO_CINE"
  | "AEROPUERTO"
  | "RECINTO_DEPORTIVO"
  | "BAR_RESTAURANTE"
  | "ESTACIONAMIENTO_CERRADO"
  | "ESTACION_SERVICIO"
  | "TRANSPORTE_SUBTERRANEO"
  | "AUTOPISTA"
  | "ELECTROTERMINAL"
  | "EDIFICIO"
  | "PROCESO_INDUSTRIAL_CRITICO"
  | "OTRO";

/**
 * 6.1–6.2: ¿el destino exige sistema de emergencia? Edificios de 5 o más
 * pisos; estacionamientos cerrados y cubiertos de más de 5 vehículos.
 */
export function exigeSistemaEmergencia(
  destino: DestinoEmergencia,
  opciones: { pisos?: number; vehiculos?: number } = {},
): { exige: boolean | undefined; numeral: string } {
  switch (destino) {
    case "EDIFICIO":
      return {
        exige: opciones.pisos === undefined ? undefined : opciones.pisos >= 5,
        numeral: "6.1",
      };
    case "ESTACIONAMIENTO_CERRADO":
      return {
        exige:
          opciones.vehiculos === undefined ? undefined : opciones.vehiculos > 5,
        numeral: "6.1",
      };
    case "PROCESO_INDUSTRIAL_CRITICO":
      return { exige: true, numeral: "6.2" };
    case "OTRO":
      return { exige: false, numeral: "6.1" };
    default:
      return { exige: true, numeral: "6.1" };
  }
}

/** 8.7.1 c): autonomía mínima de baterías (60 min; 120 min en edificios de más de 5 pisos). */
export function autonomiaBateriaMinimaMin(pisos: number): number {
  return pisos > 5 ? 120 : 60;
}
/** 8.10.2: autonomía de unidades autoenergizadas. 120 min en asistenciales, educacionales, cines, teatros, mall, aeropuertos y > 5 pisos. */
export function autonomiaAutoenergizadaMinimaMin(
  destino: DestinoEmergencia,
  pisos = 0,
): number {
  const dos =
    ["ASISTENCIAL", "EDUCACIONAL", "TEATRO_CINE", "AEROPUERTO"].includes(
      destino,
    ) || pisos > 5;
  return dos ? 120 : 60;
}
export const TENSION_MIN_BATERIA_FRACCION = 0.85; // 8.7.1 c)
export const TENSION_MIN_AUTOENERGIZADA_FRACCION = 0.875; // 8.10.2
export const AUTONOMIA_COMBUSTIBLE_GRUPO_MIN = 120; // 8.8.2
export const PERIODO_MAX_PRUEBAS_MESES = 12; // 6.9 y 6.11
export const CONMUTACION_UMBRAL_TENSION_FRACCION = 0.6; // 8.14
export const CONMUTACION_TIEMPO_S = 0.5; // 8.14
export const RESTABLECIMIENTO_TENSION_FRACCION = 0.85; // 8.14

/** Tabla N°8.1 — tipo de cable por servicio de seguridad (9.5). */
export const TABLA_8_1 = [
  {
    servicio: "Extracción y ventilación de servicios de seguridad",
    cable: "RZ1-K (AS+)",
  },
  { servicio: "Bomba de agua contra incendios", cable: "RZ1-K (AS+)" },
  { servicio: "Pulsadores y detectores de incendio", cable: "RZ1-K (AS+)" },
  {
    servicio:
      "Sistemas de detección, evacuación, sirenas y pilotos de señalización",
    cable: "RZ1-K (AS+)",
  },
  {
    servicio:
      "Extracción de humos; ascensores y puertas automáticas de rescate de incendios",
    cable: "RZ1-K (AS+)",
  },
  { servicio: "Red inerte", cable: "RZ1-K (AS+)" },
  {
    servicio:
      "Iluminación de seguridad con fuente de alimentación centralizada",
    cable: "RZ1-K (AS+)",
  },
  {
    servicio: "Alumbrado de emergencia con unidades autoenergizadas",
    cable: "RZ1-K",
  },
  {
    servicio: "Otras cargas alimentadas por el sistema de emergencia",
    cable: "RZ1-K",
  },
] as const;

/** Tabla N°8.3 — características mínimas de operación de la iluminación de emergencia (10.5). */
export const TABLA_8_3 = {
  evacuacion: {
    iluminanciaLux: 1, // a nivel de suelo, zona central de vía de 2 m (nota 1 y 2)
    iluminanciaLuxAsistencialEducacional: 5,
    razonImaxImin: 40,
    autonomiaMin: 60,
    autonomiaMinMasDe5PisosYAsistenciales: 120,
    recuperacion: "50 % de la iluminancia en 5 s y 100 % en 60 s",
    rendimientoColorMin: 40,
  },
  antipanico: {
    iluminanciaLux: 0.5, // sobre local vacío, sin franja periférica de 0,5 m
    razonImaxImin: 40,
    autonomiaMin: 60,
    recuperacion: "50 % en 5 s y 100 % en 60 s",
    rendimientoColorMin: 40,
  },
  trabajosRiesgosos: {
    fraccionIluminacionNormal: 0.1,
    iluminanciaMinLux: 15,
    razonImaxImin: 10,
    recuperacion: "100 % en 0,5 s como máximo",
    rendimientoColorMin: 40,
  },
} as const;

/** 9.2 — hospitalización: 5 lux × 2 h; salas de intervención, UCI, curas, paritorios y urgencias: nivel normal × 2 h. */
export const ILUMINACION_REEMPLAZO_HOSPITALARIA = {
  hospitalizacionLux: 5,
  salasCriticasIgualANormal: true,
  duracionMinH: 2,
} as const;

/** Tabla N°8.4 — límites de deslumbramiento (cd), 10.11. */
export function intensidadMaximaDeslumbramientoCd(
  alturaM: number,
  tipo: "ANTIPANICO" | "TRABAJO_RIESGOSO",
): number {
  const tramos: Array<[number, number, number]> = [
    [2.5, 500, 1000],
    [3.0, 900, 1800],
    [3.5, 1600, 3200],
    [4.0, 2500, 5000],
    [4.5, 3500, 7000],
  ];
  for (const [hasta, antipanico, riesgoso] of tramos) {
    if (alturaM < hasta) return tipo === "ANTIPANICO" ? antipanico : riesgoso;
  }
  return tipo === "ANTIPANICO" ? 5000 : 10000;
}

/** 10.19 — distancia de identificación de una señal: d = s · p (s = 200 interna, 100 externa). */
export function distanciaIdentificacionSenalM(
  alturaPanelM: number,
  iluminacion: "INTERNA" | "EXTERNA",
): number {
  return (iluminacion === "INTERNA" ? 200 : 100) * alturaPanelM;
}

/** Puntos donde 10.7 exige iluminación de seguridad, con su tipo y distancia máxima (m). */
export const PUNTOS_ILUMINACION_SEGURIDAD = [
  {
    letra: "a",
    punto: "Equipos de extinción o alarmas de incendio (≤ 2 m)",
    tipo: "evacuación",
  },
  {
    letra: "b",
    punto: "Sobre cada puerta de salida de emergencia",
    tipo: "evacuación",
  },
  {
    letra: "c",
    punto: "Escaleras: cada escalón con iluminación directa (≤ 2 m)",
    tipo: "antipánico",
  },
  {
    letra: "d",
    punto: "Cada cambio de nivel del piso (≤ 2 m)",
    tipo: "evacuación",
  },
  {
    letra: "e",
    punto: "Todo cambio de dirección de la vía de escape",
    tipo: "antipánico",
  },
  {
    letra: "f",
    punto: "Intersección de la vía de escape con corredores laterales",
    tipo: "antipánico",
  },
  {
    letra: "g",
    punto: "Exterior de edificios, en la vecindad de las salidas",
    tipo: "evacuación",
  },
  {
    letra: "h",
    punto: "Caja de empalme, tablero general y tablero de transferencia",
    tipo: "antipánico",
  },
] as const;

export interface DatosRedInerte {
  /** 9.11 a) */
  enchufeP17_2PT_16A_IP67?: boolean;
  /** 9.11 b): distancia máxima desde cualquier punto de la planta a la toma (m). */
  distanciaMaxATomaM?: number;
  potenciaMinKw?: number;
  seccionMm2?: number;
  /** 9.11 e) */
  resistenciaFuegoLosaRF?: number;
}

export interface DatosEmergencia {
  destino: DestinoEmergencia;
  pisos?: number;
  vehiculos?: number;
  /** ¿El proyecto declara sistema de emergencia? */
  tieneSistema?: boolean;
  grupo?: GrupoEmergencia;
  fuente?:
    | "BATERIAS"
    | "GRUPO_ELECTROGENO"
    | "UPS"
    | "EMPALME_SEPARADO"
    | "AUTOENERGIZADA";
  autonomiaMin?: number;
  tensionBateriaFraccion?: number;
  bateriaEstacionaria?: boolean;
  combustibleGrupoMin?: number;
  transferenciaAutomatica?: boolean;
  placaEnEmpalmeYTableroGeneral?: boolean;
  botoneraRemotaEnConserjeria?: boolean;
  periodoPruebasMeses?: number;
  registroPruebas?: boolean;
  circuitosAlumbradoIndependientes?: boolean;
  cableTipoCorrecto?: boolean;
  redInerte?: DatosRedInerte;
}

const P = "RIC N°08";

export function verificarEmergenciaRIC08(d: DatosEmergencia): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];
  const req = exigeSistemaEmergencia(d.destino, {
    pisos: d.pisos,
    vehiculos: d.vehiculos,
  });
  out.push(
    hz(
      "N08-6.1",
      P,
      req.numeral,
      "bloqueante",
      "El destino exige un sistema de emergencia (iluminación, fuerza o ambos)",
      req.exige === false
        ? null
        : req.exige === undefined
          ? undefined
          : d.tieneSistema,
      req.exige === false
        ? "El destino declarado no figura entre los que exige el 6.1."
        : req.exige === undefined
          ? "Falta declarar pisos o cantidad de vehículos."
          : d.tieneSistema === undefined
            ? "No se declaró el sistema."
            : d.tieneSistema
              ? "Sistema declarado."
              : "Falta el sistema de emergencia.",
    ),
  );
  if (req.exige === false || d.tieneSistema === false) return out;

  if (d.fuente === "BATERIAS" || d.fuente === "UPS") {
    const min = autonomiaBateriaMinimaMin(d.pisos ?? 0);
    out.push(
      hz(
        "N08-8.7.1c",
        P,
        "8.7.1 c)",
        "bloqueante",
        `Baterías: autonomía ≥ ${min} min a plena carga con tensión ≥ 85 % de la nominal`,
        d.autonomiaMin === undefined || d.tensionBateriaFraccion === undefined
          ? undefined
          : d.autonomiaMin >= min &&
              d.tensionBateriaFraccion >= TENSION_MIN_BATERIA_FRACCION,
        `Autonomía ${mostrar(d.autonomiaMin, "min")} · tensión ${d.tensionBateriaFraccion === undefined ? "—" : `${(d.tensionBateriaFraccion * 100).toFixed(1)} %`}.`,
      ),
    );
    out.push(
      hz(
        "N08-8.7.1",
        P,
        "8.7.1",
        "bloqueante",
        "Acumuladores de tipo estacionario (no baterías de vehículos)",
        d.bateriaEstacionaria,
        d.bateriaEstacionaria === undefined
          ? "No declarado."
          : d.bateriaEstacionaria
            ? "Declarado."
            : "No se permiten baterías de vehículos.",
      ),
    );
  }
  if (d.fuente === "AUTOENERGIZADA") {
    const min = autonomiaAutoenergizadaMinimaMin(d.destino, d.pisos ?? 0);
    out.push(
      hz(
        "N08-8.10.2",
        P,
        "8.10.2",
        "bloqueante",
        `Unidades autoenergizadas: ≥ ${min} min con ≥ 87,5 % de la tensión nominal`,
        d.autonomiaMin === undefined || d.tensionBateriaFraccion === undefined
          ? undefined
          : d.autonomiaMin >= min &&
              d.tensionBateriaFraccion >= TENSION_MIN_AUTOENERGIZADA_FRACCION,
        `Autonomía ${mostrar(d.autonomiaMin, "min")}.`,
      ),
    );
  }
  if (d.fuente === "GRUPO_ELECTROGENO") {
    out.push(
      hz(
        "N08-8.8.2",
        P,
        "8.8.2",
        "bloqueante",
        "Grupo motor-generador: combustible para ≥ 120 min a plena carga",
        mayorOIgual(d.combustibleGrupoMin, AUTONOMIA_COMBUSTIBLE_GRUPO_MIN),
        `Declarado ${mostrar(d.combustibleGrupoMin, "min")}.`,
      ),
    );
  }
  if (d.grupo === 1 || d.grupo === 2) {
    out.push(
      hz(
        "N08-8.8.1",
        P,
        "8.8.1",
        "bloqueante",
        "Grupos 1 y 2: transferencia automática (el grupo 0 puede ser manual)",
        d.transferenciaAutomatica,
        d.transferenciaAutomatica === undefined
          ? "No declarado."
          : d.transferenciaAutomatica
            ? "Declarada."
            : "Falta transferencia automática.",
      ),
    );
  }
  out.push(
    hz(
      "N08-6.7",
      P,
      "6.7",
      "bloqueante",
      "Placa visible en el empalme y el tablero general que indique el sistema de emergencia y cómo desconectarlo",
      d.placaEnEmpalmeYTableroGeneral,
      d.placaEnEmpalmeYTableroGeneral === undefined
        ? "No declarada."
        : d.placaEnEmpalmeYTableroGeneral
          ? "Declarada."
          : "Falta la placa.",
    ),
  );
  if ((d.pisos ?? 0) > 5) {
    out.push(
      hz(
        "N08-6.8",
        P,
        "6.8 · RIC N°02 6.7.5",
        "bloqueante",
        "Más de 5 pisos: control a distancia con botonera en recepción/conserjería del primer piso, para bomberos",
        d.botoneraRemotaEnConserjeria,
        d.botoneraRemotaEnConserjeria === undefined
          ? "No declarada."
          : d.botoneraRemotaEnConserjeria
            ? "Declarada."
            : "Falta la botonera.",
      ),
    );
  }
  out.push(
    hz(
      "N08-6.9",
      P,
      "6.9",
      "bloqueante",
      "Pruebas periódicas del sistema con periodicidad ≤ 1 año (o la del fabricante si es menor)",
      d.periodoPruebasMeses === undefined
        ? undefined
        : d.periodoPruebasMeses <= PERIODO_MAX_PRUEBAS_MESES,
      `Periodicidad declarada ${mostrar(d.periodoPruebasMeses, "meses")}.`,
    ),
  );
  out.push(
    hz(
      "N08-6.10",
      P,
      "6.10",
      "advertencia",
      "Registro escrito de las pruebas periódicas, disponible para la Superintendencia",
      d.registroPruebas,
      d.registroPruebas === undefined
        ? "No declarado."
        : d.registroPruebas
          ? "Declarado."
          : "Falta el registro.",
    ),
  );
  out.push(
    hz(
      "N08-9.6",
      P,
      "9.6 · 9.8",
      "bloqueante",
      "Circuitos de alumbrado de emergencia independientes de los normales y canalizados por separado",
      d.circuitosAlumbradoIndependientes,
      d.circuitosAlumbradoIndependientes === undefined
        ? "No declarado."
        : d.circuitosAlumbradoIndependientes
          ? "Declarado."
          : "Deben ser independientes.",
    ),
  );
  out.push(
    hz(
      "N08-9.5",
      P,
      "9.5 · Tabla 8.1",
      "bloqueante",
      "Cables según Tabla 8.1 (RZ1-K (AS+) para servicios de seguridad; RZ1-K para el resto)",
      d.cableTipoCorrecto,
      d.cableTipoCorrecto === undefined
        ? "No declarado."
        : d.cableTipoCorrecto
          ? "Declarado."
          : "Cable distinto del exigido.",
    ),
  );

  const r = d.redInerte;
  if ((d.pisos ?? 0) >= 5) {
    out.push(
      hz(
        "N08-9.11a",
        P,
        "9.11 a)",
        "bloqueante",
        "Red inerte de bomberos: enchufe P17 (2P+T, 16 A, 220 V, IP 67) en el primer piso",
        r?.enchufeP17_2PT_16A_IP67,
        r
          ? r.enchufeP17_2PT_16A_IP67
            ? "Declarado."
            : "Falta el enchufe P17 IP 67."
          : "Edificio de 5 o más niveles: falta declarar la red inerte.",
      ),
    );
    out.push(
      hz(
        "N08-9.11b",
        P,
        "9.11 b)",
        "bloqueante",
        "Al menos una toma por piso a ≤ 40 m de la salida de emergencia",
        r?.distanciaMaxATomaM === undefined
          ? undefined
          : r.distanciaMaxATomaM <= 40,
        `Distancia declarada ${mostrar(r?.distanciaMaxATomaM, "m")}.`,
      ),
    );
    out.push(
      hz(
        "N08-9.11d",
        P,
        "9.11 d)",
        "bloqueante",
        "Red inerte: capacidad ≥ 5 kW monofásica y conductores ≥ 4 mm²",
        r?.potenciaMinKw === undefined || r.seccionMm2 === undefined
          ? undefined
          : r.potenciaMinKw >= 5 && r.seccionMm2 >= 4,
        `Potencia ${mostrar(r?.potenciaMinKw, "kW")} · sección ${mostrar(r?.seccionMm2, "mm²")}.`,
      ),
    );
    out.push(
      hz(
        "N08-9.11e",
        P,
        "9.11 e)",
        "bloqueante",
        "Canalización de red inerte metálica con losa de resistencia al fuego ≥ RF 90",
        r?.resistenciaFuegoLosaRF === undefined
          ? undefined
          : r.resistenciaFuegoLosaRF >= 90,
        `RF declarado ${mostrar(r?.resistenciaFuegoLosaRF)}.`,
      ),
    );
  }
  out.push(
    hz(
      "N08-10.13",
      P,
      "10.13 · Tabla 8.3",
      "informativa",
      "Iluminancia, uniformidad, autonomía y tiempo de recuperación de la iluminación de seguridad se verifican por medición o ficha certificada",
      undefined,
      "La Tabla 8.3 está degradada en la copia disponible; cotejarla con el pliego oficial impreso y verificar por medición o ficha certificada.",
    ),
  );
  return out;
}

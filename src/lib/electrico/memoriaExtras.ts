/**
 * Datos que la memoria PDF toma de lo DECLARADO por el proyectista: largo del
 * alimentador, protecciones (marca, modelo, Icu, curva) y el cálculo del
 * alimentador con ese largo y la potencia real del cuadro de cargas.
 *
 * Módulo puro. Antes la memoria del flujo guiado no recibía el alimentador
 * ("datos no proporcionados") y el cuadro de alimentadores usaba un largo fijo
 * de 15 m; aquí el largo es obligatorio (si falta, `null`: no se genera).
 */

import type { AlimentadorAnexo184 } from "@/lib/electrico/cuadroAnexo184";
import {
  ElectricalEngine,
  type TableroAuditResult,
  type TipoEdificio,
} from "@/lib/engines/electric";
import { tipoEdificioDeTipo } from "@/lib/electrico/tipoProyecto";
import {
  normalizarProteccion,
  type ProteccionDeclarada,
  type ProteccionGuardada,
} from "@/lib/electrico/protecciones";
import { estimarIccTablero, type EstimacionIcc } from "@/lib/electrico/iccTablero";
import type {
  AlimentadorPdfData,
  ElectricalMemoPayload,
} from "@/lib/services/pdf/generators/ElectricalMemoGenerator";

export interface FilaProteccion {
  id: string;
  esAlumbrado: boolean;
  proteccion: ProteccionGuardada;
}

export type ExtrasMemoria = Pick<
  ElectricalMemoPayload,
  | "alimentadorLargoM"
  | "alimentadorData"
  | "proteccionGeneral"
  | "protecciones"
  | "icc"
  | "alimentadorCondiciones"
>;

/**
 * Tipo de edificio del alimentador (RIC N°03 Tabla 3.1). Manda el tipo de
 * proyecto elegido en el paso «Tipo»; solo si no hay tipo se recurre a la
 * lectura del destino escrito a mano.
 */
export function tipoEdificioDeProyecto(
  tipoProyectoId: string | null | undefined,
  destino: string | undefined,
): TipoEdificio {
  return tipoEdificioDeTipo(tipoProyectoId) ?? tipoEdificioDesdeDestino(destino);
}

/**
 * Lectura aproximada del destino escrito en «Datos». Es el respaldo de un
 * proyecto sin tipo elegido: no la uses cuando exista `tipoProyectoId`.
 */
export function tipoEdificioDesdeDestino(
  destino: string | undefined,
): TipoEdificio {
  const d = (destino ?? "").toLowerCase();
  if (/vivienda|habitaci|casa|depart/.test(d)) return "VIVIENDA";
  if (/industri|bodega|taller/.test(d)) return "INDUSTRIAL";
  if (/reuni|concurrencia|culto|escuela|colegio/.test(d))
    return "LUGAR_REUNION";
  return "COMERCIO";
}

const TIPOS_FUERZA = new Set([
  "FUERZA",
  "CLIMATIZACION",
  "INDUSTRIAL",
  "IRVE",
  "EMERGENCIA",
]);

/** Condiciones del alimentador (RIC N°04) con que se calcula. */
export interface CondicionesAlimentadorCalculo {
  temperaturaAmbC: number;
  numCondDucto: number;
  /** false = no se declararon y se usaron los valores de partida. */
  declaradas: boolean;
}

/**
 * Cálculo del alimentador con el largo declarado y la potencia real del cuadro
 * de cargas. `null` si falta el largo (no se calcula con un largo supuesto).
 */
export function calcularAlimentadorDeclarado(entrada: {
  audit: TableroAuditResult;
  largoAlimentadorM: number | null;
  tipoEdificio: TipoEdificio;
  condiciones?: CondicionesAlimentadorCalculo;
}): {
  alimentadorData: AlimentadorPdfData;
  condiciones: CondicionesAlimentadorCalculo;
  fases: 1 | 3;
} | null {
  const { audit, largoAlimentadorM } = entrada;
  if (!(typeof largoAlimentadorM === "number" && largoAlimentadorM > 0)) {
    return null;
  }
  const t = audit.computedTablero;
  const fases: 1 | 3 = t.phases === 3 ? 3 : 1;
  const potenciaFuerzaW = t.circuits
    .filter((c) => TIPOS_FUERZA.has(c.type))
    .reduce((a, c) => a + c.powerWatts, 0);
  const condiciones = entrada.condiciones ?? {
    temperaturaAmbC: 25,
    numCondDucto: fases === 3 ? 3 : 2,
    declaradas: false,
  };
  const calculo = ElectricalEngine.calculateFeeder({
    tipoEdificio: entrada.tipoEdificio,
    potenciaTotalW: audit.potenciaTotalWatts,
    potenciaFuerzaW,
    longitudM: largoAlimentadorM,
    fases,
    temperaturaAmbC: condiciones.temperaturaAmbC,
    numCondDucto: condiciones.numCondDucto,
  });
  return {
    alimentadorData: {
      ...calculo,
      tipoEdificio: entrada.tipoEdificio,
      potenciaTotalW: audit.potenciaTotalWatts,
      fases,
    },
    condiciones,
    fases,
  };
}

/** Icc estimada en el tablero con lo declarado; sin Icc de empalme queda «por declarar». */
export function iccDelProyecto(entrada: {
  audit: TableroAuditResult | null;
  largoAlimentadorM: number | null;
  tipoEdificio: TipoEdificio;
  condiciones?: CondicionesAlimentadorCalculo;
  iccEmpalmeKA: number | null;
}): EstimacionIcc {
  const fases: 1 | 3 = entrada.audit?.computedTablero.phases === 3 ? 3 : 1;
  const alim = entrada.audit
    ? calcularAlimentadorDeclarado({ ...entrada, audit: entrada.audit })
    : null;
  return estimarIccTablero({
    iccEmpalmeKA: entrada.iccEmpalmeKA,
    alimentadorSeccionMm2: alim?.alimentadorData.seccionMm2 ?? null,
    alimentadorLargoM: entrada.largoAlimentadorM,
    fases,
  });
}

/**
 * Extras de la memoria. Devuelve `null` si falta el largo del alimentador:
 * la memoria no se genera sin él.
 */
export function extrasMemoria(entrada: {
  audit: TableroAuditResult;
  largoAlimentadorM: number | null;
  tipoEdificio: TipoEdificio;
  filas: readonly FilaProteccion[];
  proteccionGeneral?: ProteccionGuardada;
  /** Icc del empalme que informa la distribuidora (kA); null = sin declarar. */
  iccEmpalmeKA?: number | null;
  /** Condiciones del alimentador; sin ellas, 25 °C y 2/3 conductores (se rotula). */
  condiciones?: CondicionesAlimentadorCalculo;
}): ExtrasMemoria | null {
  const alim = calcularAlimentadorDeclarado(entrada);
  if (alim === null || entrada.largoAlimentadorM === null) return null;
  const protecciones: Record<string, ProteccionDeclarada> = {};
  for (const f of entrada.filas) {
    protecciones[f.id] = normalizarProteccion(f.proteccion, f.esAlumbrado);
  }
  return {
    alimentadorLargoM: entrada.largoAlimentadorM,
    alimentadorData: alim.alimentadorData,
    proteccionGeneral: normalizarProteccion(entrada.proteccionGeneral, false),
    protecciones,
    alimentadorCondiciones: alim.condiciones,
    icc: estimarIccTablero({
      iccEmpalmeKA: entrada.iccEmpalmeKA ?? null,
      alimentadorSeccionMm2: alim.alimentadorData.seccionMm2,
      alimentadorLargoM: entrada.largoAlimentadorM,
      fases: alim.fases,
    }),
  };
}

/**
 * Alimentador en la forma que pide la figura 18.4.5 del Anexo 18.4. Lo que el
 * cálculo no entrega (nombre, tramo, aislación o canalización declarados) se
 * deja sin valor para que el cuadro lo muestre como «Por declarar».
 */
export function alimentadorAnexo184(entrada: {
  audit: TableroAuditResult;
  largoAlimentadorM: number | null;
  tipoEdificio: TipoEdificio;
  condiciones?: CondicionesAlimentadorCalculo;
  /** Designación del tablero de destino, si se declaró. */
  tableroDestino?: string;
}): AlimentadorAnexo184 | undefined {
  const alim = calcularAlimentadorDeclarado(entrada);
  if (alim === null || entrada.largoAlimentadorM === null) return undefined;
  const a = alim.alimentadorData;
  return {
    desde: "Empalme",
    ...(entrada.tableroDestino?.trim()
      ? { hasta: entrada.tableroDestino.trim() }
      : {}),
    seccionFaseMm2: a.seccionMm2,
    seccionNeutroMm2: a.seccionMm2,
    ...(a.seccionPEMm2 !== undefined ? { seccionPEMm2: a.seccionPEMm2 } : {}),
    tipoAislacion: a.conductorTipo,
    largoM: entrada.largoAlimentadorM,
    potenciaKw: a.potenciaDemandadaW / 1000,
    proteccionA: a.disyuntorAmp,
    caidaV: (a.voltageDropPct / 100) * (alim.fases === 3 ? 380 : 220),
    ...(a.ductoNominalMm != null ? { ducto: `Ø ${a.ductoNominalMm} mm` } : {}),
  };
}

/**
 * Datos que la memoria PDF toma de lo DECLARADO por el proyectista: largo del
 * alimentador, protecciones (marca, modelo, Icu, curva) y el cálculo del
 * alimentador con ese largo y la potencia real del cuadro de cargas.
 *
 * Módulo puro. Antes la memoria del flujo guiado no recibía el alimentador
 * ("datos no proporcionados") y el cuadro de alimentadores usaba un largo fijo
 * de 15 m; aquí el largo es obligatorio (si falta, `null`: no se genera).
 */

import {
  ElectricalEngine,
  type TableroAuditResult,
  type TipoEdificio,
} from "@/lib/engines/electric";
import {
  normalizarProteccion,
  type ProteccionDeclarada,
  type ProteccionGuardada,
} from "@/lib/electrico/protecciones";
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
  "alimentadorLargoM" | "alimentadorData" | "proteccionGeneral" | "protecciones"
>;

/** Tipo de edificio del alimentador a partir del destino escrito en «Datos». */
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
}): ExtrasMemoria | null {
  const { audit, largoAlimentadorM } = entrada;
  if (!(typeof largoAlimentadorM === "number" && largoAlimentadorM > 0)) {
    return null;
  }
  const t = audit.computedTablero;
  const fases: 1 | 3 = t.phases === 3 ? 3 : 1;
  const potenciaFuerzaW = t.circuits
    .filter((c) => TIPOS_FUERZA.has(c.type))
    .reduce((a, c) => a + c.powerWatts, 0);
  const calculo = ElectricalEngine.calculateFeeder({
    tipoEdificio: entrada.tipoEdificio,
    potenciaTotalW: audit.potenciaTotalWatts,
    potenciaFuerzaW,
    longitudM: largoAlimentadorM,
    fases,
    temperaturaAmbC: 25,
    numCondDucto: fases === 3 ? 3 : 2,
  });
  const alimentadorData: AlimentadorPdfData = {
    ...calculo,
    tipoEdificio: entrada.tipoEdificio,
    potenciaTotalW: audit.potenciaTotalWatts,
    fases,
  };
  const protecciones: Record<string, ProteccionDeclarada> = {};
  for (const f of entrada.filas) {
    protecciones[f.id] = normalizarProteccion(f.proteccion, f.esAlumbrado);
  }
  return {
    alimentadorLargoM: largoAlimentadorM,
    alimentadorData,
    proteccionGeneral: normalizarProteccion(entrada.proteccionGeneral, false),
    protecciones,
  };
}

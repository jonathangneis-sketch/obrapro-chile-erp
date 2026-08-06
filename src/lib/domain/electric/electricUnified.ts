/**
 * electricUnified — Motor Unificado de la Planilla Eléctrica SEC (Fase 2).
 *
 * Orquesta el motor ya existente y probado (`ElectricalEngine` en
 * `@/lib/engines/electric`) contra los tipos de la Planilla SEC
 * (`secPlanillaTypes.ts`), que en Fase 1 quedaron con `auditResult: null`
 * y campos calculados en 0 — este archivo es el que los llena de verdad.
 *
 * No introduce normativa nueva: solo traduce `TableroSEC`/`CircuitoSEC`/
 * `AlimentadorSEC` al formato de entrada del motor y copia sus resultados
 * de vuelta. Fuera de este archivo (deliberadamente, ver
 * docs/ARQUITECTURA_PLANILLA_ELECTRICA_SEC.md Fase 3): tierra (no existe
 * motor de cálculo de resistencia de puesta a tierra todavía — solo el
 * contenedor de datos), cortocircuito, IRVE, Solar FV.
 *
 * Funciones puras — sin side effects, sin Firestore. La UI/store decide
 * cuándo llamarlas y qué hacer con el resultado.
 */

import {
  ElectricalEngine,
  type RICTableroInput,
  type RICCircuitInput,
  type AlimentadorInput,
  type TipoEdificio,
} from "@/lib/engines/electric";
import { CANALIZACIONES_RIC } from "@/lib/data/electricData";
import type {
  TableroSEC,
  CircuitoSEC,
  AlimentadorSEC,
  PlanillaElectricaSEC,
} from "./secPlanillaTypes";

function circuitoSECaRICInput(c: CircuitoSEC): RICCircuitInput {
  return {
    id: c.id,
    name: c.nombre,
    powerWatts: c.potenciaWatts,
    lengthMeters: c.longitudTrayectoM,
    cantidadCentros: c.cantidadCentros,
    type: c.tipoCircuito,
    location: c.ubicacion,
    phases: c.fases,
  };
}

function labelCanalizacion(canalizacionId: string): string {
  return (
    CANALIZACIONES_RIC.find((c) => c.id === canalizacionId)?.diametroNominal ??
    canalizacionId
  );
}

/**
 * Audita un tablero completo: corre `ElectricalEngine.auditTablero` sobre
 * sus circuitos y devuelve una COPIA del tablero con todos los campos
 * calculados poblados (antes en 0/null desde la fábrica de Fase 1).
 *
 * Sin circuitos → devuelve el tablero tal cual (nada que auditar todavía;
 * evita que el motor reciba un tablero vacío, caso no contemplado por
 * `auditTablero`).
 */
export function auditarTablero(tablero: TableroSEC): TableroSEC {
  if (tablero.circuitos.length === 0) return tablero;

  const input: RICTableroInput = {
    id: tablero.id,
    name: tablero.nombre,
    phases: tablero.fases,
    circuits: tablero.circuitos.map(circuitoSECaRICInput),
  };
  const result = ElectricalEngine.auditTablero(input);

  const circuitosActualizados: CircuitoSEC[] = tablero.circuitos.map((c) => {
    const computed = result.computedTablero.circuits.find((cc) => cc.id === c.id);
    const audit = result.circuitResults.find((cr) => cr.circuitId === c.id);
    if (!computed || !audit) return { ...c, auditResult: null };

    return {
      ...c,
      seccionConductorMm2: computed.sectionMm2,
      tipoConductor: computed.conductorTipo,
      disyuntorAmp: computed.disyuntorAmp,
      canalizacionId: computed.canalizacionId,
      diametroDuctoNominal: labelCanalizacion(computed.canalizacionId),
      ocupacionDuctoPct: audit.ocupacionDuctoPct,
      conductorTierraMm2: audit.groundWireMm2,
      caidaTensionPct: audit.voltageDropPercent,
      caidaTensionCumple: audit.isValid,
      auditResult: audit,
    };
  });

  return {
    ...tablero,
    circuitos: circuitosActualizados,
    potenciaTotalWatts: result.potenciaTotalWatts,
    potenciaDemandadaWatts: result.potenciaDemandadaWatts,
    corrienteDisenoAmp: result.corrienteTotalAmp,
    disyuntorGeneralAmp: result.computedTablero.disyuntorGeneralAmp,
    auditResult: result,
  };
}

/**
 * Audita un alimentador: corre `ElectricalEngine.calculateFeeder` y
 * devuelve una copia con los campos calculados poblados.
 *
 * `tipoEdificio` viene del header de la planilla (no del alimentador — es
 * un dato de la instalación completa, no por alimentador individual).
 *
 * `factorTemperatura`/`factorAgrupamiento` quedan sin tocar: el motor los
 * usa internamente en `calculateFeeder` pero `AlimentadorResult` no los
 * expone por separado — no se inventan acá, hay que exponerlos en
 * `electric.ts` primero si se necesitan en la UI. Mismo criterio con
 * `canalizacionTipo`: el motor no selecciona un ducto específico para
 * alimentadores (solo para circuitos terminales), así que queda vacío.
 */
export function auditarAlimentador(
  alimentador: AlimentadorSEC,
  tipoEdificio: TipoEdificio,
): AlimentadorSEC {
  const input: AlimentadorInput = {
    tipoEdificio,
    potenciaTotalW: alimentador.potenciaTotalW,
    longitudM: alimentador.longitudM,
    fases: alimentador.fases,
    temperaturaAmbC: alimentador.temperaturaAmbC,
    numCondDucto: alimentador.numCondDucto,
  };
  const result = ElectricalEngine.calculateFeeder(input);

  return {
    ...alimentador,
    factorDemanda: result.factorDemanda,
    potenciaDemandadaW: result.potenciaDemandadaW,
    corrienteDisenoAmp: result.corrienteA,
    seccionConductorMm2: result.seccionMm2,
    tipoConductor: result.conductorTipo,
    disyuntorAmp: result.disyuntorAmp,
    caidaTensionPct: result.voltageDropPct,
    caidaTensionCumple: result.cumpleVDrop,
    izCorregidaA: result.izCorregidaA,
    auditResult: result,
  };
}

/**
 * Audita la planilla completa: todos los tableros, todos los alimentadores,
 * y recalcula `header.potenciaInstaladaKw`/`potenciaDemandadaKw` como la
 * suma de los tableros (no de los alimentadores — un alimentador puede
 * alimentar más de un tablero aguas abajo; sumar alimentadores duplicaría
 * potencia. La fuente de verdad de potencia instalada es siempre el
 * conjunto de tableros/circuitos terminales).
 */
export function auditarPlanillaCompleta(
  planilla: PlanillaElectricaSEC,
): PlanillaElectricaSEC {
  const tableros = planilla.tableros.map(auditarTablero);
  const alimentadores = planilla.alimentadores.map((a) =>
    auditarAlimentador(a, planilla.header.tipoEdificio),
  );

  const potenciaInstaladaKw =
    tableros.reduce((sum, t) => sum + t.potenciaTotalWatts, 0) / 1000;
  const potenciaDemandadaKw =
    tableros.reduce((sum, t) => sum + t.potenciaDemandadaWatts, 0) / 1000;

  return {
    ...planilla,
    tableros,
    alimentadores,
    header: {
      ...planilla.header,
      potenciaInstaladaKw,
      potenciaDemandadaKw,
    },
  };
}

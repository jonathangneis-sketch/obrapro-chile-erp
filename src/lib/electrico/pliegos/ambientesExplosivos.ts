/**
 * RIC N°12 — Instalaciones en ambientes explosivos (Res. Ex. SEC N°33.877/2020).
 * El pliego se apoya en la serie UNE-EN 60079 para la clasificación y la
 * selección fina del equipo; aquí se codifica lo que el propio pliego fija.
 */

import { crearHallazgo as hz, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export type ZonaExplosiva = 0 | 1 | 2 | 20 | 21 | 22;

/** Modos de protección por zona (secciones 5.1–5.3). Cada nivel incluye los del anterior. */
const MODOS_ZONA_0_20 = ["ia", "ma", "ta", "doble modo UNE-EN 60079-26", "sa"] as const;
const MODOS_ZONA_1_21_ADICIONALES = ["d", "pb", "pv", "pD", "q", "o", "e", "m", "mb", "ib", "tb", "sb"] as const;
const MODOS_ZONA_2_22_ADICIONALES = ["nA", "nL", "nC", "ic", "pc", "tc", "sc"] as const;

export function modosProteccionPermitidos(zona: ZonaExplosiva): string[] {
  const z0 = [...MODOS_ZONA_0_20];
  const z1 = [...z0, ...MODOS_ZONA_1_21_ADICIONALES];
  const z2 = [...z1, ...MODOS_ZONA_2_22_ADICIONALES];
  if (zona === 0 || zona === 20) return z0;
  if (zona === 1 || zona === 21) return z1;
  return z2;
}

export function modoPermitidoEnZona(modo: string, zona: ZonaExplosiva): boolean {
  return modosProteccionPermitidos(zona).includes(modo);
}

/** Grupo de la sustancia (7.1): II gases/vapores/nieblas, III polvo. */
export function grupoDeZona(zona: ZonaExplosiva): "II" | "III" {
  return zona >= 20 ? "III" : "II";
}

/** 12.2.2.4.10 — categoría de equipo exigida por zona. */
export function categoriaEquipoMinima(zona: ZonaExplosiva): 1 | 2 | 3 {
  if (zona === 0 || zona === 20) return 1;
  if (zona === 1 || zona === 21) return 2;
  return 3;
}

/** 11.1.5 / 12.3.3 — la ampacidad se reduce 15 % respecto de una instalación convencional. */
export const REDUCCION_AMPACIDAD_EXPLOSIVO = 0.15;
export function ampacidadAdmisibleExplosivoA(ampacidadConvencionalA: number): number {
  return ampacidadConvencionalA * (1 - REDUCCION_AMPACIDAD_EXPLOSIVO);
}

export const TENSION_MIN_CABLE_V = { u0: 450, u: 750 } as const; // 11.1.2 / 11.2.2
export const TEMPERATURA_AMBIENTE_ESTANDAR_C = { min: -20, max: 40 } as const; // 9.2.1.3
export const LONGITUD_MAX_CABLE_MOVIL_M = 30; // 11.2.2
export const SECCION_MIN_CABLE_MOVIL_MM2 = 1.5; // 11.2.2
export const LONGITUD_MIN_PROTECCION_CABLE_M = 5; // 11.1.5 / 12.3.4
export const DISTANCIA_MAX_TIERRA_TUBO_FLEXIBLE_M = 10; // 11.3.4
export const DISTANCIA_SELLO_A_ENVOLVENTE_MM = 50; // 11.3.5
export const PRESION_TUBO_SELLO_MPA = 3; // 11.3.2 (1 minuto)
export const SECCION_CABLE_CAMION_CISTERNA_MM2 = 16; // 12.8.2.2

/** Anexo 12.2 — lugares que se consideran zona con riesgo de explosión salvo justificación en contrario. */
export const LUGARES_GRUPO_II_ANEXO_12_2 = [
  "Trasvasije de líquidos volátiles inflamables",
  "Garajes y talleres de reparación de vehículos (se excluyen garajes privados de 5 vehículos o menos)",
  "Cabinas de pintura con pulverización y disolventes",
  "Secaderos de material con disolventes inflamables",
  "Extracción de grasas y aceites con disolventes inflamables",
  "Locales con depósitos abiertos de líquidos inflamables",
  "Lavanderías y tintorerías con líquidos inflamables",
  "Salas de gasógenos",
  "Instalaciones que producen, manipulan, almacenan o consumen gases inflamables",
  "Salas de bombas y compresores de líquidos y gases inflamables",
  "Refrigeradores y congeladores con materias inflamables en recipientes abiertos o con cierres poco consistentes",
] as const;

/** ¿Un garaje o taller debe clasificarse? Anexo 12.2: garaje privado de 5 vehículos o menos queda excluido. */
export function garajeRequiereClasificacion(p: { vehiculos: number; privado: boolean; taller?: boolean }): boolean {
  if (p.taller) return true;
  return !(p.privado && p.vehiculos <= 5);
}

/** Clasificación típica de surtidores e islas de combustible (12.2.2.4). */
export const ZONAS_ISLA_COMBUSTIBLE = {
  interiorSurtidor: 1, // 12.2.2.4.3
  envolventeExteriorSurtidor: 2, // 12.2.2.4.4
  interiorTanque: 0, // 12.2.2.4.7 a)
  interiorArquetaTapaSeguridad: 0, // 12.2.2.4.7 b)
  sobreArquetaRadioZona1M: 1,
  sobreArquetaRadioZona2M: 2,
  ventéoRadioZona1M: 1,
  ventéoRadioZona2M: 2,
  gasolina: { grupo: "IIA", claseTemperatura: "T3", temperaturaSuperficialMaxC: 200, temperaturaIgnicionC: 280 },
} as const;

/** 12.2.2.4.6 — barreras de vapor de surtidores. */
export const BARRERAS_VAPOR = {
  tipo1: { ip: 66, presionPruebaBar: 1.5, duracionPruebaS: 60 },
  tipo2: { ip: 54, separacionMinMm: 15, barrerasEnSerie: 2 },
} as const;

export interface DatosAmbienteExplosivo {
  /** Clasificación de áreas realizada (7.4) */
  clasificacionAreas?: { listaSustancias?: boolean; fuentesEscape?: boolean; planoZonas?: boolean };
  instaladorAutorizadoEspecializado?: boolean;
  zonas?: Array<{
    nombre: string;
    zona: ZonaExplosiva;
    modoProteccionEquipos?: string;
    categoriaEquipo?: 1 | 2 | 3;
    marcadoParaPolvo?: boolean;
  }>;
  /** 8.3.3 */
  detectorArcoEnTodosLosCircuitos?: boolean;
  /** 11.1.2 */
  cablesAlMenos450_750V?: boolean;
  /** 11.1.5 */
  ampacidadReducida15?: boolean;
  proteccionCablesDesde5m?: boolean;
  /** 11.1.6 / 12.4.5 */
  sellosEnTransiciones?: boolean;
  /** 11.2.2 */
  cableMovil?: { longitudM: number; seccionMm2: number };
  temperaturaAmbienteMinC?: number;
  temperaturaAmbienteMaxC?: number;
  equipoMarcadoRangoTemperatura?: boolean;
  /** 12.7.3 */
  diferencial30mAEnFuerza?: boolean;
  /** 8.4.1 */
  documentacion?: { clasificacion?: boolean; adecuacionModos?: boolean; instrucciones?: boolean; condicionesEspeciales?: boolean };
}

const P = "RIC N°12";

export function verificarAmbienteExplosivoRIC12(d: DatosAmbienteExplosivo): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];
  const c = d.clasificacionAreas;
  out.push(hz("N12-7.4", P, "7.4", "bloqueante", "Clasificación de áreas con lista de sustancias, fuentes de escape y plano de zonas",
    c === undefined ? undefined : !!(c.listaSustancias && c.fuentesEscape && c.planoZonas),
    c === undefined ? "No declarada." : `Sustancias: ${c.listaSustancias ? "sí" : "falta"} · fuentes de escape: ${c.fuentesEscape ? "sí" : "falta"} · plano: ${c.planoZonas ? "sí" : "falta"}.`));
  out.push(hz("N12-6.4", P, "6.4", "bloqueante", "Todos los servicios (clasificación, diseño, montaje, mantención) por instalador autorizado con conocimientos específicos", d.instaladorAutorizadoEspecializado,
    d.instaladorAutorizadoEspecializado === undefined ? "No declarado." : d.instaladorAutorizadoEspecializado ? "Declarado." : "Falta."));

  for (const z of d.zonas ?? []) {
    if (z.modoProteccionEquipos !== undefined) {
      out.push(hz(`N12-5-${z.nombre}`, P, "5.1–5.3", "bloqueante", `${z.nombre}: el modo de protección «${z.modoProteccionEquipos}» es admisible en zona ${z.zona}`,
        modoPermitidoEnZona(z.modoProteccionEquipos, z.zona), `Modos admitidos en zona ${z.zona}: ${modosProteccionPermitidos(z.zona).join(", ")}.`));
    } else {
      out.push(hz(`N12-5-${z.nombre}`, P, "5.1–5.3", "bloqueante", `${z.nombre}: modo de protección de los equipos en zona ${z.zona}`, undefined, "No se declaró el modo de protección."));
    }
    if (z.categoriaEquipo !== undefined) {
      out.push(hz(`N12-12.2.2.4.10-${z.nombre}`, P, "12.2.2.4.10", "bloqueante", `${z.nombre}: equipo de categoría ${categoriaEquipoMinima(z.zona)} o mejor (zona ${z.zona})`,
        z.categoriaEquipo <= categoriaEquipoMinima(z.zona), `Categoría declarada ${z.categoriaEquipo}.`));
    }
    if (grupoDeZona(z.zona) === "III") {
      out.push(hz(`N12-10.3.2-${z.nombre}`, P, "10.3.2", "bloqueante", `${z.nombre}: un equipo certificado para gas no garantiza protección contra polvo; la placa debe indicar uso con polvo`, z.marcadoParaPolvo,
        z.marcadoParaPolvo === undefined ? "No declarado." : z.marcadoParaPolvo ? "Declarado." : "El equipo no está marcado para polvo."));
    }
  }
  out.push(hz("N12-8.3.3", P, "8.3.3", "bloqueante", "Todos los circuitos de equipos en áreas peligrosas protegidos con detector de falla de arco (IEC 62606)", d.detectorArcoEnTodosLosCircuitos,
    d.detectorArcoEnTodosLosCircuitos === undefined ? "No declarado." : d.detectorArcoEnTodosLosCircuitos ? "Declarado." : "Falta el detector de arco."));
  out.push(hz("N12-11.1.2", P, "11.1.2", "bloqueante", "Cables de tensión asignada mínima 450/750 V", d.cablesAlMenos450_750V,
    d.cablesAlMenos450_750V === undefined ? "No declarado." : d.cablesAlMenos450_750V ? "Declarado." : "Cable de menor tensión asignada."));
  out.push(hz("N12-11.1.5", P, "11.1.5 · 12.3.3", "bloqueante", "Intensidad admisible reducida en 15 % respecto de una instalación convencional", d.ampacidadReducida15,
    d.ampacidadReducida15 === undefined ? "No declarado." : d.ampacidadReducida15 ? "Declarado." : "Falta aplicar la reducción del 15 %."));
  out.push(hz("N12-11.1.5b", P, "11.1.5 · 12.3.4", "bloqueante", "Cables de 5 m o más con protección contra sobrecarga y cortocircuito", d.proteccionCablesDesde5m,
    d.proteccionCablesDesde5m === undefined ? "No declarado." : d.proteccionCablesDesde5m ? "Declarado." : "Falta la protección."));
  out.push(hz("N12-11.1.6", P, "11.1.6 · 12.4.5", "bloqueante", "Sellos o medidas que impidan el paso de gases, vapores o líquidos en las transiciones de zona", d.sellosEnTransiciones,
    d.sellosEnTransiciones === undefined ? "No declarado." : d.sellosEnTransiciones ? "Declarado." : "Faltan sellos."));
  if (d.cableMovil) {
    out.push(hz("N12-11.2.2", P, "11.2.2", "bloqueante", "Equipos portátiles/móviles: cable flexible ≥ 1,5 mm², longitud ≤ 30 m, solo lo estrictamente necesario",
      d.cableMovil.seccionMm2 >= SECCION_MIN_CABLE_MOVIL_MM2 && d.cableMovil.longitudM <= LONGITUD_MAX_CABLE_MOVIL_M, `${d.cableMovil.seccionMm2} mm² · ${d.cableMovil.longitudM} m.`));
  }
  if (d.temperaturaAmbienteMinC !== undefined || d.temperaturaAmbienteMaxC !== undefined) {
    const fuera = (d.temperaturaAmbienteMinC ?? 0) < TEMPERATURA_AMBIENTE_ESTANDAR_C.min || (d.temperaturaAmbienteMaxC ?? 0) > TEMPERATURA_AMBIENTE_ESTANDAR_C.max;
    out.push(hz("N12-9.2.1.3", P, "9.2.1.3", "bloqueante", "Ambiente fuera de −20…+40 °C: equipo marcado para el rango correspondiente",
      fuera ? d.equipoMarcadoRangoTemperatura : null, fuera ? `Rango ${mostrar(d.temperaturaAmbienteMinC)}…${mostrar(d.temperaturaAmbienteMaxC)} °C.` : "Dentro del rango estándar."));
  }
  out.push(hz("N12-12.7.3", P, "12.7.3", "advertencia", "Circuitos de fuerza con corte diferencial ≤ 30 mA (islas de combustible)", d.diferencial30mAEnFuerza,
    d.diferencial30mAEnFuerza === undefined ? "No declarado." : d.diferencial30mAEnFuerza ? "Declarado." : "Falta."));
  const doc = d.documentacion;
  out.push(hz("N12-8.4.1", P, "8.4.1", "bloqueante", "Proyecto con clasificación de áreas, adecuación del modo de protección por zona, instrucciones de instalación y condiciones especiales",
    doc === undefined ? undefined : !!(doc.clasificacion && doc.adecuacionModos && doc.instrucciones && doc.condicionesEspeciales),
    doc === undefined ? "No declarada." : `Clasificación ${doc.clasificacion ? "sí" : "falta"} · modos ${doc.adecuacionModos ? "sí" : "falta"} · instrucciones ${doc.instrucciones ? "sí" : "falta"} · condiciones ${doc.condicionesEspeciales ? "sí" : "falta"}.`));
  out.push(hz("N12-60079", P, "7.5.2.4 · 7.5.3.4 · 9.1.1", "informativa", "Reglas de clasificación (UNE-EN 60079-10-1/-10-2) y de diseño (60079-14)", null,
    "El pliego remite a la serie UNE-EN 60079 para delimitar la extensión de cada zona y seleccionar subgrupo y clase de temperatura: no está codificado; verificar con el estudio de clasificación."));
  return out;
}


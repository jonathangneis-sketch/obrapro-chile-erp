/**
 * Anchos de columna normativos para los cuadros del Anexo 18.4 (RIC N°18).
 * Cada figura suma exactamente 720 pt (ancho imprimible en Carta horizontal).
 */
import type { FiguraCuadro } from "@/lib/electrico/cuadroAnexo184";

export const ANCHOS_1841: Record<string, number> = {
  tablero: 45,
  cto: 40,
  port: 40,
  ench: 40,
  otros: 40,
  totalCentros: 60,
  potenciaW: 60,
  fase: 35,
  dif: 65,
  disy: 65,
  cond: 60,
  ducto: 60,
  ubicacion: 110,
};

export const ANCHOS_1842: Record<string, number> = {
  tablero: 40,
  cto: 35,
  cond: 45,
  ducto: 40,
  dif: 45,
  disy: 45,
  term: 45,
  motorN: 40,
  inA: 35,
  fase: 30,
  hp: 37,
  kw: 38,
  directa: 45,
  indirecta: 45,
  totalKw: 45,
  ubicacion: 110,
};

export const ANCHOS_1843: Record<string, number> = {
  tablero: 45,
  cto: 40,
  artefactos: 40,
  ench: 40,
  totalCentros: 60,
  potenciaW: 60,
  fase: 35,
  dif: 65,
  disy: 65,
  cond: 60,
  ducto: 60,
  ubicacion: 150,
};

export const ANCHOS_1845: Record<string, number> = {
  nombre: 60,
  desde: 60,
  hasta: 60,
  faseMm2: 50,
  neutroMm2: 50,
  tpMm2: 50,
  aislacion: 70,
  largo: 50,
  potenciaKw: 60,
  proteccionA: 70,
  vp: 40,
  ducto: 55,
  epc: 45,
};

export function obtenerMapaAnchos(figura: FiguraCuadro): Record<string, number> {
  if (figura === "18.4.2") return ANCHOS_1842;
  if (figura === "18.4.3") return ANCHOS_1843;
  return ANCHOS_1841;
}


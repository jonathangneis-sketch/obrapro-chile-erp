/**
 * Propuesta de red de gas y «completar faltantes» del flujo de Gas.
 *
 * ESTIMATIVO. Parte de los artefactos típicos de la plantilla elegida, con los
 * caudales del catálogo del motor. El largo, el diámetro y los accesorios son
 * valores de partida del producto (los mismos del tramo nuevo de la
 * herramienta), no resultado de un cálculo ni exigencia del DS N°66: el
 * proyectista los confirma con el isométrico. Toda fila queda marcada
 * `propuesta`. Función pura.
 */

import type { GasTramoDomainInput } from "@/lib/domain/gas/types";
import type { GasType } from "@/lib/engines/gas";
import { kwToM3h } from "@/lib/domain/gas/validators";

export interface ArtefactoCatalogo {
  id: string;
  name: string;
  powerKw: number;
  caudalGLP: number;
  caudalGN: number;
}

/** Artefactos típicos por plantilla (ids del catálogo `GAS_ARTIFACTS`). */
export const ARTEFACTOS_POR_PLANTILLA: Readonly<Record<string, readonly string[]>> = {
  "gn-vivienda": ["cocina_4", "calefon_11", "calefactor"],
  "gn-comercio": ["cocina_4"],
  "glp-cilindros-vivienda": ["cocina_4", "calefon_11"],
  "glp-estanque-industrial": ["caldera_mural"],
};

export const LARGO_TRAMO_PARTIDA_M = 5;
export const DIAMETRO_PARTIDA_MM = 13.84;

const FITTINGS_PARTIDA = {
  codos90: 2,
  codos45: 0,
  teesFlujoDirecto: 0,
  teesFlujoDerivado: 1,
  llavesPaso: 1,
};

export function caudalArtefacto(a: ArtefactoCatalogo, gas: GasType): number {
  if (gas === "GLP") return a.caudalGLP;
  if (gas === "GN") return a.caudalGN;
  return Math.round(kwToM3h(a.powerKw, gas) * 100) / 100;
}

function siguienteNodo(tramos: readonly GasTramoDomainInput[]): number {
  const usados = tramos
    .flatMap((t) => [t.desde, t.hasta])
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n > 0);
  return usados.length ? Math.max(...usados) + 1 : 2;
}

/**
 * Tramos que faltan para la plantilla: un tramo desde el medidor (nodo «1») por
 * cada artefacto típico que la red todavía no tenga (se compara por nombre).
 * Nunca toca los tramos existentes.
 */
export function proponerTramosFaltantes(entrada: {
  plantillaId: string | null | undefined;
  gasType: GasType;
  existentes: readonly GasTramoDomainInput[];
  catalogo: readonly ArtefactoCatalogo[];
  nuevoId: () => string;
}): GasTramoDomainInput[] {
  const { plantillaId, gasType, existentes, catalogo, nuevoId } = entrada;
  const ids = (plantillaId && ARTEFACTOS_POR_PLANTILLA[plantillaId]) || [];
  const tiene = new Set(
    existentes.map((t) => (t.artefacto ?? "").trim().toLowerCase()),
  );
  const nuevos: GasTramoDomainInput[] = [];
  let nodo = siguienteNodo(existentes);
  let n = existentes.length;
  for (const id of ids) {
    const art = catalogo.find((a) => a.id === id);
    if (!art || tiene.has(art.name.toLowerCase())) continue;
    n += 1;
    nuevos.push({
      id: nuevoId(),
      nombre: `T-${String(n).padStart(2, "0")} — Medidor → ${art.name}`,
      desde: "1",
      hasta: String(nodo),
      longitudFisicaM: LARGO_TRAMO_PARTIDA_M,
      diametroInteriorMm: DIAMETRO_PARTIDA_MM,
      material: "Cobre Tipo L",
      caudalM3h: caudalArtefacto(art, gasType),
      artefacto: art.name,
      fittings: { ...FITTINGS_PARTIDA },
      propuesta: true,
    });
    nodo += 1;
  }
  return nuevos;
}

export interface ResultadoCompletarGas {
  tramos: GasTramoDomainInput[];
  completados: number;
}

/** Rellena largo, diámetro, material, caudal y nodos vacíos. No pisa lo escrito. */
export function completarFaltantesGas(
  tramos: readonly GasTramoDomainInput[],
  gasType: GasType,
  catalogo: readonly ArtefactoCatalogo[],
): ResultadoCompletarGas {
  let completados = 0;
  let nodo = siguienteNodo(tramos);
  const salida = tramos.map((t) => {
    const s: GasTramoDomainInput = { ...t };
    let toco = false;
    if (!(s.longitudFisicaM > 0)) {
      s.longitudFisicaM = LARGO_TRAMO_PARTIDA_M;
      toco = true;
      completados++;
    }
    if (!(s.diametroInteriorMm > 0)) {
      s.diametroInteriorMm = DIAMETRO_PARTIDA_MM;
      toco = true;
      completados++;
    }
    if (!(s.caudalM3h > 0)) {
      const art = catalogo.find((a) => a.name === s.artefacto);
      if (art) {
        s.caudalM3h = caudalArtefacto(art, gasType);
        toco = true;
        completados++;
      }
    }
    if (!s.desde?.trim() || !s.hasta?.trim()) {
      s.desde = s.desde?.trim() || "1";
      s.hasta = s.hasta?.trim() || String(nodo++);
      toco = true;
      completados++;
    }
    if (toco) s.propuesta = true;
    return s;
  });
  return { tramos: salida, completados };
}

export function confirmarPropuestaGas(
  tramos: readonly GasTramoDomainInput[],
): GasTramoDomainInput[] {
  return tramos.map((t) => {
    if (!t.propuesta) return t;
    const { propuesta: _p, ...resto } = t;
    void _p;
    return resto;
  });
}

export function contarPropuestosGas(
  tramos: readonly GasTramoDomainInput[],
): number {
  return tramos.filter((t) => t.propuesta === true).length;
}

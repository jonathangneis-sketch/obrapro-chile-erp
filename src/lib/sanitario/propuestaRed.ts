/**
 * Propuesta de artefactos para la red de agua potable y «completar faltantes».
 *
 * ESTIMATIVO. Los artefactos típicos por plantilla salen del catálogo del motor
 * (`SANITARY_ARTIFACTS`: UEH y gastos instalados); el largo de cada tramo
 * (200 cm) es el valor de partida de la herramienta, no resultado de cálculo.
 * Solo se proponen plantillas con un conjunto típico claro (vivienda y local);
 * para edificio habitacional y recinto de salud el conjunto depende del
 * proyecto y queda vacío («verificar»). Función pura.
 */

import type { SanitarySegment } from "@/lib/engines/sanitary";

export type RedAgua = "AGUA_FRIA" | "AGUA_CALIENTE";

export interface ArtefactoSanitarioCatalogo {
  id: string;
  name: string;
  qiFria: number;
  qiCaliente: number;
}

/** Artefactos y cantidades típicas (ids del catálogo) por plantilla y red. */
export const ARTEFACTOS_TIPICOS: Readonly<
  Record<string, Readonly<Record<RedAgua, readonly { id: string; cantidad: number }[]>>>
> = {
  "vivienda-unifamiliar": {
    AGUA_FRIA: [
      { id: "wc", cantidad: 1 },
      { id: "lavamanos", cantidad: 1 },
      { id: "ducha", cantidad: 1 },
      { id: "lavaplatos", cantidad: 1 },
      { id: "lavadora", cantidad: 1 },
    ],
    AGUA_CALIENTE: [
      { id: "lavamanos", cantidad: 1 },
      { id: "ducha", cantidad: 1 },
      { id: "lavaplatos", cantidad: 1 },
    ],
  },
  "local-comercial": {
    AGUA_FRIA: [
      { id: "wc", cantidad: 2 },
      { id: "lavamanos", cantidad: 2 },
    ],
    AGUA_CALIENTE: [{ id: "lavamanos", cantidad: 2 }],
  },
};

export const LARGO_TRAMO_PARTIDA_CM = 200;
export const MATERIAL_PARTIDA = "PVC";

/**
 * Tramos que faltan para la plantilla en la red indicada: uno por artefacto
 * típico que la red aún no tenga (se compara por id de artefacto). Nunca toca
 * los tramos existentes ni propone artefactos sin gasto en esa red.
 */
export function proponerSegmentosFaltantes(entrada: {
  plantillaId: string | null | undefined;
  red: RedAgua;
  existentes: readonly SanitarySegment[];
  catalogo: readonly ArtefactoSanitarioCatalogo[];
  nuevoId: () => string;
}): SanitarySegment[] {
  const { plantillaId, red, existentes, catalogo, nuevoId } = entrada;
  const tipicos = (plantillaId && ARTEFACTOS_TIPICOS[plantillaId]?.[red]) || [];
  const tiene = new Set(existentes.map((s) => s.artefactoId));
  const nuevos: SanitarySegment[] = [];
  let n = existentes.length;
  for (const t of tipicos) {
    const art = catalogo.find((a) => a.id === t.id);
    if (!art || tiene.has(art.id)) continue;
    const qi = red === "AGUA_FRIA" ? art.qiFria : art.qiCaliente;
    if (!(qi > 0)) continue;
    n += 1;
    nuevos.push({
      id: nuevoId(),
      tramo: `T-${String(n).padStart(2, "0")}`,
      artefactoId: art.id,
      cantidad: t.cantidad,
      longitudCm: LARGO_TRAMO_PARTIDA_CM,
      material: MATERIAL_PARTIDA,
      propuesta: true,
    });
  }
  return nuevos;
}

export interface ResultadoCompletarSanitario {
  segmentos: SanitarySegment[];
  completados: number;
}

/** Rellena nombre de tramo, cantidad, largo y material vacíos. No pisa lo escrito. */
export function completarFaltantesSanitario(
  segmentos: readonly SanitarySegment[],
): ResultadoCompletarSanitario {
  let completados = 0;
  const salida = segmentos.map((s, i) => {
    const r: SanitarySegment = { ...s };
    let toco = false;
    if (!r.tramo?.trim()) {
      r.tramo = `T-${String(i + 1).padStart(2, "0")}`;
      toco = true;
      completados++;
    }
    if (!(r.cantidad >= 1)) {
      r.cantidad = 1;
      toco = true;
      completados++;
    }
    if (!(r.longitudCm > 0)) {
      r.longitudCm = LARGO_TRAMO_PARTIDA_CM;
      toco = true;
      completados++;
    }
    if (!r.material?.trim()) {
      r.material = MATERIAL_PARTIDA;
      toco = true;
      completados++;
    }
    if (toco) r.propuesta = true;
    return r;
  });
  return { segmentos: salida, completados };
}

export function confirmarPropuestaSanitario(
  segmentos: readonly SanitarySegment[],
): SanitarySegment[] {
  return segmentos.map((s) => {
    if (!s.propuesta) return s;
    const { propuesta: _p, ...resto } = s;
    void _p;
    return resto;
  });
}

export function contarPropuestosSanitario(
  segmentos: readonly SanitarySegment[],
): number {
  return segmentos.filter((s) => s.propuesta === true).length;
}

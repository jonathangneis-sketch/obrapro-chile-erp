/**
 * Datos que alimentan la Revisión RIDAA del flujo guiado, leídos del estado
 * guardado de la herramienta (`herramientas/sanitario-proyecto`). Una sola
 * lectura para que la Revisión evalúe lo que el proyectista ingresó, no una
 * lista vacía. Función pura; sin datos devuelve todo vacío y `hayRed: false`
 * (la pantalla lo dice en vez de inventar valores).
 */

import type { SewerTramo } from "@/lib/engines/sewer";

export interface DatosRevisionSanitario {
  artefactos: { id: string; cantidad: number }[];
  /** m³/día = personas × dotación / 1000; 0 si no hay datos de diseño. */
  consumoDiarioM3: number;
  tramosAlcantarillado: SewerTramo[];
  camaras: { nombre: string; longitudM: number; diametroMm: number }[];
  hayRed: boolean;
}

const obj = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const nf = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function datosRevisionSanitario(raw: unknown): DatosRevisionSanitario {
  const r = obj(raw);
  const artefactos = arr(obj(r.networks).AGUA_FRIA)
    .map((s) => obj(s))
    .filter((s) => typeof s.artefactoId === "string" && (nf(s.cantidad) ?? 0) > 0)
    .map((s) => ({ id: s.artefactoId as string, cantidad: nf(s.cantidad) as number }));

  const dp = obj(r.designParams);
  const personas = nf(dp.personas);
  const dotacion = nf(dp.dotacion);
  const consumoDiarioM3 =
    personas !== null && dotacion !== null && personas > 0 && dotacion > 0
      ? (personas * dotacion) / 1000
      : 0;

  const tramosAlcantarillado = arr(r.sewerTramos).filter(
    (t): t is SewerTramo => typeof t === "object" && t !== null,
  );
  const camaras = arr(r.sewerCamaras)
    .map((c) => obj(c))
    .filter((c) => typeof c.nombre === "string")
    .map((c) => ({
      nombre: c.nombre as string,
      longitudM: nf(c.longitudM) ?? 0,
      diametroMm: nf(c.diametroMm) ?? 110,
    }));

  return {
    artefactos,
    consumoDiarioM3,
    tramosAlcantarillado,
    camaras,
    hayRed: artefactos.length > 0 || tramosAlcantarillado.length > 0,
  };
}

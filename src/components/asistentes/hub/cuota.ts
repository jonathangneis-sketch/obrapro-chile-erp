/**
 * Lógica pura de la cuota mensual que muestra el índice de asistentes.
 * La respuesta de `GET /api/asistentes/cuota` manda `null` cuando no hay tope
 * (`Infinity` no viaja en JSON).
 */

export interface CuotaAsistentes {
  plan: string;
  mes: string | null;
  usado: number;
  /** `null` = sin tope. */
  limite: number | null;
  /** `null` = sin tope. */
  restante: number | null;
  incluyeIA: boolean;
}

const n = (v: number) => v.toLocaleString("es-CL");

/** Porcentaje usado, acotado a 0–100. `null` si no hay tope (no hay barra). */
export function porcentajeUsado(c: Pick<CuotaAsistentes, "usado" | "limite">): number | null {
  if (c.limite === null || c.limite <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((c.usado / c.limite) * 100)));
}

export function textoUsoMes(c: Pick<CuotaAsistentes, "usado" | "limite">): string {
  return c.limite === null
    ? `${n(c.usado)} consultas este mes`
    : `${n(c.usado)} de ${n(c.limite)} consultas este mes`;
}

export function textoDisponible(
  c: Pick<CuotaAsistentes, "restante" | "limite">,
): string {
  if (c.limite === null || c.restante === null) return "Sin tope en tu plan";
  if (c.restante === 0) return "Cuota agotada: se renueva el día 1";
  return `${n(c.restante)} disponibles`;
}

/** "2026-10" → "octubre de 2026" (mes calendario en hora de Chile). */
export function nombreMes(mes: string | null): string | null {
  const m = mes?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) return null;
  const nombre = new Intl.DateTimeFormat("es-CL", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)));
  return `${nombre} de ${m[1]}`;
}

/** ¿Es una respuesta válida de la API? (el cliente no confía en `any`). */
export function esCuotaAsistentes(x: unknown): x is CuotaAsistentes {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  const numONull = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));
  return (
    typeof o.plan === "string" &&
    typeof o.usado === "number" &&
    Number.isFinite(o.usado) &&
    numONull(o.limite) &&
    numONull(o.restante) &&
    typeof o.incluyeIA === "boolean"
  );
}

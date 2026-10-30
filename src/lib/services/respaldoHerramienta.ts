/**
 * Respaldo local («paracaídas») del estado de una herramienta.
 *
 * El respaldo guarda la versión del servidor sobre la que se editó
 * (`versionBase`). Al volver a abrir la herramienta, con eso se distingue:
 *  - cambios locales sin subir sobre la versión vigente → se rescatan;
 *  - un respaldo viejo frente a una versión remota más nueva (otro
 *    dispositivo guardó después) → conflicto: no se pisa en silencio.
 * Función pura; sin I/O.
 */

export interface RespaldoLocal<T> {
  __respaldo: 1;
  data: T;
  /** Versión del servidor sobre la que se editó; `null` en respaldos antiguos. */
  versionBase: number | null;
  guardadoEn: string;
}

export function envolverRespaldo<T>(
  data: T,
  versionBase: number,
  ahora: Date,
): RespaldoLocal<T> {
  return { __respaldo: 1, data, versionBase, guardadoEn: ahora.toISOString() };
}

/** Lee un respaldo; un valor antiguo sin envoltorio se trata como respaldo sin versión base. */
export function leerRespaldo<T>(raw: unknown): RespaldoLocal<T> | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "object" && (raw as { __respaldo?: unknown }).__respaldo === 1) {
    const r = raw as RespaldoLocal<T>;
    return {
      __respaldo: 1,
      data: r.data,
      versionBase:
        typeof r.versionBase === "number" && Number.isFinite(r.versionBase)
          ? r.versionBase
          : null,
      guardadoEn: typeof r.guardadoEn === "string" ? r.guardadoEn : "",
    };
  }
  return { __respaldo: 1, data: raw as T, versionBase: null, guardadoEn: "" };
}

export type DecisionRespaldo = "usar-remoto" | "usar-respaldo" | "conflicto";

export function decidirRespaldo<T>(
  respaldo: RespaldoLocal<T> | null,
  remoto: { version: number; data: T } | null,
): DecisionRespaldo {
  if (!respaldo) return "usar-remoto";
  if (!remoto) return "usar-respaldo";
  if (JSON.stringify(respaldo.data) === JSON.stringify(remoto.data)) return "usar-remoto";
  if (respaldo.versionBase === null) return "conflicto";
  return respaldo.versionBase >= remoto.version ? "usar-respaldo" : "conflicto";
}

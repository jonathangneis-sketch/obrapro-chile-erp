/**
 * Reporte del domingo — snapshot inmutable de cifras.
 *
 * Las cifras se serializan de forma CANÓNICA (claves ordenadas) para que el
 * mismo contenido dé siempre el mismo texto y, con ello, el mismo hash. El
 * servicio guarda `cifrasHash` junto al snapshot: si alguien altera las cifras
 * en la base, `verificarIntegridad` lo detecta.
 */
import type { CifrasSemanales } from "./tipos";

function ordenar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === "object") {
    const o = valor as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o).sort()) {
      if (o[k] !== undefined) out[k] = ordenar(o[k]);
    }
    return out;
  }
  return valor;
}

/** JSON con claves ordenadas y sin `undefined`. */
export function serializarCanonico(valor: unknown): string {
  return JSON.stringify(ordenar(valor));
}

/** Congela en profundidad un objeto (el snapshot no se muta en memoria). */
export function congelar<T>(valor: T): T {
  if (valor && typeof valor === "object" && !Object.isFrozen(valor)) {
    Object.freeze(valor);
    for (const v of Object.values(valor as Record<string, unknown>)) congelar(v);
  }
  return valor;
}

/** Texto canónico de las cifras (entrada del hash). */
export function textoCanonicoCifras(c: CifrasSemanales): string {
  return serializarCanonico(c);
}

/**
 * ¿El snapshot guardado coincide con su hash? El hash lo calcula el llamador
 * (`sha256` del texto canónico) para no atar el dominio a `node:crypto`.
 */
export function verificarIntegridad(c: CifrasSemanales, hashGuardado: string | undefined, sha256: (t: string) => string): boolean {
  return typeof hashGuardado === "string" && hashGuardado === sha256(textoCanonicoCifras(c));
}

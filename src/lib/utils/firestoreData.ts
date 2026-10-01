/**
 * Firestore (SDK cliente) rechaza cualquier campo `undefined` con
 * "Unsupported field value: undefined" — `ignoreUndefinedProperties` no está
 * activado en `firebase.ts`. Un formulario con un campo opcional vacío
 * (`descripcion: form.descripcion || undefined`) hacía fallar TODO el guardado,
 * y la pantalla solo mostraba un toast genérico.
 *
 * `sinUndefined` devuelve una copia profunda sin las claves `undefined`
 * (objetos planos y arreglos). No toca Timestamps, Date, FieldValue ni otras
 * instancias de clase.
 */
export function sinUndefined<T>(valor: T): T {
  return limpiar(valor) as T;
}

function esObjetoPlano(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function limpiar(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => x !== undefined).map(limpiar);
  if (esObjetoPlano(v)) {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) {
      if (val === undefined) continue;
      out[k] = limpiar(val);
    }
    return out;
  }
  return v;
}

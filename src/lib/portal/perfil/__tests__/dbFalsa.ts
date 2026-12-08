/**
 * Firestore mínimo en memoria para probar las rutas del portal (Perfil,
 * Derechos, Ley Karin, Empresa). Solo implementa lo que esas rutas usan:
 * `collection().where()...get()`, `collection().doc().get()/update()` y
 * `collection().add()`. Registra consultas y escrituras para que el test
 * compruebe que se filtró por la sesión y que no se escribió lo que no debía.
 */
type Fila = Record<string, unknown>;

export interface Escritura {
  col: string;
  op: "add" | "update";
  id?: string;
  data: Fila;
}

export function dbFalsa(colecciones: Record<string, Record<string, Fila>>) {
  const escrituras: Escritura[] = [];
  const consultas: { col: string; filtros: [string, unknown][] }[] = [];

  const db = {
    collection(col: string) {
      const filtros: [string, unknown][] = [];
      const q = {
        where(campo: string, _op: string, valor: unknown) {
          filtros.push([campo, valor]);
          return q;
        },
        limit(_n: number) {
          void _n;
          return q;
        },
        async get() {
          consultas.push({ col, filtros: [...filtros] });
          const docs = Object.entries(colecciones[col] ?? {})
            .filter(([, d]) => filtros.every(([c, v]) => d[c] === v))
            .map(([id, data]) => ({ id, data: () => data }));
          return {
            docs,
            empty: docs.length === 0,
            forEach: (fn: (d: (typeof docs)[number]) => void) =>
              docs.forEach(fn),
          };
        },
        doc(id: string) {
          return {
            async get() {
              const d = colecciones[col]?.[id];
              return { exists: Boolean(d), id, data: () => d };
            },
            async update(data: Fila) {
              escrituras.push({ col, op: "update", id, data });
            },
          };
        },
        async add(data: Fila) {
          escrituras.push({ col, op: "add", data });
          return { id: "nuevo1" };
        },
      };
      return q;
    },
  };

  return { db, escrituras, consultas };
}

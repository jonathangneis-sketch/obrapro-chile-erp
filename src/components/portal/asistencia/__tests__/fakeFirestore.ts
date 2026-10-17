/**
 * Firestore de mentira para probar las rutas `/api/portal/*` sin red: guarda
 * colecciones en memoria, aplica los filtros `==` y anota cada consulta para
 * poder comprobar que el filtro salió de la sesión y no del cliente.
 */
export interface DocFalso {
  id: string;
  data: Record<string, unknown>;
}

export interface ConsultaRegistrada {
  coleccion: string;
  filtros: [string, string, unknown][];
  limite?: number;
}

export function crearDbFalsa(colecciones: Record<string, DocFalso[]>) {
  const consultas: ConsultaRegistrada[] = [];
  const agregados: { coleccion: string; data: Record<string, unknown> }[] = [];

  const snapDoc = (d: DocFalso | undefined, id: string) => ({
    id,
    exists: Boolean(d),
    data: () => d?.data,
  });

  function coleccion(ruta: string) {
    const filtros: [string, string, unknown][] = [];
    let limite: number | undefined;
    const q = {
      where(campo: string, op: string, valor: unknown) {
        filtros.push([campo, op, valor]);
        return q;
      },
      orderBy() {
        return q;
      },
      limit(n: number) {
        limite = n;
        return q;
      },
      async get() {
        consultas.push({ coleccion: ruta, filtros: [...filtros], limite });
        const docs = (colecciones[ruta] ?? [])
          .filter((d) =>
            filtros.every(([c, op, v]) => op !== "==" || d.data[c] === v),
          )
          .map((d) => ({ id: d.id, exists: true, data: () => d.data }));
        return {
          docs,
          empty: docs.length === 0,
          forEach: (f: (d: (typeof docs)[number]) => void) => docs.forEach(f),
        };
      },
      doc(id?: string) {
        const idFinal = id ?? "id-generado";
        return {
          id: idFinal,
          async get() {
            return snapDoc(
              (colecciones[ruta] ?? []).find((x) => x.id === idFinal),
              idFinal,
            );
          },
          collection: (sub: string) => coleccion(`${ruta}/${idFinal}/${sub}`),
        };
      },
      async add(data: Record<string, unknown>) {
        agregados.push({ coleccion: ruta, data });
        return { id: "nuevo-id" };
      },
    };
    return q;
  }

  const db = {
    collection: coleccion,
    doc(ruta: string) {
      const partes = ruta.split("/");
      const id = partes.pop() as string;
      return coleccion(partes.join("/")).doc(id);
    },
    async runTransaction<T>(
      updateFunction: (tx: {
        get: (ref: { get: () => Promise<unknown> }) => Promise<unknown>;
        set: (ref: { id: string }, data: Record<string, unknown>) => void;
        update: (ref: { id: string }, data: Record<string, unknown>) => void;
      }) => Promise<T>,
    ): Promise<T> {
      const tx = {
        async get(ref: { get: () => Promise<unknown> }) {
          return ref.get();
        },
        set(ref: { id: string }, data: Record<string, unknown>) {
          agregados.push({ coleccion: ref.id, data });
        },
        update(ref: { id: string }, data: Record<string, unknown>) {
          agregados.push({ coleccion: ref.id, data });
        },
      };
      return updateFunction(tx);
    },
  };

  return { db, consultas, agregados };
}

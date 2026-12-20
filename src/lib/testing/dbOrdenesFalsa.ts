/**
 * Base de datos falsa mínima para probar la lectura de `billing_orders`.
 * Respeta `orderBy` y `limit` como Firestore (a diferencia de dbMemoria, donde
 * no tienen efecto). Con `sinIndice: true`, `orderBy` falla como cuando falta
 * el índice compuesto.
 */
export type OrdenFalsa = Record<string, unknown> & { creadoEn?: string };

export function crearDbOrdenesFalsa(ordenes: OrdenFalsa[], opciones: { sinIndice?: boolean } = {}) {
  const limitesPedidos: number[] = [];
  const consulta = (docs: OrdenFalsa[], ordenado: boolean) => ({
    orderBy: (campo: string, dir: "asc" | "desc" = "asc") => {
      if (opciones.sinIndice) {
        return {
          limit: () => ({
            get: async () => {
              throw new Error("9 FAILED_PRECONDITION: The query requires an index.");
            },
          }),
        };
      }
      const copia = [...docs].sort((a, b) =>
        String(a[campo] ?? "").localeCompare(String(b[campo] ?? "")) * (dir === "desc" ? -1 : 1),
      );
      return consulta(copia, true);
    },
    limit: (n: number) => {
      limitesPedidos.push(n);
      const cortado = docs.slice(0, n);
      return {
        get: async () => ({ docs: cortado.map((o) => ({ data: () => o })) }),
      };
    },
    get: async () => ({ docs: docs.map((o) => ({ data: () => o })) }),
    where: () => consulta(docs, ordenado),
  });
  const db = {
    collection: () => consulta(ordenes, false),
  };
  return { db, limitesPedidos };
}

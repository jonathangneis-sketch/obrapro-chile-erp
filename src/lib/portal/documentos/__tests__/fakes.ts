/**
 * Dobles de prueba para las rutas `/api/portal/{documentos,contratos,finiquitos,
 * liquidaciones,certificados,empresa/documentos}`: un Firestore en memoria que
 * anota cada consulta y un bucket de Storage con archivos de mentira.
 */

export interface DocFalso {
  id: string;
  data: Record<string, unknown>;
}

export function crearDbFalsa(colecciones: Record<string, DocFalso[]>) {
  const consultas: { coleccion: string; filtros: [string, string, unknown][] }[] = [];
  const lecturas: string[] = [];

  function coleccion(ruta: string) {
    const filtros: [string, string, unknown][] = [];
    const q = {
      where(campo: string, op: string, valor: unknown) {
        filtros.push([campo, op, valor]);
        return q;
      },
      limit() {
        return q;
      },
      async get() {
        consultas.push({ coleccion: ruta, filtros: [...filtros] });
        const docs = (colecciones[ruta] ?? [])
          .filter((d) => filtros.every(([c, op, v]) => op !== "==" || d.data[c] === v))
          .map((d) => ({ id: d.id, exists: true, data: () => d.data }));
        return { docs, empty: docs.length === 0, forEach: (f: (d: (typeof docs)[number]) => void) => docs.forEach(f) };
      },
      doc(id: string) {
        return {
          id,
          async get() {
            lecturas.push(`${ruta}/${id}`);
            const d = (colecciones[ruta] ?? []).find((x) => x.id === id);
            return { id, exists: Boolean(d), data: () => d?.data };
          },
        };
      },
    };
    return q;
  }

  return { db: { collection: coleccion }, consultas, lecturas };
}

export const BUCKET_FALSO = "obrapro-test.appspot.com";

export interface ArchivoFalso {
  contenido: string;
  contentType?: string;
}

/** Bucket en memoria: `file(ruta)` responde `exists`, `getMetadata` y `download`. */
export function crearStorageFalso(archivos: Record<string, ArchivoFalso>) {
  const leidos: string[] = [];
  return {
    leidos,
    storage: {
      name: BUCKET_FALSO,
      file(ruta: string) {
        return {
          exists: async () => [ruta in archivos],
          getMetadata: async () => [{ contentType: archivos[ruta]?.contentType }],
          download: async () => {
            leidos.push(ruta);
            return [Buffer.from(archivos[ruta].contenido)];
          },
        };
      },
    },
  };
}

/**
 * Firestore Admin mínimo en memoria para probar rutas API.
 *
 * Implementa solo lo que usan las rutas: `collection(ruta)` / `doc(ruta)` con
 * rutas anidadas, `where` (==, !=, in, >=, <=, array-contains), `limit`,
 * `orderBy` (sin efecto), `get`, `add`, `set` (con `merge`), `update` (con rutas
 * con punto y `FieldValue.delete()`), `delete`, `runTransaction`, `batch` (con
 * `create`) y `recursiveDelete`.
 *
 * Registra cada escritura en `escrituras` para que la prueba compruebe QUÉ se
 * escribió y, sobre todo, que NO se tocó lo ajeno. Las lecturas quedan en
 * `consultas` (útil para verificar que se filtró por la organización).
 */
import { FieldValue } from "firebase-admin/firestore";

export type Fila = Record<string, unknown>;

export interface Escritura {
  op: "add" | "set" | "update" | "delete";
  ruta: string;
  data?: Fila;
}

export interface Consulta {
  coleccion: string;
  filtros: [string, string, unknown][];
}

const esBorrado = (v: unknown): boolean => {
  try {
    return v instanceof Object && "isEqual" in v && (v as { isEqual: (o: unknown) => boolean }).isEqual(FieldValue.delete());
  } catch {
    return false;
  }
};

function leerRuta(obj: Fila, ruta: string): unknown {
  let actual: unknown = obj;
  for (const parte of ruta.split(".")) {
    if (actual === null || typeof actual !== "object") return undefined;
    actual = (actual as Fila)[parte];
  }
  return actual;
}

function escribirRuta(obj: Fila, ruta: string, valor: unknown): void {
  const partes = ruta.split(".");
  let actual = obj;
  for (const parte of partes.slice(0, -1)) {
    const sig = actual[parte];
    if (sig === null || typeof sig !== "object") actual[parte] = {};
    actual = actual[parte] as Fila;
  }
  const ultima = partes[partes.length - 1];
  if (esBorrado(valor)) delete actual[ultima];
  else actual[ultima] = valor;
}

function cumple(fila: Fila, [campo, op, valor]: [string, string, unknown]): boolean {
  const actual = leerRuta(fila, campo);
  switch (op) {
    case "==":
      return actual === valor;
    case "!=":
      return actual !== valor;
    case "in":
      return Array.isArray(valor) && valor.includes(actual);
    case ">=":
      return (actual as number) >= (valor as number);
    case "<=":
      return (actual as number) <= (valor as number);
    case "array-contains":
      return Array.isArray(actual) && actual.includes(valor);
    default:
      throw new Error(`dbMemoria: operador no soportado ${op}`);
  }
}

export function crearDbMemoria(inicial: Record<string, Fila> = {}) {
  /** Clave = ruta completa del documento (`organizaciones/org1`). */
  const docs = new Map<string, Fila>(Object.entries(inicial).map(([k, v]) => [k, structuredClone(v)]));
  const escrituras: Escritura[] = [];
  const consultas: Consulta[] = [];
  let autoId = 0;

  const partirRuta = (ruta: string) => {
    const partes = ruta.split("/").filter(Boolean);
    return { coleccion: partes.slice(0, -1).join("/"), id: partes[partes.length - 1] };
  };

  const snapDoc = (ruta: string) => {
    const fila = docs.get(ruta);
    return {
      id: partirRuta(ruta).id,
      exists: fila !== undefined,
      ref: refDoc(ruta),
      data: () => (fila === undefined ? undefined : structuredClone(fila)),
    };
  };

  function escribir(ruta: string, data: Fila, merge: boolean, op: "set" | "add") {
    const previo = docs.get(ruta);
    const nuevo: Fila = merge && previo ? { ...previo } : {};
    for (const [k, v] of Object.entries(data)) escribirRuta(nuevo, k, v);
    docs.set(ruta, nuevo);
    escrituras.push({ op, ruta, data });
  }

  function refDoc(ruta: string) {
    return {
      id: partirRuta(ruta).id,
      path: ruta,
      get: async () => snapDoc(ruta),
      create: async (data: Fila) => {
        if (docs.has(ruta)) {
          const err = new Error(`ALREADY_EXISTS: ${ruta}`) as Error & { code: number };
          err.code = 6;
          throw err;
        }
        escribir(ruta, data, false, "set");
      },
      set: async (data: Fila, opciones?: { merge?: boolean }) => escribir(ruta, data, opciones?.merge === true, "set"),
      update: async (data: Fila) => {
        const previo = docs.get(ruta);
        if (!previo) throw new Error(`dbMemoria: update sobre documento inexistente ${ruta}`);
        for (const [k, v] of Object.entries(data)) escribirRuta(previo, k, v);
        escrituras.push({ op: "update", ruta, data });
      },
      delete: async () => {
        docs.delete(ruta);
        escrituras.push({ op: "delete", ruta });
      },
      collection: (sub: string) => refColeccion(`${ruta}/${sub}`),
    };
  }

  function refColeccion(ruta: string) {
    const filtros: [string, string, unknown][] = [];
    const q = {
      where(campo: string, op: string, valor: unknown) {
        filtros.push([campo, op, valor]);
        return q;
      },
      limit: (_n: number) => {
        void _n;
        return q;
      },
      orderBy: (_campo: string, _dir?: string) => {
        void _campo;
        void _dir;
        return q;
      },
      async get() {
        consultas.push({ coleccion: ruta, filtros: [...filtros] });
        const prefijo = `${ruta}/`;
        const encontrados = [...docs.entries()]
          .filter(([k]) => k.startsWith(prefijo) && !k.slice(prefijo.length).includes("/"))
          .filter(([, fila]) => filtros.every((f) => cumple(fila, f)))
          .map(([k]) => snapDoc(k));
        return {
          docs: encontrados,
          size: encontrados.length,
          empty: encontrados.length === 0,
          forEach: (fn: (d: (typeof encontrados)[number]) => void) => encontrados.forEach(fn),
        };
      },
      doc: (id?: string) => refDoc(`${ruta}/${id ?? `auto${++autoId}`}`),
      async add(data: Fila) {
        const ref = refDoc(`${ruta}/auto${++autoId}`);
        escribir(ref.path, data, false, "add");
        return ref;
      },
    };
    return q;
  }

  const refDeRuta = (r: string | { path: string }) => (typeof r === "string" ? r : r.path);

  const db = {
    collection: (ruta: string) => refColeccion(ruta),
    doc: (ruta: string) => refDoc(ruta),
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const tx = {
        get: async (r: { path?: string; get: () => Promise<unknown> }) => r.get(),
        create: (r: { path: string }, data: Fila) => {
          if (docs.has(r.path)) {
            const err = new Error(`ALREADY_EXISTS: ${r.path}`) as Error & { code: number };
            err.code = 6;
            throw err;
          }
          escribir(r.path, data, false, "set");
        },
        set: (r: { path: string }, data: Fila, opciones?: { merge?: boolean }) =>
          escribir(refDeRuta(r), data, opciones?.merge === true, "set"),
        update: (r: { path: string }, data: Fila) => {
          const previo = docs.get(r.path);
          if (!previo) throw new Error(`dbMemoria: update sobre documento inexistente ${r.path}`);
          for (const [k, v] of Object.entries(data)) escribirRuta(previo, k, v);
          escrituras.push({ op: "update", ruta: r.path, data });
        },
        delete: (r: { path: string }) => {
          docs.delete(r.path);
          escrituras.push({ op: "delete", ruta: r.path });
        },
      };
      return fn(tx);
    },
    /** Borra el documento y todo lo que cuelga de él (subcolecciones), como el Admin SDK. */
    async recursiveDelete(r: { path: string }): Promise<void> {
      for (const ruta of [...docs.keys()]) {
        if (ruta === r.path || ruta.startsWith(`${r.path}/`)) {
          docs.delete(ruta);
          escrituras.push({ op: "delete", ruta });
        }
      }
    },
    batch() {
      const pendientes: (() => void)[] = [];
      // `create` falla si el documento existe y, como en Firestore, el lote
      // entero no se aplica: se revisa antes de escribir nada.
      const debenNoExistir: string[] = [];
      const b = {
        create: (r: { path: string }, data: Fila) => {
          debenNoExistir.push(r.path);
          pendientes.push(() => escribir(r.path, data, false, "set"));
          return b;
        },
        set: (r: { path: string }, data: Fila, opciones?: { merge?: boolean }) => {
          pendientes.push(() => escribir(r.path, data, opciones?.merge === true, "set"));
          return b;
        },
        update: (r: { path: string }, data: Fila) => {
          pendientes.push(() => {
            const previo = docs.get(r.path);
            if (!previo) throw new Error(`dbMemoria: update sobre documento inexistente ${r.path}`);
            for (const [k, v] of Object.entries(data)) escribirRuta(previo, k, v);
            escrituras.push({ op: "update", ruta: r.path, data });
          });
          return b;
        },
        delete: (r: { path: string }) => {
          pendientes.push(() => {
            docs.delete(r.path);
            escrituras.push({ op: "delete", ruta: r.path });
          });
          return b;
        },
        commit: async () => {
          const existente = debenNoExistir.find((ruta) => docs.has(ruta));
          if (existente) {
            const err = new Error(`ALREADY_EXISTS: ${existente}`) as Error & { code: number };
            err.code = 6;
            throw err;
          }
          pendientes.forEach((p) => p());
        },
      };
      return b;
    },
  };

  return {
    db,
    docs,
    escrituras,
    consultas,
    /** Escrituras sobre rutas que empiezan con el prefijo. */
    escriturasEn: (prefijo: string) => escrituras.filter((e) => e.ruta.startsWith(prefijo)),
  };
}

export type DbMemoria = ReturnType<typeof crearDbMemoria>;

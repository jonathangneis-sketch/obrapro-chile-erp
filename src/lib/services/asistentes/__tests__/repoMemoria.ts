/** Repositorio en memoria para los tests del Cerebro del expediente. */
import type {
  ChatExpediente,
  DocumentoExpediente,
  PaginaExpediente,
} from "@/lib/domain/asistentes/expediente/tipos";
import type { EntradaCache, RepositorioExpediente } from "@/lib/repositories/asistentes/expedienteRepository";

export interface RepoMemoria extends RepositorioExpediente {
  docs: Map<string, DocumentoExpediente>;
  paginas: Map<string, PaginaExpediente[]>;
  archivos: Map<string, Uint8Array>;
  chats: Map<string, ChatExpediente>;
  cache: Map<string, EntradaCache>;
  /** Fuerza fallas para probar la limpieza. */
  fallarAlGuardarDocumento: boolean;
}

export function crearRepoMemoria(): RepoMemoria {
  const k = (pid: string, id: string) => `${pid}/${id}`;
  const r: RepoMemoria = {
    docs: new Map(),
    paginas: new Map(),
    archivos: new Map(),
    chats: new Map(),
    cache: new Map(),
    fallarAlGuardarDocumento: false,
    async listarDocumentos(pid) {
      return [...r.docs.entries()].filter(([key]) => key.startsWith(`${pid}/`)).map(([, d]) => structuredClone(d));
    },
    async obtenerDocumento(pid, id) {
      const d = r.docs.get(k(pid, id));
      return d ? structuredClone(d) : null;
    },
    async guardarDocumento(pid, doc) {
      if (r.fallarAlGuardarDocumento) throw new Error("falla simulada");
      r.docs.set(k(pid, doc.id), structuredClone(doc));
    },
    async actualizarDocumento(pid, id, parcial) {
      const d = r.docs.get(k(pid, id));
      if (d) r.docs.set(k(pid, id), { ...d, ...parcial });
    },
    async eliminarDocumento(pid, id) {
      r.docs.delete(k(pid, id));
      r.paginas.delete(k(pid, id));
    },
    async guardarPaginas(pid, id, paginas) {
      r.paginas.set(k(pid, id), structuredClone([...paginas]));
    },
    async eliminarPaginas(pid, id) {
      r.paginas.delete(k(pid, id));
    },
    async leerPaginas(pid, id) {
      return structuredClone(r.paginas.get(k(pid, id)) ?? []);
    },
    async leerPagina(pid, id, n) {
      return structuredClone((r.paginas.get(k(pid, id)) ?? []).find((p) => p.pagina === n) ?? null);
    },
    async guardarArchivo(ruta, bytes) {
      r.archivos.set(ruta, bytes);
    },
    async leerArchivo(ruta) {
      return r.archivos.get(ruta) ?? null;
    },
    async eliminarArchivo(ruta) {
      r.archivos.delete(ruta);
    },
    async leerChat(pid, uid) {
      const c = r.chats.get(k(pid, uid));
      return c ? structuredClone(c) : null;
    },
    async guardarChat(pid, chat) {
      r.chats.set(k(pid, chat.id), structuredClone(chat));
    },
    async eliminarChat(pid, uid) {
      r.chats.delete(k(pid, uid));
    },
    async leerCache(pid, clave) {
      const c = r.cache.get(k(pid, clave));
      return c ? structuredClone(c) : null;
    },
    async guardarCache(pid, clave, entrada) {
      r.cache.set(k(pid, clave), structuredClone(entrada));
    },
  };
  return r;
}

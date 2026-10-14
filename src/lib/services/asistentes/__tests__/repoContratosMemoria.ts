/**
 * Repositorio en memoria del Revisor de contratos, para tests de servicio y de
 * rutas. Imita la atomicidad de `modificar` (lee, aplica, escribe) y el
 * borrado de páginas por documento.
 */
import type { PaginaTexto } from "@/lib/ai/asistentes/tipos";
import type { RevisionContrato, ResumenRevision } from "@/lib/domain/asistentes/contratos/tipos";
import type { RepositorioContratos, ResultadoBase } from "@/lib/repositories/asistentes/contratosRepository";

const copia = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function crearRepoContratosMemoria() {
  const revisiones = new Map<string, RevisionContrato>();
  const paginas = new Map<string, PaginaTexto[]>(); // `${pid}/${rid}/${doc}`
  const bases = new Map<string, ResultadoBase>();
  const k = (pid: string, rid: string) => `${pid}/${rid}`;

  const repo: RepositorioContratos = {
    async crear(pid, rev) {
      revisiones.set(k(pid, rev.id), copia(rev));
    },
    async obtener(pid, rid) {
      const r = revisiones.get(k(pid, rid));
      return r ? copia(r) : null;
    },
    async listar(pid) {
      return [...revisiones.entries()]
        .filter(([key]) => key.startsWith(`${pid}/`))
        .map(([, r]): ResumenRevision => ({
          id: r.id,
          titulo: r.titulo,
          estado: r.estado,
          analizada: r.analizada,
          documentos: r.documentos.length,
          riesgos: r.riesgos?.length ?? 0,
          actualizadoEn: r.actualizadoEn,
        }));
    },
    async modificar(pid, rid, fn) {
      const actual = revisiones.get(k(pid, rid));
      if (!actual) throw new Error("revision_inexistente");
      const { cambios, resultado } = fn(copia(actual));
      revisiones.set(k(pid, rid), { ...actual, ...copia(cambios) } as RevisionContrato);
      return resultado;
    },
    async eliminar(pid, rid) {
      revisiones.delete(k(pid, rid));
      for (const key of [...paginas.keys()]) if (key.startsWith(`${k(pid, rid)}/`)) paginas.delete(key);
      bases.delete(k(pid, rid));
    },
    async guardarPaginas(pid, rid, doc, p) {
      paginas.set(`${k(pid, rid)}/${doc}`, copia([...p]));
    },
    async eliminarPaginas(pid, rid, doc) {
      paginas.delete(`${k(pid, rid)}/${doc}`);
    },
    async leerPaginas(pid, rid, doc) {
      return copia(paginas.get(`${k(pid, rid)}/${doc}`) ?? []);
    },
    async leerPagina(pid, rid, doc, n) {
      return paginas.get(`${k(pid, rid)}/${doc}`)?.find((p) => p.pagina === n)?.texto ?? null;
    },
    async guardarResultadoBase(pid, rid, base) {
      bases.set(k(pid, rid), copia(base));
    },
    async leerResultadoBase(pid, rid) {
      const b = bases.get(k(pid, rid));
      return b ? copia(b) : null;
    },
    async buscarPorCacheKey(pid, cacheKey, excluir) {
      for (const [key, r] of revisiones) {
        if (key.startsWith(`${pid}/`) && r.id !== excluir && r.cacheKey === cacheKey && bases.has(key)) return r.id;
      }
      return null;
    },
  };
  return { repo, revisiones, paginas, bases };
}

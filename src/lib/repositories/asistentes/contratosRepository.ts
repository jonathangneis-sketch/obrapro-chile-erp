/**
 * ObraPro Chile — Repositorio del Revisor de contratos (SOLO SERVIDOR).
 *
 *   proyectos/{pid}/asistente_contratos/{revisionId}                    revisión + análisis de trabajo
 *   proyectos/{pid}/asistente_contratos/{revisionId}/paginas/{doc}_{n}  texto por página
 *   proyectos/{pid}/asistente_contratos/{revisionId}/resultado/base     análisis tal como salió del
 *                                                                       modelo (sin ediciones): caché
 *
 * Es lo ÚNICO que se persiste de este asistente, y todo bajo el proyecto: las
 * reglas de Firestore ya cierran `asistente_*` a todo cliente, así que solo
 * este código (Admin SDK, tras `crearRutaAsistente`) escribe. No hay colección
 * a nivel organización.
 *
 * `RepositorioContratos` es la interfaz que usa el servicio; los tests inyectan
 * una versión en memoria. `adminDb` se carga de forma perezosa porque
 * `firebaseAdmin` valida variables de entorno al importarse.
 */

import type { PaginaTexto } from "@/lib/ai/asistentes/tipos";
import type {
  AnalisisContrato,
  RevisionContrato,
  ResumenRevision,
} from "@/lib/domain/asistentes/contratos/tipos";
import { sinUndefined } from "@/lib/domain/asistentes/contratos/ensamblar";
import type { MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";

export const COLECCION_CONTRATOS = "asistente_contratos";

/** Resultado del modelo sin ediciones humanas, para reutilizarlo por caché. */
export interface ResultadoBase {
  cacheKey: string;
  analisis: AnalisisContrato;
  trazabilidad: MetadatosTrazabilidad;
}

export interface RepositorioContratos {
  crear(proyectoId: string, revision: RevisionContrato): Promise<void>;
  obtener(proyectoId: string, revisionId: string): Promise<RevisionContrato | null>;
  listar(proyectoId: string): Promise<ResumenRevision[]>;
  /**
   * Lee, aplica `fn` y escribe de forma ATÓMICA (transacción): evita que dos
   * subidas simultáneas pisen la lista de documentos o una edición pise a otra.
   * `fn` puede lanzar para abortar. Devuelve lo que devuelva `fn.resultado`.
   */
  modificar<T>(
    proyectoId: string,
    revisionId: string,
    fn: (actual: RevisionContrato) => { cambios: Record<string, unknown>; resultado: T },
  ): Promise<T>;
  eliminar(proyectoId: string, revisionId: string): Promise<void>;

  guardarPaginas(
    proyectoId: string,
    revisionId: string,
    documentoId: string,
    paginas: readonly PaginaTexto[],
  ): Promise<void>;
  eliminarPaginas(proyectoId: string, revisionId: string, documentoId: string): Promise<void>;
  leerPaginas(proyectoId: string, revisionId: string, documentoId: string): Promise<PaginaTexto[]>;
  leerPagina(proyectoId: string, revisionId: string, documentoId: string, pagina: number): Promise<string | null>;

  guardarResultadoBase(proyectoId: string, revisionId: string, base: ResultadoBase): Promise<void>;
  leerResultadoBase(proyectoId: string, revisionId: string): Promise<ResultadoBase | null>;
  /** Id de otra revisión del mismo proyecto con ese `cacheKey` y resultado base guardado. */
  buscarPorCacheKey(proyectoId: string, cacheKey: string, excluirRevisionId: string): Promise<string | null>;
}

const LOTE = 400;
/** Páginas por revisión caben holgadas en un lote de 400, pero una subida puede cruzarlo. */
export function idPagina(documentoId: string, pagina: number): string {
  return `${documentoId}_${String(pagina).padStart(4, "0")}`;
}

async function db() {
  const { adminDb } = await import("@/lib/firebaseAdmin");
  return adminDb();
}

function aResumen(r: RevisionContrato): ResumenRevision {
  return {
    id: r.id,
    titulo: r.titulo,
    estado: r.estado,
    analizada: r.analizada,
    documentos: r.documentos?.length ?? 0,
    riesgos: r.riesgos?.length ?? 0,
    actualizadoEn: r.actualizadoEn,
  };
}

export function crearRepositorioContratosAdmin(): RepositorioContratos {
  const revisiones = async (pid: string) => (await db()).collection("proyectos").doc(pid).collection(COLECCION_CONTRATOS);

  async function borrarSubcoleccion(pid: string, rid: string, nombre: string, filtroDocumento?: string) {
    const base = (await revisiones(pid)).doc(rid).collection(nombre);
    const firestore = await db();
    const refs = filtroDocumento
      ? (await base.where("documentoId", "==", filtroDocumento).get()).docs.map((d) => d.ref)
      : await base.listDocuments();
    for (let i = 0; i < refs.length; i += LOTE) {
      const batch = firestore.batch();
      for (const r of refs.slice(i, i + LOTE)) batch.delete(r);
      await batch.commit();
    }
  }

  return {
    async crear(pid, revision) {
      await (await revisiones(pid)).doc(revision.id).set(sinUndefined(revision));
    },

    async obtener(pid, rid) {
      const snap = await (await revisiones(pid)).doc(rid).get();
      return snap.exists ? (snap.data() as RevisionContrato) : null;
    },

    async listar(pid) {
      const snap = await (await revisiones(pid)).orderBy("actualizadoEn", "desc").limit(50).get();
      return snap.docs.map((d) => aResumen(d.data() as RevisionContrato));
    },

    async modificar(pid, rid, fn) {
      const firestore = await db();
      const ref = (await revisiones(pid)).doc(rid);
      return firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) throw new Error("revision_inexistente");
        const { cambios, resultado } = fn(snap.data() as RevisionContrato);
        tx.update(ref, sinUndefined(cambios));
        return resultado;
      });
    },

    async eliminar(pid, rid) {
      await borrarSubcoleccion(pid, rid, "paginas");
      await borrarSubcoleccion(pid, rid, "resultado");
      await (await revisiones(pid)).doc(rid).delete();
    },

    async guardarPaginas(pid, rid, documentoId, paginas) {
      const base = (await revisiones(pid)).doc(rid).collection("paginas");
      const firestore = await db();
      for (let i = 0; i < paginas.length; i += LOTE) {
        const batch = firestore.batch();
        for (const p of paginas.slice(i, i + LOTE)) {
          batch.set(base.doc(idPagina(documentoId, p.pagina)), { documentoId, pagina: p.pagina, texto: p.texto });
        }
        await batch.commit();
      }
    },

    async eliminarPaginas(pid, rid, documentoId) {
      await borrarSubcoleccion(pid, rid, "paginas", documentoId);
    },

    async leerPaginas(pid, rid, documentoId) {
      const snap = await (await revisiones(pid))
        .doc(rid)
        .collection("paginas")
        .where("documentoId", "==", documentoId)
        .get();
      return snap.docs
        .map((d) => d.data() as { pagina: number; texto: string })
        .map((d) => ({ pagina: d.pagina, texto: d.texto }))
        .sort((a, b) => a.pagina - b.pagina);
    },

    async leerPagina(pid, rid, documentoId, pagina) {
      const snap = await (await revisiones(pid)).doc(rid).collection("paginas").doc(idPagina(documentoId, pagina)).get();
      return snap.exists ? ((snap.data() as { texto: string }).texto ?? "") : null;
    },

    async guardarResultadoBase(pid, rid, base) {
      await (await revisiones(pid)).doc(rid).collection("resultado").doc("base").set(sinUndefined(base));
    },

    async leerResultadoBase(pid, rid) {
      const snap = await (await revisiones(pid)).doc(rid).collection("resultado").doc("base").get();
      return snap.exists ? (snap.data() as ResultadoBase) : null;
    },

    async buscarPorCacheKey(pid, cacheKey, excluir) {
      const snap = await (await revisiones(pid)).where("cacheKey", "==", cacheKey).limit(5).get();
      for (const d of snap.docs) {
        if (d.id === excluir) continue;
        const base = await d.ref.collection("resultado").doc("base").get();
        if (base.exists) return d.id;
      }
      return null;
    },
  };
}

let repo: RepositorioContratos | null = null;
let repoParaTests: RepositorioContratos | null = null;

/** Repositorio real (singleton perezoso) o el inyectado por los tests. */
export function repositorioContratos(): RepositorioContratos {
  if (repoParaTests) return repoParaTests;
  repo ??= crearRepositorioContratosAdmin();
  return repo;
}

/** Solo tests. `null` restaura el real. */
export function setRepositorioContratosParaTests(r: RepositorioContratos | null): void {
  repoParaTests = r;
}

// ── Datos del encabezado del informe (lectura) ────────────────────────────────

/** Nombre de la obra para el informe (`proyectos/{id}.nombre`). */
export async function leerNombreObra(proyectoId: string): Promise<string | null> {
  const snap = await (await db()).collection("proyectos").doc(proyectoId).get();
  const d = (snap.data() ?? {}) as { nombre?: unknown; name?: unknown };
  const n = typeof d.nombre === "string" && d.nombre.trim() ? d.nombre : typeof d.name === "string" ? d.name : "";
  return n.trim() || null;
}

/** Documento de la organización (razón social, RUT, logo del membrete). Solo se lee. */
export async function leerOrganizacionMembrete(organizationId: string): Promise<Record<string, unknown> | null> {
  const snap = await (await db()).collection("organizaciones").doc(organizationId).get();
  return snap.exists ? (snap.data() as Record<string, unknown>) : null;
}

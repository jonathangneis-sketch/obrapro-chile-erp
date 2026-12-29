/**
 * Charlas de seguridad y AST en Firestore: `proyectos/{id}/charlas_seguridad` y
 * `proyectos/{id}/ast`. Permisos: regla comodín de subcolecciones de la obra
 * (leen los miembros, escriben owner/editor).
 *
 * TERRENO SIN SEÑAL: el SDK guarda en la caché del teléfono y la promesa de
 * escritura solo se resuelve cuando el servidor confirma. Por eso cada escritura
 * devuelve `confirmacion` sin esperarla: la pantalla muestra el registro por
 * `onSnapshot` («Pendiente de enviar») y avisa si el servidor lo rechaza. No se
 * usan transacciones porque fallan sin señal.
 */
import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { fechaISOChile } from "@/lib/formato";
import {
  limpiarAst,
  limpiarCharla,
  validarAst,
  validarCharla,
  type Ast,
  type CharlaSeguridad,
  type DatosAst,
  type DatosCharla,
} from "@/lib/domain/obra/prevencion";

/** Error con un texto escrito para el usuario. */
export class ErrorPrevencion extends Error {}

export interface AutorPrevencion {
  uid: string;
  nombre: string;
  organizationId: string;
}

export interface Escritura {
  id: string;
  /** Se resuelve cuando el servidor confirma; sin señal queda en espera. */
  confirmacion: Promise<void>;
}

type Coleccion = "charlas_seguridad" | "ast";
const col = (proyectoId: string, nombre: Coleccion) => collection(db, "proyectos", proyectoId, nombre);

function exigir(proyectoId: string, autor: AutorPrevencion) {
  if (!proyectoId || !autor.uid || !autor.organizationId)
    throw new ErrorPrevencion("Tu sesión no tiene una empresa activa. Vuelve a entrar.");
}

function suscribir<T>(
  proyectoId: string,
  nombre: Coleccion,
  alCambiar: (lista: T[], soloCache: boolean) => void,
  alFallar: () => void,
  fecha?: string,
): () => void {
  if (!proyectoId) return () => {};
  const base = col(proyectoId, nombre);
  return onSnapshot(
    fecha ? query(base, where("fecha", "==", fecha)) : base,
    { includeMetadataChanges: true },
    (snap) =>
      alCambiar(
        snap.docs.map(
          (d) => ({ ...d.data(), id: d.id, pendiente: d.metadata.hasPendingWrites }) as T,
        ),
        snap.metadata.fromCache,
      ),
    (err) => {
      console.error(`[prevencion] suscripción ${nombre}`, err.code);
      alFallar();
    },
  );
}

export const prevencionService = {
  /** Con `fecha`, solo las charlas de ese día (parte diario). */
  suscribirCharlas: (
    proyectoId: string,
    alCambiar: (lista: CharlaSeguridad[], soloCache: boolean) => void,
    alFallar: () => void,
    fecha?: string,
  ) => suscribir<CharlaSeguridad>(proyectoId, "charlas_seguridad", alCambiar, alFallar, fecha),

  suscribirAst: (
    proyectoId: string,
    alCambiar: (lista: Ast[], soloCache: boolean) => void,
    alFallar: () => void,
  ) => suscribir<Ast>(proyectoId, "ast", alCambiar, alFallar),

  /** Crea la charla o corrige una existente (`id`). */
  guardarCharla(proyectoId: string, datos: DatosCharla, autor: AutorPrevencion, id?: string): Escritura {
    exigir(proyectoId, autor);
    const problema = validarCharla(datos, fechaISOChile());
    if (problema) throw new ErrorPrevencion(problema);
    const limpio = limpiarCharla(datos);
    const ahora = new Date().toISOString();
    if (id) {
      const confirmacion = updateDoc(doc(col(proyectoId, "charlas_seguridad"), id), {
        ...limpio,
        actualizadoEn: ahora,
      });
      return { id, confirmacion };
    }
    const ref = doc(col(proyectoId, "charlas_seguridad"));
    const confirmacion = setDoc(ref, {
      ...limpio,
      proyectoId,
      organizationId: autor.organizationId,
      creadoPor: autor.uid,
      creadoEn: ahora,
      actualizadoEn: ahora,
    });
    return { id: ref.id, confirmacion };
  },

  /** Crea o actualiza un AST; con `cerrar` queda cerrado en la misma escritura. */
  guardarAst(
    proyectoId: string,
    datos: DatosAst,
    autor: AutorPrevencion,
    opciones: { actual?: Pick<Ast, "id" | "estado">; cerrar?: boolean } = {},
  ): Escritura {
    exigir(proyectoId, autor);
    const { actual, cerrar = false } = opciones;
    if (actual?.estado === "cerrado")
      throw new ErrorPrevencion("Este AST está cerrado y no se puede modificar. Cópialo a un día nuevo.");
    const problema = validarAst(datos, cerrar);
    if (problema) throw new ErrorPrevencion(problema);
    const limpio = limpiarAst(datos);
    const ahora = new Date().toISOString();
    const cierre = cerrar
      ? {
          estado: "cerrado" as const,
          cerradoPor: autor.uid,
          cerradoPorNombre: autor.nombre.slice(0, 120),
          cerradoEn: ahora,
        }
      : // Un borrador que llega tarde (sin señal) no queda bajo un cierre ajeno: lo reabre.
        { estado: "borrador" as const, cerradoPor: null, cerradoPorNombre: null, cerradoEn: null };
    if (actual) {
      const confirmacion = updateDoc(doc(col(proyectoId, "ast"), actual.id), {
        ...limpio,
        ...cierre,
        actualizadoEn: ahora,
      });
      return { id: actual.id, confirmacion };
    }
    const ref = doc(col(proyectoId, "ast"));
    const confirmacion = setDoc(ref, {
      ...limpio,
      ...cierre,
      proyectoId,
      organizationId: autor.organizationId,
      creadoPor: autor.uid,
      creadoEn: ahora,
      actualizadoEn: ahora,
    });
    return { id: ref.id, confirmacion };
  },
};

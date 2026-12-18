import {
  collection,
  doc,
  setDoc,
  getDocs,
  getDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase";
import type { TotalCubicacion } from "../engines/cubicacionEngine";
import { sinUndefined } from "../utils/firestoreData";

const COLLECTION_NAME = "proyectos";

export interface GuardarCubicacionParams {
  organizationId: string;
  proyectoId: string;
  cubicacionId?: string; // Si no viene, se crea uno nuevo
  nombre: string;
  total: TotalCubicacion;
}

/**
 * Guarda el resultado completo de una cubicación en Firestore.
 * Ruta: proyectos/{proyectoId}/cubicaciones/{cubicacionId}
 */
export async function guardarCubicacion({
  organizationId,
  proyectoId,
  cubicacionId,
  nombre,
  total,
}: GuardarCubicacionParams): Promise<string> {
  const cubicacionesRef = collection(db, `${COLLECTION_NAME}/${proyectoId}/cubicaciones`);
  
  // Usar el ID proporcionado o generar uno nuevo
  const docRef = cubicacionId 
    ? doc(cubicacionesRef, cubicacionId) 
    : doc(cubicacionesRef);

  // Firestore rechaza `undefined`: se limpia todo el documento antes de guardarlo.
  const data = sinUndefined({
    id: docRef.id,
    organizationId,
    proyectoId,
    nombre,
    subtotalNeto: total.subtotalNeto,
    unidad: total.unidad,
    mermaPromedio: total.mermaPromedio,
    totalConMerma: total.totalConMerma,
    insumosTotales: total.insumosTotales,
    subtotalesPorUnidad: total.subtotalesPorUnidad ?? [],
    lineas: total.lineas,
    updatedAt: new Date().toISOString(),
  });

  await setDoc(docRef, data, { merge: true });
  return docRef.id;
}

/**
 * Migra las cubicaciones huérfanas de localStorage a Firestore
 */
export async function migrarCubicacionesLocales(organizationId: string, proyectoId: string) {
  if (typeof window === 'undefined') return 0;
  
  const claveLocal = `cubicaciones_borrador_${proyectoId}`;
  const dataLocal = localStorage.getItem(claveLocal);
  
  if (!dataLocal) return 0;
  
  try {
    const cubicacion = JSON.parse(dataLocal);
    await guardarCubicacion({
      organizationId,
      proyectoId,
      nombre: cubicacion.nombre || "Estudio Migrado (Local)",
      total: cubicacion.total
    });
    
    // Limpiar localstorage una vez subido exitosamente
    localStorage.removeItem(claveLocal);
    return 1;
  } catch (err) {
    console.error("Error migrando cubicaciones de localStorage", err);
    return 0;
  }
}

/**
 * Obtiene todas las cubicaciones guardadas de un proyecto.
 */
export async function obtenerCubicacionesProyecto(proyectoId: string) {
  const cubicacionesRef = collection(db, `${COLLECTION_NAME}/${proyectoId}/cubicaciones`);
  const q = query(cubicacionesRef, orderBy("updatedAt", "desc"));
  
  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => doc.data());
}

/**
 * Obtiene una cubicación específica por su ID.
 */
export async function obtenerCubicacion(proyectoId: string, cubicacionId: string) {
  const docRef = doc(db, `${COLLECTION_NAME}/${proyectoId}/cubicaciones`, cubicacionId);
  const snapshot = await getDoc(docRef);
  
  if (!snapshot.exists()) {
    throw new Error("Cubicación no encontrada");
  }
  
  return snapshot.data();
}

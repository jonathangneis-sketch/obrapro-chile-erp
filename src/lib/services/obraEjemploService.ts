/**
 * Obra de ejemplo — escritura y borrado por el servidor (Admin SDK).
 *
 * El contenido sale de `armarObraEjemplo` (puro). Aquí solo se persiste:
 *  - crear: un solo lote (todo o nada). El proyecto se escribe con `create`,
 *    que falla si ya existe: dos clics simultáneos no crean dos ejemplos ni
 *    pisan uno que la persona ya modificó.
 *  - borrar: solo si el documento es LA obra de ejemplo de la organización de
 *    la sesión (id determinístico + marca + organizationId). Se borra con sus
 *    subcolecciones (`recursiveDelete`).
 */
import { adminDb } from "@/lib/firebaseAdmin";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { armarObraEjemplo } from "@/lib/domain/proyectos/obraEjemplo";
import { esProyectoEjemplo, idObraEjemplo } from "@/lib/domain/proyectos/obraEjemploId";

/** Código gRPC de Firestore cuando `create` encuentra el documento ya escrito. */
const YA_EXISTE = 6;

export type ResultadoCrearObraEjemplo = { id: string; creada: boolean };
export type ResultadoBorrarObraEjemplo = { id: string; borrada: boolean };

export class ObraEjemploAjenaError extends Error {
  constructor() {
    super("Ese proyecto no es la obra de ejemplo de tu empresa.");
    this.name = "ObraEjemploAjenaError";
  }
}

export async function existeObraEjemplo(organizationId: string): Promise<boolean> {
  const id = idObraEjemplo(organizationId);
  const snap = await adminDb().collection("proyectos").doc(id).get();
  return snap.exists && esProyectoEjemplo({ id, ...(snap.data() ?? {}) });
}

export async function crearObraEjemplo(datos: {
  organizationId: string;
  uid: string;
  hoy: string;
  ahora: string;
}): Promise<ResultadoCrearObraEjemplo> {
  const obra = armarObraEjemplo(datos);
  const db = adminDb();
  const proyectoRef = db.collection("proyectos").doc(obra.id);

  const lote = db.batch();
  lote.create(proyectoRef, sinUndefined(obra.proyecto));
  for (const partida of obra.partidas) {
    lote.set(proyectoRef.collection("presupuesto_partidas").doc(partida.id), sinUndefined(partida));
  }
  lote.set(proyectoRef.collection("estados_de_pago").doc("ejemplo-edp-1"), sinUndefined(obra.edp));
  lote.set(proyectoRef.collection("contadores").doc("edp"), obra.contadorEdp);

  try {
    await lote.commit();
    return { id: obra.id, creada: true };
  } catch (error) {
    if ((error as { code?: unknown })?.code === YA_EXISTE) return { id: obra.id, creada: false };
    throw error;
  }
}

export async function borrarObraEjemplo(organizationId: string): Promise<ResultadoBorrarObraEjemplo> {
  const db = adminDb();
  const id = idObraEjemplo(organizationId);
  const ref = db.collection("proyectos").doc(id);
  const snap = await ref.get();
  if (!snap.exists) return { id, borrada: false };
  if (!esProyectoEjemplo({ id, ...(snap.data() ?? {}) }) || snap.data()?.organizationId !== organizationId) {
    throw new ObraEjemploAjenaError();
  }
  await db.recursiveDelete(ref);
  return { id, borrada: true };
}

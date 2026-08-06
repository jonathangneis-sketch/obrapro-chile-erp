/**
 * PlanillaElectricaRepository — persistencia de la Planilla Eléctrica SEC.
 *
 * Nivel de dato: **Proyecto** (nace y muere con la obra) — subcolección
 * `proyectos/{proyectoId}/planillas_electricas/{planillaId}`, patrón
 * canónico documentado en DATA_MODEL.md §3. Ya cubierta por el catch-all
 * `match /proyectos/{proyectoId}/{path=**}` de `firestore.rules` (lectura:
 * miembro de la organización dueña del proyecto; escritura: owner/editor) —
 * no requiere reglas nuevas.
 *
 * Fase 1 (Fundamentos): CRUD básico únicamente. `uploadDiagrama` y
 * `uploadMemoriaTecnica` (propuestos en el diseño original) se posponen a
 * las fases 4 y 5 — no tiene sentido escribir métodos de subida de
 * artefactos (diagrama SVG, memoria PDF) que todavía no existen; sería
 * código muerto desde el día uno.
 */

import { db } from "@/lib/firebase";
import { auth } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { getOrganizationId } from "./base";
import type { SECLicenseType } from "@/lib/domain/electric/secLicenseTypes";
import {
  crearHeaderVacio,
  crearTierraVacia,
  type PlanillaElectricaSEC,
} from "@/lib/domain/electric/secPlanillaTypes";

const colPath = (proyectoId: string) =>
  `proyectos/${proyectoId}/planillas_electricas`;

const docPath = (proyectoId: string, planillaId: string) =>
  `${colPath(proyectoId)}/${planillaId}`;

/** Construye una planilla nueva en blanco, lista para persistir o editar en el store. */
export function crearPlanillaVacia(
  proyectoId: string,
  organizationId: string,
  licenseType: SECLicenseType,
  createdBy: string,
): PlanillaElectricaSEC {
  const ahora = new Date().toISOString();
  return {
    id: "",
    proyectoId,
    organizationId,
    header: crearHeaderVacio(),
    licenseType,
    version: 1,
    tableros: [],
    alimentadores: [],
    tierra: crearTierraVacia(),
    cargasEspeciales: [],
    documentos: [],
    createdAt: ahora,
    updatedAt: ahora,
    createdBy,
    estado: "borrador",
  };
}

export class PlanillaElectricaRepository {
  /** Crea la planilla y devuelve su id (`planilla_${timestamp}`). */
  static async create(
    proyectoId: string,
    data: Omit<PlanillaElectricaSEC, "id">,
  ): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error("CRITICAL: No authenticated user.");

    const id = `planilla_${Date.now()}`;
    const ref = doc(db, docPath(proyectoId, id));
    await setDoc(ref, { ...data, id, _ts: serverTimestamp() });
    return id;
  }

  static async getById(
    proyectoId: string,
    planillaId: string,
  ): Promise<PlanillaElectricaSEC | null> {
    const ref = doc(db, docPath(proyectoId, planillaId));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as PlanillaElectricaSEC;
  }

  /** Actualiza con merge y bump automático de `version`/`updatedAt`. */
  static async update(
    proyectoId: string,
    planillaId: string,
    data: Partial<Omit<PlanillaElectricaSEC, "id" | "proyectoId" | "organizationId">>,
  ): Promise<void> {
    const ref = doc(db, docPath(proyectoId, planillaId));
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("Planilla no encontrada");

    const versionActual = (snap.data()?.version as number | undefined) ?? 1;
    await updateDoc(ref, {
      ...data,
      version: versionActual + 1,
      updatedAt: new Date().toISOString(),
      _ts: serverTimestamp(),
    });
  }

  static async listByProyecto(
    proyectoId: string,
  ): Promise<PlanillaElectricaSEC[]> {
    const snap = await getDocs(collection(db, colPath(proyectoId)));
    return snap.docs.map((d) => d.data() as PlanillaElectricaSEC);
  }

  static async delete(proyectoId: string, planillaId: string): Promise<void> {
    const ref = doc(db, docPath(proyectoId, planillaId));
    await deleteDoc(ref);
  }

  /** Helper de conveniencia — resuelve el organizationId del usuario activo. */
  static async resolveOrganizationId(): Promise<string> {
    const user = auth.currentUser;
    if (!user) throw new Error("CRITICAL: No authenticated user.");
    return getOrganizationId(user);
  }
}

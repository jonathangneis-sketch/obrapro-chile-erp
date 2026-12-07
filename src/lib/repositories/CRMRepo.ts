import { collection, query, where, getDocs, doc, getDoc, setDoc, orderBy } from "firebase/firestore";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { db } from "@/lib/firebase";
import { createDocument, updateDocument, getContextFromCurrentUser } from "./base";
import { PropuestaComercial } from "@/lib/domain/crm/models";
import type { OportunidadComercial, EtapaPipeline } from "@/types/crm";
import type { EstadoPropuesta } from "@/lib/domain/crm/models";

const PROPUESTAS_COLLECTION = "crm_propuestas";
const OPORTUNIDADES_COLLECTION = "crm_oportunidades";

// ─── Propuestas Comerciales ────────────────────────────────────────────────

/**
 * La colección `crm_propuestas` recibió documentos de dos pantallas con
 * formas distintas: el cotizador (`cliente{}`, `precioVenta`, estado en
 * MAYÚSCULAS) y el registro rápido (`clienteNombre`, `montoTotal`, estado
 * "Enviada"/"Aceptada"…). Al leer se unifican en una sola forma —la del modelo
 * de dominio— para que ninguna pantalla falle por un campo ausente.
 */
const ESTADO_CANONICO: Record<string, EstadoPropuesta> = {
  EN_PREPARACION: "EN_PREPARACION", ENVIADA: "ENVIADA", APROBADA: "APROBADA", RECHAZADA: "RECHAZADA",
  Borrador: "EN_PREPARACION", Enviada: "ENVIADA", Aceptada: "APROBADA", Rechazada: "RECHAZADA", Vencida: "ENVIADA",
};

export type PropuestaNormalizada = PropuestaComercial & { clienteNombre: string; montoTotal: number };

export function normalizarPropuesta(raw: Record<string, unknown> & { id: string }): PropuestaNormalizada {
  const clienteObj =
    raw.cliente && typeof raw.cliente === "object"
      ? (raw.cliente as { nombre?: unknown; contacto?: unknown })
      : undefined;
  const clienteNombre = String(raw.clienteNombre ?? clienteObj?.nombre ?? "");
  const monto: number = Number(raw.precioVenta ?? raw.montoTotal ?? 0) || 0;
  return {
    ...(raw as object),
    id: raw.id,
    cliente: clienteObj ?? { nombre: clienteNombre, contacto: "" },
    clienteNombre,
    descripcion: raw.descripcion ?? raw.proyecto ?? "",
    archivos: raw.archivos ?? [],
    items: raw.items ?? [],
    costoDirecto: Number(raw.costoDirecto ?? 0) || 0,
    gastosGenerales: Number(raw.gastosGenerales ?? 0) || 0,
    utilidad: Number(raw.utilidad ?? 0) || 0,
    impuestos: Number(raw.impuestos ?? 19) || 0,
    precioVenta: monto,
    montoTotal: monto,
    estado: ESTADO_CANONICO[String(raw.estado)] ?? "EN_PREPARACION",
    creadoEn: raw.creadoEn ?? raw.createdAt ?? "",
    actualizadoEn: raw.actualizadoEn ?? raw.updatedAt ?? "",
  } as unknown as PropuestaNormalizada;
}

export class CRMRepository {
  // ── Propuestas ──────────────────────────────────────────────────────────

  static async getAllPropuestas(): Promise<PropuestaNormalizada[]> {
    const context = await getContextFromCurrentUser();
    const q = query(
      collection(db, PROPUESTAS_COLLECTION),
      where("organizationId", "==", context.organizationId),
      orderBy("creadoEn", "desc"),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => normalizarPropuesta({ ...d.data(), id: d.id }));
  }

  static async getPropuestaById(id: string): Promise<PropuestaNormalizada | null> {
    const context = await getContextFromCurrentUser();
    const docRef = doc(db, PROPUESTAS_COLLECTION, id);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) return null;

    const data = docSnap.data() as PropuestaComercial;
    if (data.organizationId !== context.organizationId) throw new Error("Acceso denegado");

    return normalizarPropuesta({ ...data, id: docSnap.id });
  }

  static async createPropuesta(
    data: Omit<PropuestaComercial, "id" | "organizationId" | "creadoEn" | "actualizadoEn">,
  ): Promise<string> {
    // Firestore rechaza `undefined` (p. ej. un campo opcional vacío del formulario).
    const result = await createDocument<PropuestaComercial>(
      PROPUESTAS_COLLECTION,
      sinUndefined({
        ...data,
        creadoEn: new Date().toISOString(),
        actualizadoEn: new Date().toISOString(),
      }) as Omit<
        PropuestaComercial,
        "organizationId" | "createdAt" | "updatedAt"
      >,
    );
    return result.id;
  }

  static async updatePropuesta(
    id: string,
    data: Partial<Omit<PropuestaComercial, "id" | "organizationId" | "creadoEn">>,
  ): Promise<void> {
    await updateDocument<PropuestaComercial>(PROPUESTAS_COLLECTION, id, sinUndefined({
      ...data,
      actualizadoEn: new Date().toISOString(),
    }));
  }

  // ── Oportunidades Comerciales (Pipeline CRM) ───────────────────────────

  static async getOportunidades(organizationId: string): Promise<OportunidadComercial[]> {
    const q = query(
      collection(db, OPORTUNIDADES_COLLECTION),
      where("organizationId", "==", organizationId),
    );
    const snapshot = await getDocs(q);
    // where + orderBy exigiría un índice compuesto que no está declarado
    // (crm_oportunidades): sin él la consulta falla en producción. Se ordena en memoria.
    const aMs = (v: unknown): number => {
      if (typeof v === "number") return v;
      if (typeof v === "string") {
        const t = new Date(v).getTime();
        return Number.isFinite(t) ? t : 0;
      }
      return 0;
    };
    return snapshot.docs
      .map((d) => ({ ...d.data(), id: d.id } as OportunidadComercial))
      .sort((a, b) => aMs((b as unknown as Record<string, unknown>).creadoEn) - aMs((a as unknown as Record<string, unknown>).creadoEn));
  }

  static async saveOportunidad(
    organizationId: string,
    oportunidad: OportunidadComercial,
  ): Promise<void> {
    const docRef = doc(db, OPORTUNIDADES_COLLECTION, oportunidad.id);
    await setDoc(docRef, sinUndefined({ ...oportunidad, organizationId }), { merge: true });
  }

  static async updateOportunidadEtapa(id: string, etapa: EtapaPipeline): Promise<void> {
    await updateDocument<OportunidadComercial>(OPORTUNIDADES_COLLECTION, id, {
      etapaActual: etapa,
      actualizadoEn: Date.now(),
    });
  }
}

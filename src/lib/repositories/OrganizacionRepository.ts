import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

/**
 * Campos del perfil de empresa que la pantalla "Perfil de Empresa" puede escribir.
 *
 * ⚠ CORREGIDO 2026-09-30 — `updatePerfil` escribía TODO lo que recibía, y la
 * página le pasaba el documento completo de la organización (`{...perfil}`),
 * incluidos `members`, `plan` y demás campos de gobierno. Consecuencias: (1) si
 * entre la carga y el guardado alguien se unía a la organización, el `members`
 * viejo no coincidía con el actual y las Firestore Rules rechazaban el guardado
 * con "Missing or insufficient permissions"; (2) cualquier campo extra que
 * alguien inyectara por consola viajaba al documento de la organización. Ahora
 * solo se persiste esta lista. Son los campos que lee el resto del sistema
 * (DTE/facturación, Previred, contratos y finiquitos, portada de PDFs).
 */
export const CAMPOS_PERFIL_EMPRESA = [
  "razonSocial",
  "rut",
  "giro",
  "codigoActividadSII",
  "direccion",
  "comuna",
  "region",
  "telefono",
  "email",
  // Correo de RR.HH. (2026-12-09): destino de los avisos de vencimientos y plazos
  // legales; si falta, los cron usan el de un administrador de la organización.
  "emailRrhh",
  "website",
  "logo",
  "representanteLegal",
  "cargoRL",
  // Agregados 2026-10-08 — menciones del contrato (Art. 10 N°1 CT: RUT de
  // quien comparece por el empleador) y parámetros previsionales de la
  // empresa que la liquidación necesita: organismo de la Ley 16.744, tasa
  // adicional diferenciada (DS 67/DS 110) y Caja de Compensación.
  "rutRepresentanteLegal",
  "organismoLey16744",
  "tasaCotizacionAdicional",
  "cajaCompensacion",
  // Logo procesado para documentos (PNG/JPEG base64, ver lib/utils/logoEmpresa.ts).
  "logoDocumento",
] as const;

export type CampoPerfilEmpresa = (typeof CAMPOS_PERFIL_EMPRESA)[number];

/**
 * Campos del perfil que se LEEN en la pantalla pero que el cliente ya no puede
 * escribir: las Firestore Rules los bloquean (dic-2026, N-03) porque reciben las
 * denuncias Ley Karin y las solicitudes ARCOP. Se cambian por
 * `PUT /api/org/contactos` (solo SUPER_ADMIN/ADMIN/RRHH, con auditoría).
 */
export const CAMPOS_PERFIL_SOLO_SERVIDOR: readonly CampoPerfilEmpresa[] = [
  "emailRrhh",
  // RUT (30-dic-2026): es único entre empresas (`rut_empresas`). Se cambia por
  // `PUT /api/org/rut`, que reclama el nuevo y libera el anterior en una
  // transacción. Escrito desde el cliente saltaba esa unicidad.
  "rut",
];

export class OrganizacionRepository {
  // --- Perfil de la Organización ---
  async getPerfil(orgId: string) {
    const docRef = doc(db, "organizaciones", orgId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  }

  async updatePerfil(orgId: string, data: Partial<Record<CampoPerfilEmpresa, string>>) {
    const docRef = doc(db, "organizaciones", orgId);
    const limpio: Record<string, string> = {};
    for (const campo of CAMPOS_PERFIL_EMPRESA) {
      // Nunca se envía al SDK de cliente: la regla rechazaría TODO el guardado.
      if (CAMPOS_PERFIL_SOLO_SERVIDOR.includes(campo)) continue;
      const valor = data[campo];
      if (typeof valor === "string") limpio[campo] = valor.trim();
    }
    await setDoc(
      docRef,
      {
        ...limpio,
        actualizadoEn: serverTimestamp(),
      },
      { merge: true },
    );
  }

  // --- Documentos ---
  async listDocumentos(orgId: string) {
    try {
      const q = query(
        collection(db, "organizaciones", orgId, "documentos"),
        orderBy("creadoEn", "desc"),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      // Fallback without orderBy if index is missing
      const fallbackQ = query(
        collection(db, "organizaciones", orgId, "documentos"),
      );
      const fallbackSnap = await getDocs(fallbackQ);
      return fallbackSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
  }

  async saveDocumento<T extends object>(orgId: string, data: T) {
    const docRef = await addDoc(
      collection(db, "organizaciones", orgId, "documentos"),
      {
        ...data,
        creadoEn: serverTimestamp(),
      },
    );
    return { id: docRef.id, ...data };
  }

  // --- Sucursales ---
  async listSucursales(orgId: string) {
    const q = query(collection(db, "organizaciones", orgId, "sucursales"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async saveSucursal<T extends object>(orgId: string, data: T) {
    const docRef = await addDoc(
      collection(db, "organizaciones", orgId, "sucursales"),
      {
        ...data,
        creadoEn: serverTimestamp(),
      },
    );
    return { id: docRef.id, ...data };
  }
}

export const organizacionRepository = new OrganizacionRepository();

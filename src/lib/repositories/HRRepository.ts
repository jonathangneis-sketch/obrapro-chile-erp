import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getOrganizationId } from "./base";
import type { AsistenciaDiaria, LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const ASISTENCIA_COLLECTION = "asistencia_diaria";
const LIQUIDACIONES_COLLECTION = "liquidaciones_sueldo";

/** Datos de entrada para registrar asistencia — el resto lo completa el repositorio. */
type RegistroAsistenciaInput = Omit<AsistenciaDiaria, "id" | "organizationId" | "actualizadoEn"> & {
  id?: string;
};

/** Datos de entrada para generar una liquidación — el resto lo completa el repositorio. */
type LiquidacionInput = Omit<LiquidacionSueldo, "id" | "organizationId" | "generadaEn"> & {
  id?: string;
};

export class HRRepository {
  /**
   * Registra (o sobrescribe) la asistencia diaria de un trabajador.
   * Id determinístico `${trabajadorId}_${fecha}`: un mismo día nunca genera
   * dos documentos, así que corregir un registro es simplemente volver a
   * llamar a este método con el mismo trabajador y fecha.
   *
   * `organizationId` se resuelve server-side desde el custom claim del JWT
   * del usuario autenticado (mismo patrón que APURepository.savePresupuesto)
   * — nunca se acepta un organizationId enviado por el cliente, así el
   * multi-tenancy queda estanco también para datos de RRHH.
   */
  async registrarAsistencia(registro: RegistroAsistenciaInput, user: User): Promise<AsistenciaDiaria> {
    const organizationId = await getOrganizationId(user);
    const id = registro.id || `${registro.trabajadorId}_${registro.fecha}`;

    const payload: AsistenciaDiaria = {
      ...registro,
      id,
      organizationId,
      actualizadoEn: new Date().toISOString(),
    };

    const batch = writeBatch(db);
    const docRef = doc(db, ASISTENCIA_COLLECTION, id);
    batch.set(docRef, { ...payload, _syncedAt: serverTimestamp() });
    await batch.commit();

    return payload;
  }

  /**
   * Registra la asistencia de TODOS los trabajadores de un día en una sola
   * operación atómica — 1 writeBatch, N documentos, 1 commit. Evita que un
   * corte de red a mitad de guardado deje el día parcialmente registrado
   * (algunos trabajadores guardados y otros no).
   *
   * `organizationId` se resuelve UNA sola vez (no por trabajador) y se
   * inyecta server-side igual que en `registrarAsistencia`.
   */
  async registrarAsistenciaDiaMasivo(
    registros: RegistroAsistenciaInput[],
    user: User
  ): Promise<AsistenciaDiaria[]> {
    if (registros.length === 0) return [];

    const organizationId = await getOrganizationId(user);
    const ahora = new Date().toISOString();
    const batch = writeBatch(db);

    const payloads: AsistenciaDiaria[] = registros.map((registro) => {
      const id = registro.id || `${registro.trabajadorId}_${registro.fecha}`;
      const payload: AsistenciaDiaria = {
        ...registro,
        id,
        organizationId,
        actualizadoEn: ahora,
      };
      const docRef = doc(db, ASISTENCIA_COLLECTION, id);
      batch.set(docRef, { ...payload, _syncedAt: serverTimestamp() });
      return payload;
    });

    await batch.commit();
    return payloads;
  }

  /** Obtiene un registro de asistencia puntual por trabajador y fecha (YYYY-MM-DD). */
  async getAsistencia(trabajadorId: string, fecha: string): Promise<AsistenciaDiaria | null> {
    const docRef = doc(db, ASISTENCIA_COLLECTION, `${trabajadorId}_${fecha}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as AsistenciaDiaria;
  }

  /** Lista la asistencia de un trabajador dentro de un periodo "YYYY-MM" (para liquidar el mes). */
  async getAsistenciaPorTrabajadorYPeriodo(trabajadorId: string, periodo: string): Promise<AsistenciaDiaria[]> {
    const q = query(
      collection(db, ASISTENCIA_COLLECTION),
      where("trabajadorId", "==", trabajadorId),
      where("fecha", ">=", `${periodo}-01`),
      where("fecha", "<=", `${periodo}-31`),
      orderBy("fecha", "asc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AsistenciaDiaria);
  }

  /**
   * Persiste la liquidación mensual de un trabajador como documento único
   * por periodo — id determinístico `${trabajadorId}_${periodo}`, así
   * re-generar la liquidación del mismo mes nunca duplica documentos.
   *
   * `organizationId` se resuelve server-side igual que en
   * `registrarAsistencia` — el cliente nunca decide a qué organización
   * pertenece la liquidación que está guardando.
   */
  async saveLiquidacion(liquidacion: LiquidacionInput, user: User): Promise<LiquidacionSueldo> {
    const organizationId = await getOrganizationId(user);
    const id = liquidacion.id || `${liquidacion.trabajadorId}_${liquidacion.periodo}`;

    const payload: LiquidacionSueldo = {
      ...liquidacion,
      id,
      organizationId,
      generadaEn: new Date().toISOString(),
    };

    const batch = writeBatch(db);
    const docRef = doc(db, LIQUIDACIONES_COLLECTION, id);
    batch.set(docRef, { ...payload, _syncedAt: serverTimestamp() });
    await batch.commit();

    return payload;
  }

  /** Obtiene la liquidación de un trabajador en un periodo "YYYY-MM" puntual. */
  async getLiquidacion(trabajadorId: string, periodo: string): Promise<LiquidacionSueldo | null> {
    const docRef = doc(db, LIQUIDACIONES_COLLECTION, `${trabajadorId}_${periodo}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as LiquidacionSueldo;
  }

  /** Lista todas las liquidaciones de una organización para un periodo "YYYY-MM" (nómina del mes). */
  async listLiquidacionesPorPeriodo(organizationId: string, periodo: string): Promise<LiquidacionSueldo[]> {
    const q = query(
      collection(db, LIQUIDACIONES_COLLECTION),
      where("organizationId", "==", organizationId),
      where("periodo", "==", periodo),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LiquidacionSueldo);
  }
}

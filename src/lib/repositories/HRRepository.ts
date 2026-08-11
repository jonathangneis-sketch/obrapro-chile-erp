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
  increment,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getOrganizationId } from "./base";
import type {
  AsistenciaDiaria,
  LiquidacionSueldo,
} from "@/lib/domain/hr/remuneracionesTypes";
import { updateDoc } from "firebase/firestore";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import { RrhhComplianceService } from "@/lib/services/RrhhComplianceService";

const ASISTENCIA_COLLECTION = "asistencia_diaria";
const LIQUIDACIONES_COLLECTION = "liquidaciones_sueldo";

/** Datos de entrada para registrar asistencia — el resto lo completa el repositorio. */
type RegistroAsistenciaInput = Omit<
  AsistenciaDiaria,
  "id" | "organizationId" | "actualizadoEn"
> & {
  id?: string;
  sueldoBase?: number; // Para cálculo de costo
};

/** Datos de entrada para generar una liquidación — el resto lo completa el repositorio. */
type LiquidacionInput = Omit<
  LiquidacionSueldo,
  "id" | "organizationId" | "generadaEn"
> & {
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
  async registrarAsistencia(
    registro: RegistroAsistenciaInput,
    proyectoId: string,
    user: User,
  ): Promise<AsistenciaDiaria> {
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

    // Lógica para acumulación de costo (simplificada)
    // Para no hacer esto muy largo, delegamos el cálculo masivo al batch masivo o lo hacemos aquí.
    let oldCost = 0;
    let oldPartida = "";
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const oldData = snap.data() as AsistenciaDiaria;
      oldPartida = oldData.partidaId || "";
      if (oldData.estado === "presente") {
        // approx (asumiremos que sueldoBase viene inyectado si es conocido)
        oldCost = (registro.sueldoBase || 0) / 30;
      }
    }

    const newCost =
      registro.estado === "presente" ? (registro.sueldoBase || 0) / 30 : 0;

    batch.set(docRef, { ...payload, _syncedAt: serverTimestamp() });

    // Impactar presupuesto si hubo cambio de costo o partida
    if (registro.partidaId === oldPartida) {
      if (registro.partidaId && newCost - oldCost !== 0) {
        const pRef = doc(
          db,
          "proyectos",
          proyectoId,
          "presupuesto_partidas",
          registro.partidaId,
        );
        batch.update(pRef, {
          costoIncurridoManoObra: increment(newCost - oldCost),
          costoIncurridoTotal: increment(newCost - oldCost),
        });
      }
    } else {
      // Revertir en partida vieja
      if (oldPartida && oldCost > 0) {
        const pRef = doc(
          db,
          "proyectos",
          proyectoId,
          "presupuesto_partidas",
          oldPartida,
        );
        batch.update(pRef, {
          costoIncurridoManoObra: increment(-oldCost),
          costoIncurridoTotal: increment(-oldCost),
        });
      }
      // Sumar en partida nueva
      if (registro.partidaId && newCost > 0) {
        const pRef = doc(
          db,
          "proyectos",
          proyectoId,
          "presupuesto_partidas",
          registro.partidaId,
        );
        batch.update(pRef, {
          costoIncurridoManoObra: increment(newCost),
          costoIncurridoTotal: increment(newCost),
        });
      }
    }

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
    proyectoId: string,
    registros: RegistroAsistenciaInput[],
    user: User,
  ): Promise<AsistenciaDiaria[]> {
    if (registros.length === 0) return [];

    const organizationId = await getOrganizationId(user);
    const ahora = new Date().toISOString();
    const batch = writeBatch(db);

    // Leer todos los registros existentes primero para calcular el delta
    const docs = await Promise.all(
      registros.map((r) => {
        const id = r.id || `${r.trabajadorId}_${r.fecha}`;
        return getDoc(doc(db, ASISTENCIA_COLLECTION, id));
      }),
    );

    const payloads: AsistenciaDiaria[] = registros.map((registro, idx) => {
      const id = registro.id || `${registro.trabajadorId}_${registro.fecha}`;
      const payload: AsistenciaDiaria = {
        ...registro,
        id,
        organizationId,
        actualizadoEn: ahora,
      };
      const docRef = doc(db, ASISTENCIA_COLLECTION, id);
      batch.set(docRef, { ...payload, _syncedAt: serverTimestamp() });

      // Impactar presupuesto
      const snap = docs[idx];
      let oldCost = 0;
      let oldPartida = "";
      if (snap.exists()) {
        const oldData = snap.data() as AsistenciaDiaria;
        oldPartida = oldData.partidaId || "";
        if (oldData.estado === "presente") {
          oldCost = (registro.sueldoBase || 0) / 30;
        }
      }

      const newCost =
        registro.estado === "presente" ? (registro.sueldoBase || 0) / 30 : 0;

      if (registro.partidaId === oldPartida) {
        if (registro.partidaId && newCost - oldCost !== 0) {
          const pRef = doc(
            db,
            "proyectos",
            proyectoId,
            "presupuesto_partidas",
            registro.partidaId,
          );
          batch.update(pRef, {
            costoIncurridoManoObra: increment(newCost - oldCost),
            costoIncurridoTotal: increment(newCost - oldCost),
          });
        }
      } else {
        if (oldPartida && oldCost > 0) {
          const pRef = doc(
            db,
            "proyectos",
            proyectoId,
            "presupuesto_partidas",
            oldPartida,
          );
          batch.update(pRef, {
            costoIncurridoManoObra: increment(-oldCost),
            costoIncurridoTotal: increment(-oldCost),
          });
        }
        if (registro.partidaId && newCost > 0) {
          const pRef = doc(
            db,
            "proyectos",
            proyectoId,
            "presupuesto_partidas",
            registro.partidaId,
          );
          batch.update(pRef, {
            costoIncurridoManoObra: increment(newCost),
            costoIncurridoTotal: increment(newCost),
          });
        }
      }

      return payload;
    });

    await batch.commit();
    return payloads;
  }

  /** Obtiene un registro de asistencia puntual por trabajador y fecha (YYYY-MM-DD). */
  async getAsistencia(
    trabajadorId: string,
    fecha: string,
  ): Promise<AsistenciaDiaria | null> {
    const docRef = doc(db, ASISTENCIA_COLLECTION, `${trabajadorId}_${fecha}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as AsistenciaDiaria;
  }

  /** Lista la asistencia de un trabajador dentro de un periodo "YYYY-MM" (para liquidar el mes). */
  async getAsistenciaPorTrabajadorYPeriodo(
    trabajadorId: string,
    periodo: string,
  ): Promise<AsistenciaDiaria[]> {
    const q = query(
      collection(db, ASISTENCIA_COLLECTION),
      where("trabajadorId", "==", trabajadorId),
      where("fecha", ">=", `${periodo}-01`),
      where("fecha", "<=", `${periodo}-31`),
      orderBy("fecha", "asc"),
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
  async saveLiquidacion(
    liquidacion: LiquidacionInput,
    user: User,
  ): Promise<LiquidacionSueldo> {
    const organizationId = await getOrganizationId(user);
    const id =
      liquidacion.id || `${liquidacion.trabajadorId}_${liquidacion.periodo}`;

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
  async getLiquidacion(
    trabajadorId: string,
    periodo: string,
  ): Promise<LiquidacionSueldo | null> {
    const docRef = doc(
      db,
      LIQUIDACIONES_COLLECTION,
      `${trabajadorId}_${periodo}`,
    );
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as LiquidacionSueldo;
  }

  /** Lista todas las liquidaciones de la organización (archivo histórico, vista de nómina). */
  async listLiquidaciones(
    organizationId: string,
  ): Promise<LiquidacionSueldo[]> {
    const q = query(
      collection(db, LIQUIDACIONES_COLLECTION),
      where("organizationId", "==", organizationId),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LiquidacionSueldo);
  }

  /** Lista todas las liquidaciones de una organización para un periodo "YYYY-MM" (nómina del mes). */
  async listLiquidacionesPorPeriodo(
    organizationId: string,
    periodo: string,
  ): Promise<LiquidacionSueldo[]> {
    const q = query(
      collection(db, LIQUIDACIONES_COLLECTION),
      where("organizationId", "==", organizationId),
      where("periodo", "==", periodo),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LiquidacionSueldo);
  }

  /**
   * Activa un trabajador validando que cumpla toda la normativa (contrato, ODI, etc.)
   */
  async activateWorker(
    trabajadorId: string,
    contratoId: string,
    user: User,
  ): Promise<void> {
    const organizationId = await getOrganizationId(user);
    const trabajadorRef = doc(db, "trabajadores", trabajadorId);
    const contratoRef = doc(db, "contratos_trabajo", contratoId);

    const [trabSnap, contratoSnap] = await Promise.all([
      getDoc(trabajadorRef),
      getDoc(contratoRef),
    ]);

    if (!trabSnap.exists() || !contratoSnap.exists()) {
      throw new Error("ComplianceError: Trabajador o contrato no encontrado.");
    }

    const trabajador = trabSnap.data() as Trabajador;
    const contrato = contratoSnap.data() as ContratoTrabajo;

    if (trabajador.organizationId !== organizationId) {
       throw new Error("ComplianceError: Permisos insuficientes para activar trabajador.");
    }

    RrhhComplianceService.validateWorkerBeforeActivation(trabajador, contrato);

    await updateDoc(trabajadorRef, {
      estado: "activo",
      proyectoId: contrato.proyectoId,
    });
  }

  /**
   * Marca asistencia verificando previamente reglas de negocio.
   */
  async markAttendance(
    registro: RegistroAsistenciaInput,
    proyectoId: string,
    user: User,
    geocercaRequerida?: { lat: number; lng: number; radio: number }
  ): Promise<AsistenciaDiaria> {
    const trabajadorRef = doc(db, "trabajadores", registro.trabajadorId);
    const trabajadorSnap = await getDoc(trabajadorRef);
    if (!trabajadorSnap.exists()) {
      throw new Error("ComplianceError: Trabajador no encontrado para marcar asistencia.");
    }
    
    const trabajador = trabajadorSnap.data() as Trabajador;
    
    // Si viene desde móvil puede traer la lat/lng en el registro
    const lat = (registro as any).geocerca?.lat;
    const lng = (registro as any).geocerca?.lng;

    RrhhComplianceService.validateAttendanceBeforeMark(trabajador, proyectoId, lat, lng, geocercaRequerida);

    return await this.registrarAsistencia(registro, proyectoId, user);
  }
}

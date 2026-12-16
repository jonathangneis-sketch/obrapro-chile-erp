import { db } from "../firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  writeBatch,
  serverTimestamp,
  increment,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { getOrganizationId } from "./base";
import { sinUndefined } from "@/lib/utils/firestoreData";
import { motivoLiquidacionCerrada } from "@/lib/domain/hr/liquidacionCerrada";
import type {
  AsistenciaDiaria,
  LiquidacionSueldo,
} from "@/lib/domain/hr/remuneracionesTypes";
import { updateDoc, setDoc } from "firebase/firestore";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import { RrhhComplianceService } from "@/lib/services/RrhhComplianceService";
import {
  calcularCostoDia,
  calcularDeltaImputacion,
} from "@/lib/domain/hr/costoManoObra";
import { debeEstimarCostoDeAsistencia } from "@/lib/domain/hr/costoLaboralLiquidacion";

const ASISTENCIA_COLLECTION = "asistencia_diaria";
const LIQUIDACIONES_COLLECTION = "liquidaciones_sueldo";
const PERIODOS_CERRADOS_COLLECTION = "rrhh_periodos_cerrados";

/** Datos de entrada para registrar asistencia — el resto lo completa el repositorio. */
export type RegistroAsistenciaInput = Omit<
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

    batch.set(
      docRef,
      sinUndefined({ ...payload, _syncedAt: serverTimestamp() }),
    );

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

    // ── IMPUTACIÓN DE MANO DE OBRA A LA PARTIDA (2026-08-13) ──────────────────
    //
    // Estas lecturas YA se hacían —el comentario de arriba decía "para calcular
    // el delta"— pero el resultado se descartaba: el método solo hacía
    // `batch.set` del registro. Se pagaban N lecturas de Firestore por guardado
    // y no se usaba ninguna, y la mano de obra NUNCA llegaba al costo de la
    // partida. En una obra de construcción la MO es 30-40% del costo directo,
    // así que el "costo real" que mostraba el sistema excluía casi la mitad.
    //
    // Ahora el delta se calcula de verdad. Es imprescindible que sea un DELTA y
    // no una suma: la asistencia se corrige (presente → ausente, o cambio de
    // partida), y sin delta cada corrección apilaría costo nuevo sobre el
    // anterior, inflando la partida de forma irreversible.
    //
    // El cuánto cuesta un día lo decide `calcularCostoDia` (dominio, testeado),
    // no este repositorio: acá solo se persiste.
    const acumuladoPorPartida = new Map<string, number>();

    // ── LA LIQUIDACIÓN MANDA (dic-2026) ───────────────────────────────────────
    // La asistencia solo ESTIMA el costo de un trabajador y mes mientras no
    // exista su liquidación. Cuando la liquidación existe, su costo real ya está
    // en la obra (lo registra el servidor y retira la estimación): sumar además
    // el costo del día contaría la mano de obra dos veces. Un día ya marcado
    // como reemplazado no vuelve a estimar; un día nuevo de un mes ya liquidado
    // tampoco (se consulta la liquidación; si el rol no puede leerla, se estima).
    const liquidacionExiste = new Map<string, boolean>();
    const claveLiq = (r: RegistroAsistenciaInput) => `${r.trabajadorId}_${r.fecha.slice(0, 7)}`;
    const porConsultar = new Set<string>();
    registros.forEach((r, idx) => {
      const previa = docs[idx].exists()
        ? (docs[idx].data() as { costoReemplazadoPorLiquidacion?: string })
        : undefined;
      if (!previa?.costoReemplazadoPorLiquidacion) porConsultar.add(claveLiq(r));
    });
    await Promise.all(
      [...porConsultar].map(async (clave) => {
        try {
          const snap = await getDoc(doc(db, LIQUIDACIONES_COLLECTION, clave));
          liquidacionExiste.set(clave, snap.exists());
        } catch {
          // Sin permiso para leer nómina (p. ej. jefe de terreno): se asume sin liquidación.
          liquidacionExiste.set(clave, false);
        }
      }),
    );

    const payloads: AsistenciaDiaria[] = registros.map((registro, idx) => {
      const id = registro.id || `${registro.trabajadorId}_${registro.fecha}`;
      const payload: AsistenciaDiaria = {
        ...registro,
        id,
        organizationId,
        // Proyecto al que se imputó el día: permite retirar la estimación de la
        // partida correcta cuando se liquida el mes.
        proyectoId,
        actualizadoEn: ahora,
      };

      const previo = docs[idx];
      const dataPrevia = previo.exists()
        ? (previo.data() as AsistenciaDiaria & {
            costoImputado?: number;
            costoReemplazadoPorLiquidacion?: string;
          })
        : undefined;
      const reemplazadoPor = dataPrevia?.costoReemplazadoPorLiquidacion;
      const estimar = debeEstimarCostoDeAsistencia({
        previoReemplazado: !!reemplazadoPor,
        liquidacionExiste: liquidacionExiste.get(claveLiq(registro)) === true,
      });

      const costoNuevo = estimar
        ? calcularCostoDia({
            sueldoBase: registro.sueldoBase ?? 0,
            estado: registro.estado,
            horasExtras: registro.horasExtras,
            fecha: registro.fecha,
          }).total
        : 0;

      for (const mov of calcularDeltaImputacion({
        // Se usa el costo REALMENTE imputado la vez anterior, no uno
        // recalculado: si las tasas o el sueldo cambiaron desde entonces, un
        // recálculo dejaría un residuo permanente en la partida.
        costoAnterior: dataPrevia?.costoImputado ?? 0,
        partidaAnterior: dataPrevia?.partidaId,
        costoNuevo,
        partidaNueva: registro.partidaId,
      })) {
        acumuladoPorPartida.set(
          mov.partidaId,
          (acumuladoPorPartida.get(mov.partidaId) ?? 0) + mov.delta,
        );
      }

      const docRef = doc(db, ASISTENCIA_COLLECTION, id);
      // `costoImputado` se persiste para que la próxima corrección sepa qué
      // revertir. Sin él, el delta no sería reconstruible.
      batch.set(
        docRef,
        sinUndefined({
          ...payload,
          costoImputado: costoNuevo,
          // El marcador se conserva: el mes ya fue liquidado.
          ...(reemplazadoPor
            ? { costoReemplazadoPorLiquidacion: reemplazadoPor }
            : !estimar
              ? { costoReemplazadoPorLiquidacion: `${registro.trabajadorId}_${registro.fecha.slice(0, 7)}` }
              : {}),
          _syncedAt: serverTimestamp(),
        }),
      );

      return payload;
    });

    // Los movimientos se agrupan por partida antes de escribir: una cuadrilla
    // de 20 personas en la misma partida produce 1 escritura, no 20. Firestore
    // limita el batch a 500 operaciones.
    for (const [partidaId, delta] of acumuladoPorPartida) {
      if (delta === 0) continue;
      batch.update(
        doc(db, "proyectos", proyectoId, "presupuesto_partidas", partidaId),
        {
          costoIncurridoManoObra: increment(delta),
          costoIncurridoTotal: increment(delta),
          actualizadoEn: serverTimestamp(),
        },
      );
    }

    await batch.commit();
    return payloads;
  }

  /** Obtiene un registro de asistencia puntual por trabajador y fecha (YYYY-MM-DD). */
  async getAsistencia(
    trabajadorId: string,
    fecha: string,
    organizationId: string,
  ): Promise<AsistenciaDiaria | null> {
    const docRef = doc(db, ASISTENCIA_COLLECTION, `${trabajadorId}_${fecha}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data() as AsistenciaDiaria;
    if (data.organizationId !== organizationId) return null; // Previene lectura cruzada
    return data;
  }

  /** Lista la asistencia de un trabajador dentro de un periodo "YYYY-MM" (para liquidar el mes). */
  async getAsistenciaPorTrabajadorYPeriodo(
    trabajadorId: string,
    periodo: string,
    organizationId: string,
  ): Promise<AsistenciaDiaria[]> {
    const q = query(
      collection(db, ASISTENCIA_COLLECTION),
      where("organizationId", "==", organizationId),
      where("trabajadorId", "==", trabajadorId),
    );
    // Periodo filtrado en cliente: equality + rango + orderBy sobre `fecha`
    // requeriría un índice compuesto no declarado, y el fallo lo tragaba
    // ComplianceGate (la imputación caía siempre en "mo_general").
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as AsistenciaDiaria)
      .filter(
        (a) => typeof a.fecha === "string" && a.fecha.startsWith(`${periodo}-`),
      )
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }

  /**
   * Persiste la liquidación mensual de un trabajador como documento único
   * por periodo — id determinístico `${trabajadorId}_${periodo}`, así
   * re-generar la liquidación del mismo mes nunca duplica documentos.
   *
   * `organizationId` se resuelve server-side igual que en
   * `registrarAsistencia` — el cliente nunca decide a qué organización
   * pertenece la liquidación que está guardando.
   *
   * ── Guarda de no-regresión (28-ago-2026) ──────────────────────────────
   * El id determinístico evita duplicados, pero combinado con `set()` sin
   * `merge` convertía cada re-guardado en una SOBRESCRITURA TOTAL. Volver a
   * pulsar "Cerrar Nómina" sobre un mes ya emitido reescribía el documento
   * con `estado: "borrador"` y sin `firmadaEn`, `firmaIp`, `contenidoHash`,
   * `pdfHash` ni `emitidaEn`: destruía la firma electrónica que el trabajador
   * había puesto desde el portal y el hash que permite verificar el PDF.
   * Irrecuperable, silencioso, y con un botón a un clic de distancia.
   *
   * Una liquidación emitida o firmada es un documento laboral cerrado: si hay
   * que corregirla, se anula y se emite una nueva, no se reescribe encima.
   * Por eso acá se lee antes de escribir y se rechaza el sobreescrito.
   */
  async saveLiquidacion(
    liquidacion: LiquidacionInput,
    user: User,
  ): Promise<LiquidacionSueldo> {
    const organizationId = await getOrganizationId(user);

    // Validar que el período no esté cerrado
    const cerrado = await this.isPeriodoCerrado(
      organizationId,
      liquidacion.periodo,
    );
    if (cerrado) {
      throw new Error(
        `El período ${liquidacion.periodo} está cerrado. No se pueden generar ni modificar liquidaciones.`,
      );
    }

    const id =
      liquidacion.id || `${liquidacion.trabajadorId}_${liquidacion.periodo}`;

    const docRef = doc(db, LIQUIDACIONES_COLLECTION, id);

    const existente = await getDoc(docRef);
    if (existente.exists()) {
      const previa = existente.data() as LiquidacionSueldo;
      const motivo = motivoLiquidacionCerrada(previa);
      if (motivo) {
        throw new Error(
          `No se puede sobrescribir la liquidación de ${previa.trabajadorNombre ?? liquidacion.trabajadorId} ` +
            `del período ${previa.periodo}: ${motivo}. Si hay que corregirla, anúlala y emite una nueva.`,
        );
      }
    }

    const payload: LiquidacionSueldo = {
      ...liquidacion,
      id,
      organizationId,
      generadaEn: new Date().toISOString(),
    };

    const batch = writeBatch(db);
    batch.set(
      docRef,
      sinUndefined({ ...payload, _syncedAt: serverTimestamp() }),
    );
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
   * Liquidaciones de UN trabajador (todos los periodos emitidos), más
   * reciente primero — usado por el Certificado de Cotizaciones Previsionales
   * (DS49/DS01, ver `cotizacionesPagadas.ts`) para acotar el rango de
   * periodos que el usuario elige sin traer la nómina completa de la
   * organización.
   */
  async listLiquidacionesPorTrabajador(
    organizationId: string,
    trabajadorId: string,
  ): Promise<LiquidacionSueldo[]> {
    const q = query(
      collection(db, LIQUIDACIONES_COLLECTION),
      where("organizationId", "==", organizationId),
      where("trabajadorId", "==", trabajadorId),
      limit(120), // ~10 años de liquidaciones mensuales: suficiente y acotado
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LiquidacionSueldo)
      .sort((a, b) => b.periodo.localeCompare(a.periodo));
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
      throw new Error(
        "ComplianceError: Permisos insuficientes para activar trabajador.",
      );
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
    geocercaRequerida?: { lat: number; lng: number; radio: number },
  ): Promise<AsistenciaDiaria> {
    const trabajadorRef = doc(db, "trabajadores", registro.trabajadorId);
    const trabajadorSnap = await getDoc(trabajadorRef);
    if (!trabajadorSnap.exists()) {
      throw new Error(
        "ComplianceError: Trabajador no encontrado para marcar asistencia.",
      );
    }

    const trabajador = trabajadorSnap.data() as Trabajador;

    // Si viene desde móvil puede traer la lat/lng en el registro
    const conGeocerca = registro as RegistroAsistenciaInput & {
      geocerca?: { lat?: number; lng?: number };
    };
    const lat = conGeocerca.geocerca?.lat;
    const lng = conGeocerca.geocerca?.lng;

    RrhhComplianceService.validateAttendanceBeforeMark(
      trabajador,
      proyectoId,
      lat,
      lng,
      geocercaRequerida,
    );

    return await this.registrarAsistencia(registro, proyectoId, user);
  }

  // ─── Control de Cierres de Período ───────────────────────────────────────

  async isPeriodoCerrado(
    organizationId: string,
    periodo: string,
  ): Promise<boolean> {
    if (!periodo) return false;
    const docRef = doc(
      db,
      PERIODOS_CERRADOS_COLLECTION,
      `${organizationId}_${periodo}`,
    );
    const snapshot = await getDoc(docRef);
    return snapshot.exists() && snapshot.data().cerrado === true;
  }

  async toggleCierrePeriodo(
    periodo: string,
    cerrado: boolean,
    user: User,
  ): Promise<void> {
    const organizationId = await getOrganizationId(user);
    const docRef = doc(
      db,
      PERIODOS_CERRADOS_COLLECTION,
      `${organizationId}_${periodo}`,
    );
    // `setDoc` con merge: si el período aún no tiene documento lo crea (con
    // organizationId y periodo); si ya existe, solo actualiza los campos de
    // abajo. Antes se hacía `updateDoc` y, si fallaba, `setDoc`: pero Firestore
    // responde "permiso denegado" (no "no encontrado") al actualizar un
    // documento que no existe, así que el respaldo nunca corría y el primer
    // cierre de cada período fallaba.
    await setDoc(
      docRef,
      {
        organizationId,
        periodo,
        cerrado,
        actualizadoPor: user.uid,
        actualizadoEn: new Date().toISOString(),
      },
      { merge: true },
    );
  }
}

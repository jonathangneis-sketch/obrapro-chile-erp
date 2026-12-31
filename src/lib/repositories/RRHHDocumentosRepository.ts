import { sinUndefined } from "@/lib/utils/firestoreData";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteField,
  type WriteBatch,
  updateDoc,
  query,
  where,
  serverTimestamp,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { LreExport, SeguridadRRHH } from "@/types/rrhh";
import { fechaISOLocal } from "@/lib/utils/fechaChile";

/**
 * RRHHDocumentosRepository — capa de acceso a datos para los documentos
 * laborales de RRHH que viven en colecciones planas raíz con campo
 * organizationId (cubiertas en esColeccionPlanaConTenancy() de firestore.rules):
 * sence_capacitaciones, vacaciones, contratos_trabajo, finiquitos, trabajadores.
 *
 * Nota de arquitectura (03-07-2026): patrón de tenencia canónico del
 * proyecto = colecciones planas + organizationId (ver DATA_MODEL.md).
 * FORK 1 (trabajadores) resuelto: esquema canónico Trabajador de
 * @/types/rrhh (Modelo B) en la colección plana "trabajadores".
 * FORK 2 (liquidaciones) resuelto: canónica "liquidaciones_sueldo" vía
 * HRRepository — este repositorio ya no maneja liquidaciones.
 * Pendiente: RRHHRepository aún usa organizaciones/{orgId}/trabajadores
 * (subcolección) para la matriz de asistencia mensual — fork estructural
 * por consolidar en una fase futura.
 */

// ── Trabajadores (colección plana, solo lectura de activos desde acá) ────────

import { cambiosDeFichaPorContrato, type ContratoDelTrabajador } from "@/lib/domain/hr/fichaDesdeContrato";
import type {
  Trabajador,
  DocumentosTrabajador,
} from "@/types/rrhh";
import type { DocumentoEmpresa, TipoDocumentoEmpresa } from "@/types/documentosEmpresa";

// Validación de tamaño de PDF
async function validatePdfSize(url: string, maxSizeMB = 10): Promise<void> {
  try {
    const response = await fetch(url);
    const contentLength = response.headers.get('content-length');
    if (!contentLength) {
      throw new Error('No se pudo determinar el tamaño del PDF');
    }
    const sizeMB = parseInt(contentLength) / 1024 / 1024;
    if (sizeMB > maxSizeMB) {
      throw new Error(`PDF demasiado grande: ${sizeMB.toFixed(2)}MB > ${maxSizeMB}MB`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('demasiado grande')) {
      throw error;
    }
    // Si no es error de tamaño, continuar (puede ser URL local)
  }
}

export class RRHHDocumentosRepository {
  /** Lista trabajadores activos de la organización, para selects de formularios. */
  static async listTrabajadoresActivos(orgId: string): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
      where("estado", "==", "activo"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Lista todos los trabajadores (para el CRUD principal de RRHH) */
  static async listTrabajadores(orgId: string): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Lista trabajadores asignados a un proyecto específico */
  static async listTrabajadoresPorProyecto(
    orgId: string,
    projectId: string,
  ): Promise<Trabajador[]> {
    const q = query(
      collection(db, "trabajadores"),
      where("organizationId", "==", orgId),
      where("proyectoId", "==", projectId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Trabajador);
  }

  /** Crea un trabajador (para el CRUD) */
  static async crearTrabajador(
    orgId: string,
    data: Omit<Trabajador, "id" | "organizationId">,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "trabajadores"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  /** Actualiza un trabajador (para el CRUD) */
  static async actualizarTrabajador(
    id: string,
    data: Partial<Trabajador>,
  ): Promise<void> {
    await updateDoc(doc(db, "trabajadores", id), data);
  }

  /** Marca un trabajador como inactivo (usado al emitir un finiquito o desactivar). */
  static async marcarTrabajadorInactivo(trabajadorId: string): Promise<void> {
    await updateDoc(doc(db, "trabajadores", trabajadorId), {
      estado: "inactivo",
    });
  }

  // ── Guardado de PDFs Legales y Exportaciones (Añadido para Enterprise) ─────
  static async saveContractPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await validatePdfSize(pdfUrl);
    
    const docRef = doc(db, "trabajadores", workerId);
    const docSnap = await getDoc(docRef);
    const documentos = docSnap.exists() ? docSnap.data().documentos || {} : {};
    
    await updateDoc(docRef, {
      documentos: {
        ...documentos,
        contratoUrl: pdfUrl,
        contratoHash: hash,
        contratoFecha: serverTimestamp(),
      },
    });
  }

  static async saveODIPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await validatePdfSize(pdfUrl);
    
    const docRef = doc(db, "trabajadores", workerId);
    const docSnap = await getDoc(docRef);
    const documentos = docSnap.exists() ? docSnap.data().documentos || {} : {};
    
    await updateDoc(docRef, {
      documentos: {
        ...documentos,
        odiUrl: pdfUrl,
        odiHash: hash,
        odiFecha: serverTimestamp(),
      },
    });
  }

  static async saveEPPPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await validatePdfSize(pdfUrl);
    
    const docRef = doc(db, "trabajadores", workerId);
    const docSnap = await getDoc(docRef);
    const documentos = docSnap.exists() ? docSnap.data().documentos || {} : {};
    
    await updateDoc(docRef, {
      documentos: {
        ...documentos,
        eppUrl: pdfUrl,
        eppHash: hash,
        eppFecha: serverTimestamp(),
      },
    });
  }

  static async saveFiniquitoPDF(workerId: string, pdfUrl: string, hash: string): Promise<void> {
    await validatePdfSize(pdfUrl);
    
    const docRef = doc(db, "trabajadores", workerId);
    const docSnap = await getDoc(docRef);
    const documentos = docSnap.exists() ? docSnap.data().documentos || {} : {};
    
    await updateDoc(docRef, {
      documentos: {
        ...documentos,
        finiquitoUrl: pdfUrl,
        finiquitoHash: hash,
        finiquitoFecha: serverTimestamp(),
      },
    });
  }

  static async savePreviredFile(orgId: string, periodo: string, fileUrl: string, hash: string): Promise<void> {
    const docRef = doc(db, 'previred_exports', `${orgId}_${periodo}`);
    await setDoc(docRef, {
      fileUrl,
      hash,
      orgId, // ← aislamiento de tenant
      estado: 'exportado',
      exportadoEn: serverTimestamp(),
    }, { merge: true });
  }

  static async saveLREFile(orgId: string, periodo: string, fileUrl: string, hash: string): Promise<void> {
    // ID determinístico = orgId_periodo para evitar colisiones entre organizaciones.
    const docRef = doc(db, 'lre_exports', `${orgId}_${periodo}`);
    await setDoc(docRef, {
      fileUrl,
      hash,
      orgId, // ← aislamiento de tenant
      estado: 'exportado',
      exportadoEn: serverTimestamp(),
    }, { merge: true });
  }

  static async getDocumentosByTrabajador(
    workerId: string,
  ): Promise<DocumentosTrabajador> {
    const docRef = doc(db, "trabajadores", workerId);
    const docSnap = await getDoc(docRef);
    return docSnap.exists()
      ? ((docSnap.data().documentos ?? {}) as DocumentosTrabajador)
      : {};
  }

  // ── SENCE (capacitaciones OTEC, franquicia tributaria 1% planilla) ─────────

  static async listCursosSence<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "sence_capacitaciones"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearCursoSence<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "sence_capacitaciones"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  /** Actualiza campos de un curso (p. ej. su estado). `organizationId` no se puede cambiar desde aquí. */
  static async actualizarCursoSence(
    cursoId: string,
    data: Record<string, unknown>,
  ): Promise<void> {
    const permitido: Record<string, unknown> = { ...data };
    delete permitido.organizationId;
    delete permitido.id;
    await updateDoc(doc(db, "sence_capacitaciones", cursoId), {
      ...permitido,
      actualizadoEn: serverTimestamp(),
    });
  }

  // ── Vacaciones ───────────────────────────────────────────────────────────

  static async listVacaciones<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "vacaciones"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearSolicitudVacaciones<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "vacaciones"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  static async actualizarEstadoVacaciones(
    id: string,
    estado: "Aprobado" | "Rechazado",
  ): Promise<void> {
    await updateDoc(doc(db, "vacaciones", id), { estado });
  }

  // ── Contratos de trabajo ─────────────────────────────────────────────────

  static async listContratos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "contratos_trabajo"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearContrato<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    // Sin `sinUndefined`, cualquier campo opcional vacío del formulario
    // (bono de colación, fecha de término de un indefinido…) llegaba como
    // `undefined` y Firestore rechazaba el contrato completo.
    const docRef = doc(collection(db, "contratos_trabajo"));
    const batch = writeBatch(db);
    batch.set(docRef, {
      ...sinUndefined(data),
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    const contrato = data as ContratoDelTrabajador;
    if (contrato.estadoContrato === "vigente") RRHHDocumentosRepository.ponerFichaAlDia(batch, contrato);
    await batch.commit();
    return docRef.id;
  }

  /**
   * Copia a la ficha lo que manda el contrato vigente (tipo, sueldo y término),
   * en la misma escritura: es lo que leen liquidación, finiquito y Previred.
   */
  private static ponerFichaAlDia(batch: WriteBatch, contrato: ContratoDelTrabajador): void {
    const cambios = cambiosDeFichaPorContrato(contrato);
    if (!cambios || !contrato.trabajadorId) return;
    batch.update(doc(db, "trabajadores", contrato.trabajadorId), {
      ...cambios,
      ...(cambios.fechaTermino === null ? { fechaTermino: deleteField() } : {}),
    });
  }

  /**
   * Aprueba un contrato en borrador para firma: pasa a "vigente" y desde ahí
   * el trabajador lo ve y lo firma en su portal.
   */
  static async aprobarContratoParaFirma(contratoId: string): Promise<void> {
    const ref = doc(db, "contratos_trabajo", contratoId);
    const snap = await getDoc(ref);
    const batch = writeBatch(db);
    batch.update(ref, {
      estadoContrato: "vigente",
      aprobadoParaFirmaEn: serverTimestamp(),
    });
    if (snap.exists()) RRHHDocumentosRepository.ponerFichaAlDia(batch, snap.data() as ContratoDelTrabajador);
    await batch.commit();
  }

  // ── Finiquitos ───────────────────────────────────────────────────────────

  static async listFiniquitos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "finiquitos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  /**
   * Crea el finiquito y cierra la relación laboral en UNA escritura atómica:
   *  - finiquito (id determinístico `trabajadorId_YYYY-MM-DD`: reintentar no
   *    lo duplica);
   *  - trabajador → `estado: "inactivo"` + `fechaTermino` (la del finiquito),
   *    que leen los paneles de vencimientos y la prorrata del último mes;
   *  - contratos `vigente` del trabajador → `estadoContrato: "terminado"` +
   *    `fechaTermino` (se conserva una fecha anterior si el contrato ya había
   *    vencido). Sin contrato vigente no es error.
   *
   * Los contratos se buscan con `getDocs` ANTES del batch (como el finiquito
   * existente). Un contrato ya firmado por el trabajador (`firmadaEn`) es un
   * "documento cerrado" para firestore.rules (`selloDeCierreIntacto` solo deja
   * tocar estado/fechaPago/…), así que meterlo al batch haría rechazar TODO el
   * finiquito. Esos contratos se cierran en una escritura posterior de mejor
   * esfuerzo (si las reglas la deniegan se avisa en consola y el finiquito
   * igual queda emitido). Ver informe: hay que permitir `estadoContrato` y
   * `fechaTermino` en esa lista blanca para que también sean atómicos.
   */
  static async crearFiniquito<T extends object>(
    orgId: string,
    trabajadorId: string,
    data: T,
  ): Promise<string> {
    const fechaTermino = (data as { fechaTermino?: Timestamp }).fechaTermino;
    const fecha = fechaTermino?.toDate?.();
    const ref = fecha
      ? doc(db, "finiquitos", `${trabajadorId}_${fechaISOLocal(fecha)}`)
      : doc(collection(db, "finiquitos"));
    if (fecha) {
      const existente = await getDoc(ref);
      if (existente.exists()) {
        throw new Error("Ya existe un finiquito de este trabajador con esa fecha de término.");
      }
    }

    const contratosSnap = await getDocs(
      query(
        collection(db, "contratos_trabajo"),
        where("trabajadorId", "==", trabajadorId),
        where("organizationId", "==", orgId),
      ),
    );
    const vigentes = contratosSnap.docs.filter(
      (d) => (d.data() as { estadoContrato?: string }).estadoContrato === "vigente",
    );
    const cierreDe = (d: (typeof vigentes)[number]): Record<string, unknown> => {
      const previa = (d.data() as { fechaTermino?: Timestamp }).fechaTermino;
      const cierre: Record<string, unknown> = { estadoContrato: "terminado" };
      if (fechaTermino && !(previa?.toMillis && previa.toMillis() < fechaTermino.toMillis())) {
        cierre.fechaTermino = fechaTermino;
      }
      return cierre;
    };
    const esCerrado = (d: (typeof vigentes)[number]) => "firmadaEn" in (d.data() as object);

    const batch = writeBatch(db);
    batch.set(ref, {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    batch.update(doc(db, "trabajadores", trabajadorId), {
      estado: "inactivo",
      ...(fechaTermino ? { fechaTermino } : {}),
    });
    for (const d of vigentes) {
      if (!esCerrado(d)) batch.update(d.ref, cierreDe(d));
    }
    await batch.commit();

    for (const d of vigentes) {
      if (!esCerrado(d)) continue;
      try {
        await updateDoc(d.ref, cierreDe(d));
      } catch (error) {
        console.warn(
          `[crearFiniquito] No se pudo cerrar el contrato firmado ${d.id} (reglas de documento cerrado); el finiquito ya quedó emitido.`,
          error,
        );
      }
    }
    return ref.id;
  }

  // ── Liquidaciones ────────────────────────────────────────────────────────
  // RESUELTO (FORK 2, 03-07-2026): la colección plana "liquidaciones" quedó
  // deprecada. La canónica es "liquidaciones_sueldo" vía HRRepository
  // (modelo LiquidacionSueldo de @/lib/domain/hr/remuneracionesTypes, id
  // determinístico trabajadorId_periodo, organizationId server-side).

  // ── Tratos y Producción (trabajo a trato/destajo por obra) ────────────────

  static async listTratos<T>(orgId: string): Promise<T[]> {
    const q = query(
      collection(db, "rrhh_tratos"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }

  static async crearTrato<T extends object>(
    orgId: string,
    data: T,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, "rrhh_tratos"), {
      ...data,
      organizationId: orgId,
      creadoEn: serverTimestamp(),
    });
    return docRef.id;
  }

  /**
   * Campos actualizables de un trato desde la vista de producción.
   *
   * `cantidadEjecutada` es el dato PRIMARIO que se digita en terreno;
   * `avanceFisico` y `montoGanado` son derivados de él por
   * `calcularProduccionTrato` (dominio, testeado) y se persisten para poder
   * filtrar/ordenar en Firestore sin recalcular toda la colección en memoria.
   */
  static async actualizarTrato(
    tratoId: string,
    data: {
      avanceFisico?: number;
      estado?: string;
      cantidadEjecutada?: number;
      montoGanado?: number;
    },
  ): Promise<void> {
    await updateDoc(doc(db, "rrhh_tratos", tratoId), {
      ...data,
      actualizadoEn: serverTimestamp(),
    });
  }

  // ── Documentos Legales (LRE y Seguridad) ──────────────────────────────────

  static async saveLreExport(orgId: string, exportData: LreExport): Promise<void> {
    // ID determinístico = orgId_exportData.id para aislamiento de tenant.
    const docRef = doc(db, "rrhh_lre_exports", `${orgId}_${exportData.id}`);
    await setDoc(docRef, { ...exportData, orgId });
  }

  static async saveSeguridadRRHH(seguridadData: SeguridadRRHH): Promise<void> {
    const docRef = doc(db, "rrhh_seguridad", seguridadData.id);
    await setDoc(docRef, seguridadData);
  }

  static async getSeguridadByTrabajador(trabajadorId: string): Promise<SeguridadRRHH | null> {
    const q = query(
      collection(db, "rrhh_seguridad"),
      where("trabajadorId", "==", trabajadorId)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as SeguridadRRHH;
  }

  // ── Documentos de Empresa (F30-1, RIOHS, póliza mutual, etc.) ──────────────
  // Ver @/types/documentosEmpresa. Colección plana `documentos_empresa`, id
  // determinístico `${orgId}_${tipo}` — mismo criterio que
  // `previred_exports`/`lre_exports`: como máximo una versión vigente por
  // tipo y organización.

  static async listDocumentosEmpresa(orgId: string): Promise<DocumentoEmpresa[]> {
    const q = query(
      collection(db, "documentos_empresa"),
      where("organizationId", "==", orgId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DocumentoEmpresa);
  }

  /** Crea o reemplaza la versión vigente de un documento de empresa. */
  static async guardarDocumentoEmpresa(
    orgId: string,
    tipo: TipoDocumentoEmpresa,
    data: {
      vencimiento?: string;
      documentoUrl: string;
      documentoNombre: string;
      subidoPor: string;
    },
  ): Promise<void> {
    const docRef = doc(db, "documentos_empresa", `${orgId}_${tipo}`);
    await setDoc(
      docRef,
      {
        organizationId: orgId,
        tipo,
        ...data,
        subidoEn: serverTimestamp(),
      },
      { merge: true },
    );
  }
}

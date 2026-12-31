/**
 * AsistenciaRepository — Capa de datos del sistema de control de asistencia premium.
 *
 * Responsabilidades (SOLO lectura y gestión de QR — ver nota abajo):
 *  - Gestión de QR Tokens por proyecto
 *  - Lectura de marcajes, resúmenes de jornada y audit log
 *  - Validación de geocerca (Haversine)
 *  - Export de datos en formato Resolución Exenta N°38
 *
 * La ESCRITURA de marcajes (hash chain SHA-256, audit log, resumen de
 * jornada) vive exclusivamente en POST /api/asistencia/marcar (Admin SDK,
 * jul-2026) — necesita el reloj del servidor como entrada de la cadena de
 * hashes, algo que este repositorio (SDK de cliente) no puede garantizar.
 *
 * Cumplimiento:
 *  - Resolución Exenta N°38 (DT): timestamps servidor, acceso simétrico, inalterable
 *  - Ley 21.561 (Ley 40 Horas): cálculo automático HH extra
 *  - Código del Trabajo Art. 33: registro automático, no dependiente del empleador
 */

import { rutDeFicha } from "@/lib/rut";
import { db } from "@/lib/firebase";
import { fechaHoyChile } from "@/lib/domain/hr/asistenciaHoy";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import type {
  MarcajeAsistencia,
  QRToken,
  AuditLogAsistencia,
  ResumenJornada,
  GeoPoint,
  Geocerca,
  AccionAuditoria,
  RolUsuario,
} from "@/types/asistencia";
import { horasOrdinariasDesdeDistribucion } from "@/types/rrhh";

// ─── Rutas de colecciones ─────────────────────────────────────────────────────

const orgPath = (orgId: string) => `organizaciones/${orgId}`;
/** Milisegundos de un Timestamp de Firestore (0 si aún no resuelve). */
const tsMs = (t: unknown): number => {
  const v = t as { toMillis?: () => number } | null | undefined;
  return typeof v?.toMillis === "function" ? v.toMillis() : 0;
};

const marcajesCol = (orgId: string) => `${orgPath(orgId)}/marcajes_asistencia`;
const auditCol = (orgId: string) => `${orgPath(orgId)}/audit_log_asistencia`;
const resumenCol = (orgId: string) => `${orgPath(orgId)}/resumen_jornada`;
const QR_TOKENS_COL = "qr_tokens"; // top-level: lookup O(1) por token UUID

// ─── Geolocalización ──────────────────────────────────────────────────────────

/**
 * Calcula la distancia en metros entre dos puntos GPS (Haversine).
 * Precisión suficiente para geocercas de obra (error < 1% a distancias < 1km).
 */
export function haversineMetros(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6_371_000; // radio terrestre en metros
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Verifica si un punto GPS está dentro de una geocerca circular */
export function dentroDeGeocerca(geo: GeoPoint, geocerca: Geocerca): boolean {
  const distancia = haversineMetros(
    geo.lat,
    geo.lng,
    geocerca.lat,
    geocerca.lng,
  );
  return distancia <= geocerca.radioMetros;
}

// ─── Inputs de creación ───────────────────────────────────────────────────────

export interface CrearQRTokenInput {
  organizationId: string;
  proyectoId: string;
  proyectoNombre: string;
  geocerca: Geocerca;
  creadoPor: string;
}

// ─── Repository ───────────────────────────────────────────────────────────────

export class AsistenciaRepository {
  // ── QR Tokens ──────────────────────────────────────────────────────────────

  /** Crea un nuevo QR Token para un proyecto. Revoca el anterior si existe. */
  async crearQRToken(input: CrearQRTokenInput): Promise<QRToken> {
    // Revocar token anterior si existe
    const existing = await this.getQRTokenByProyecto(
      input.organizationId,
      input.proyectoId,
    );
    if (existing) {
      await updateDoc(doc(db, QR_TOKENS_COL, existing.token), {
        activo: false,
      });
    }

    const token = crypto.randomUUID();
    const payload: Omit<QRToken, "token"> = {
      organizationId: input.organizationId,
      proyectoId: input.proyectoId,
      proyectoNombre: input.proyectoNombre,
      activo: true,
      geocerca: input.geocerca,
      creadoEn: serverTimestamp() as unknown as Timestamp,
      creadoPor: input.creadoPor,
    };

    await setDoc(doc(db, QR_TOKENS_COL, token), { token, ...payload });
    return { token, ...payload };
  }

  /** Obtiene el QR token activo de un proyecto (puede no existir) */
  async getQRTokenByProyecto(
    orgId: string,
    proyectoId: string,
  ): Promise<QRToken | null> {
    const q = query(
      collection(db, QR_TOKENS_COL),
      where("organizationId", "==", orgId),
      where("proyectoId", "==", proyectoId),
      where("activo", "==", true),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as QRToken;
  }

  /** Valida y retorna un QR Token por su UUID (usado en la página pública de marcaje) */
  async getQRToken(token: string): Promise<QRToken | null> {
    const ref = doc(db, QR_TOKENS_COL, token);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as QRToken;
    if (!data.activo) return null;
    return data;
  }

  /** Revoca (desactiva) un QR token */
  async revocarQRToken(token: string): Promise<void> {
    await updateDoc(doc(db, QR_TOKENS_COL, token), { activo: false });
  }

  // ── Marcajes ───────────────────────────────────────────────────────────────
  //
  // La escritura (registrarMarcaje) vive exclusivamente en
  // POST /api/asistencia/marcar (Admin SDK, reloj del servidor) desde
  // jul-2026. Antes existía aquí un método de cliente que usaba Date.now()
  // del dispositivo como entrada de la cadena de hashes — contradecía la
  // garantía de inalterabilidad de la Resolución Exenta N°38 y además fallaba
  // en producción para el flujo anónimo de QR (asistencia_tails no tenía
  // regla propia y el catch-all exigía esOwnerOEditor, que un trabajador
  // anónimo nunca cumple). Ver comentario de cabecera de esa ruta.

  /** Obtiene el último marcaje válido de un trabajador (para la cadena de hashes) */
  async getUltimoMarcaje(
    orgId: string,
    trabajadorId: string,
  ): Promise<MarcajeAsistencia | null> {
    const q = query(
      collection(db, marcajesCol(orgId)),
      where("trabajadorId", "==", trabajadorId),
      where("estado", "==", "valido"),
      orderBy("timestamp", "desc"),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as MarcajeAsistencia;
  }

  /** Obtiene los marcajes de una fecha para un proyecto (o todos los proyectos del org) */
  async getMarcajesPorFecha(
    orgId: string,
    fechaISO: string,
    proyectoId?: string,
  ): Promise<MarcajeAsistencia[]> {
    // Sin orderBy en Firestore: equality+orderBy sobre otro campo exige un
    // índice compuesto que no está declarado en firestore.indexes.json (la
    // consulta fallaba con failed-precondition y el panel mostraba N/D). Las
    // igualdades se resuelven por index-merge; el orden se aplica acá.
    const q = proyectoId
      ? query(
          collection(db, marcajesCol(orgId)),
          where("fechaISO", "==", fechaISO),
          where("proyectoId", "==", proyectoId),
          where("estado", "==", "valido"),
        )
      : query(
          collection(db, marcajesCol(orgId)),
          where("fechaISO", "==", fechaISO),
          where("estado", "==", "valido"),
        );

    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as MarcajeAsistencia)
      .sort((a, b) => tsMs(b.timestamp) - tsMs(a.timestamp));
  }

  /** Obtiene el último marcaje de hoy de un trabajador (para saber si marcó entrada o salida) */
  async getUltimoMarcajeHoy(
    orgId: string,
    trabajadorId: string,
  ): Promise<MarcajeAsistencia | null> {
    const fechaISO = fechaHoyChile();
    const q = query(
      collection(db, marcajesCol(orgId)),
      where("trabajadorId", "==", trabajadorId),
      where("fechaISO", "==", fechaISO),
      where("estado", "==", "valido"),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as MarcajeAsistencia)
      .sort((a, b) => tsMs(b.timestamp) - tsMs(a.timestamp))[0];
  }

  // ── Resumen de Jornada ─────────────────────────────────────────────────────

  /**
   * Recalcula y persiste el ResumenJornada del trabajador para la fecha dada.
   * Llamado automáticamente al registrar cada marcaje.
   */
  async actualizarResumenJornada(
    orgId: string,
    proyectoId: string,
    trabajadorId: string,
    trabajadorNombre: string,
    fechaISO: string,
  ): Promise<void> {
    // Obtener todos los marcajes del día para este trabajador
    const q = query(
      collection(db, marcajesCol(orgId)),
      where("trabajadorId", "==", trabajadorId),
      where("fechaISO", "==", fechaISO),
      where("estado", "==", "valido"),
    );
    const snap = await getDocs(q);
    const marcajes = snap.docs
      .map((d) => d.data() as MarcajeAsistencia)
      .sort((a, b) => tsMs(a.timestamp) - tsMs(b.timestamp));

    const entrada =
      marcajes.find((m) => m.tipo === "entrada")?.timestamp ?? null;
    const salida = marcajes.find((m) => m.tipo === "salida")?.timestamp ?? null;
    const inicioColacion =
      marcajes.find((m) => m.tipo === "inicio_colacion")?.timestamp ?? null;
    const finColacion =
      marcajes.find((m) => m.tipo === "fin_colacion")?.timestamp ?? null;

    // Calcular horas
    let horasOrdinarias = 0;
    let horasExtra = 0;
    let minutosColacion = 0;

    if (entrada && salida) {
      const entradaMs = (entrada as Timestamp).toMillis?.() ?? Date.now();
      const salidaMs = (salida as Timestamp).toMillis?.() ?? Date.now();

      if (inicioColacion && finColacion) {
        const iniMs = (inicioColacion as Timestamp).toMillis?.() ?? 0;
        const finMs = (finColacion as Timestamp).toMillis?.() ?? 0;
        minutosColacion = Math.round((finMs - iniMs) / 60_000);
      }

      const horasTotales =
        (salidaMs - entradaMs) / 3_600_000 - minutosColacion / 60;
      // Este repositorio legado no carga la distribución contractual del
      // trabajador: usa la caída conservadora de seis días y la jornada legal
      // vigente en la fecha, como los servicios actuales.
      const umbralDiario = horasOrdinariasDesdeDistribucion(
        undefined,
        fechaISO,
      );
      horasOrdinarias = Math.min(horasTotales, umbralDiario);
      horasExtra = Math.max(0, horasTotales - umbralDiario);
    }

    // Detectar anomalías
    const anomalias: string[] = [];
    const fueraGeocerca = marcajes.some((m) => m.dentroGeocerca === false);
    if (fueraGeocerca) anomalias.push("fuera_geocerca");
    if (marcajes.filter((m) => m.tipo === "entrada").length > 1)
      anomalias.push("marcaje_doble");

    const estado: ResumenJornada["estadoJornada"] = !entrada
      ? "ausente"
      : !salida
        ? "parcial"
        : "completa";

    const resumen: Omit<ResumenJornada, "id"> = {
      organizationId: orgId,
      proyectoId,
      trabajadorId,
      trabajadorNombre,
      fecha: fechaISO,
      entrada,
      salida,
      inicioColacion,
      finColacion,
      horasOrdinarias: Math.round(horasOrdinarias * 100) / 100,
      horasExtra: Math.round(horasExtra * 100) / 100,
      minutosAtraso: 0, // calculado cuando se conoce la hora pactada
      minutosColacion,
      estadoJornada: estado,
      anomalias,
      ...(horasExtra > 0
        ? { estadoHorasExtra: "pendiente", horasExtraAprobadas: 0 }
        : {}),
    };

    const id = `${trabajadorId}_${fechaISO}`;
    await setDoc(doc(db, resumenCol(orgId), id), {
      id,
      ...resumen,
      _syncedAt: serverTimestamp(),
    });
  }

  /** Obtiene los resúmenes de jornada de una fecha para el org (para el dashboard) */
  async getResumenesPorFecha(
    orgId: string,
    fechaISO: string,
    proyectoId?: string,
  ): Promise<ResumenJornada[]> {
    let q = query(
      collection(db, resumenCol(orgId)),
      where("fecha", "==", fechaISO),
    );
    if (proyectoId) {
      q = query(
        collection(db, resumenCol(orgId)),
        where("fecha", "==", fechaISO),
        where("proyectoId", "==", proyectoId),
      );
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ResumenJornada);
  }

  /**
   * Obtiene los `ResumenJornada` de UN trabajador dentro de un rango de
   * fechas (inclusive) — usado para precargar horas extra/días trabajados en
   * la liquidación desde la asistencia real con respaldo legal (gap
   * "asistencia → liquidación", ver `conciliacionJornada.resumirPeriodoParaLiquidacion`).
   *
   * `fecha` es "YYYY-MM-DD": la comparación lexicográfica de strings ISO
   * ordena igual que la fecha real, así que `>=`/`<=` funciona sin parsear.
   */
  async getResumenesPorTrabajadorEnPeriodo(
    orgId: string,
    trabajadorId: string,
    desdeISO: string,
    hastaISO: string,
  ): Promise<ResumenJornada[]> {
    const q = query(
      collection(db, resumenCol(orgId)),
      where("trabajadorId", "==", trabajadorId),
      where("fecha", ">=", desdeISO),
      where("fecha", "<=", hastaISO),
      orderBy("fecha", "asc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ResumenJornada);
  }

  /** Obtiene los resúmenes de todo un mes para pre-cierre de nómina */
  async getResumenesPorMes(
    orgId: string,
    mesISO: string,
  ): Promise<ResumenJornada[]> {
    // mesISO tiene formato "YYYY-MM"
    const start = `${mesISO}-01`;
    const end = `${mesISO}-31`;
    const q = query(
      collection(db, resumenCol(orgId)),
      where("fecha", ">=", start),
      where("fecha", "<=", end),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ResumenJornada);
  }

  /**
   * Permite a Jefatura/RRHH aprobar o rechazar horas extras detectadas.
   */
  async actualizarEstadoHorasExtra(
    orgId: string,
    resumenId: string,
    estado: "aprobado" | "rechazado",
    horasAprobadas: number = 0,
  ): Promise<void> {
    const docRef = doc(db, resumenCol(orgId), resumenId);
    await updateDoc(docRef, {
      estadoHorasExtra: estado,
      horasExtraAprobadas: estado === "aprobado" ? horasAprobadas : 0,
      _syncedAt: serverTimestamp(),
    });
  }

  // ── Audit Log ──────────────────────────────────────────────────────────────

  /**
   * Añade una entrada al audit log inmutable.
   * NUNCA actualizar ni eliminar registros de esta colección.
   */
  async addAuditLog(params: {
    orgId: string;
    marcajeId: string;
    accion: AccionAuditoria;
    realizadoPor: string;
    rolUsuario: RolUsuario;
    valorAnterior: Record<string, unknown> | null;
    valorNuevo: Record<string, unknown> | null;
    motivo: string;
  }): Promise<void> {
    const entry: Omit<AuditLogAsistencia, "id"> = {
      organizationId: params.orgId,
      marcajeId: params.marcajeId,
      accion: params.accion,
      realizadoPor: params.realizadoPor,
      rolUsuario: params.rolUsuario,
      timestamp: serverTimestamp() as unknown as Timestamp,
      valorAnterior: params.valorAnterior,
      valorNuevo: params.valorNuevo,
      motivo: params.motivo,
      ipCliente: null, // se puede inyectar desde el cliente si se necesita
    };
    await addDoc(collection(db, auditCol(params.orgId)), entry);
  }

  /** Obtiene el audit log de un marcaje específico */
  async getAuditLog(
    orgId: string,
    marcajeId: string,
  ): Promise<AuditLogAsistencia[]> {
    const q = query(
      collection(db, auditCol(orgId)),
      where("marcajeId", "==", marcajeId),
      orderBy("timestamp", "asc"),
    );
    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as AuditLogAsistencia,
    );
  }

  // ── Export DT ──────────────────────────────────────────────────────────────

  /**
   * Genera los datos para exportar en formato compatible con Resolución Exenta N°38.
   * Incluye: trabajador, RUT, fecha, hora entrada, hora salida, método, hash.
   */
  async generarExportDT(
    orgId: string,
    desde: string,
    hasta: string,
    proyectoIds?: string[],
    rutObra?: string,
    /** RUT de la ficha por id de trabajador: el id no siempre es el RUT. */
    rutsPorId?: ReadonlyMap<string, string>,
  ): Promise<Array<Record<string, string>>> {
    const idsValidos = (proyectoIds ?? []).filter(Boolean);

    let marcajes: MarcajeAsistencia[];
    if (idsValidos.length === 0) {
      marcajes = await this.getMarcajesPorFecha(orgId, desde);
    } else if (idsValidos.length === 1) {
      marcajes = await this.getMarcajesPorFecha(orgId, desde, idsValidos[0]);
    } else {
      const porProyecto = await Promise.all(
        idsValidos.map((id) => this.getMarcajesPorFecha(orgId, desde, id)),
      );
      const vistos = new Set<string>();
      marcajes = [];
      for (const lista of porProyecto) {
        for (const m of lista) {
          if (vistos.has(m.id)) continue;
          vistos.add(m.id);
          marcajes.push(m);
        }
      }
    }

    return marcajes.map((m) => ({
      "Nombre Trabajador": m.trabajadorNombre,
      RUT: rutDeFicha(rutsPorId?.get(m.trabajadorId), m.trabajadorId),
      Fecha: m.fechaISO,
      Hora:
        m.timestamp instanceof Timestamp
          ? // Hora de Chile en 24 h, no la del computador que exporta.
            m.timestamp.toDate().toLocaleTimeString("es-CL", {
              timeZone: "America/Santiago",
              hour12: false,
              hour: "2-digit",
              minute: "2-digit",
            })
          : "—",
      Tipo:
        m.tipo === "entrada"
          ? "ENTRADA"
          : m.tipo === "salida"
            ? "SALIDA"
            : m.tipo.toUpperCase(),
      Método: m.metodo,
      "GPS Lat": m.geolocalizacion?.lat?.toString() ?? "—",
      "GPS Lng": m.geolocalizacion?.lng?.toString() ?? "—",
      "Dentro Geocerca":
        m.dentroGeocerca === null ? "N/A" : m.dentroGeocerca ? "SÍ" : "NO",
      Estado: m.estado,
      "RUT Obra": rutObra ?? "—",
      "Hash SHA-256": m.hash, // completo: cortado no permite verificar la cadena
    }));
  }
}

export const asistenciaRepository = new AsistenciaRepository();

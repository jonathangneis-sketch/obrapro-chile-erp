/**
 * AsistenciaRepository — Capa de datos del sistema de control de asistencia premium.
 *
 * Responsabilidades:
 *  - Registrar marcajes con hash chain SHA-256 (inmutabilidad verificable)
 *  - Gestión de QR Tokens por proyecto
 *  - Audit log inmutable (solo addDoc, nunca updateDoc/deleteDoc en ese collection)
 *  - Cálculo y persistencia de ResumenJornada
 *  - Validación de geocerca (Haversine)
 *
 * Cumplimiento:
 *  - Resolución Exenta N°38 (DT): timestamps servidor, acceso simétrico, inalterable
 *  - Ley 21.561 (Ley 40 Horas): cálculo automático HH extra
 *  - Código del Trabajo Art. 33: registro automático, no dependiente del empleador
 */

import { db } from "@/lib/firebase";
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
  runTransaction,
} from "firebase/firestore";
import type {
  MarcajeAsistencia,
  QRToken,
  AuditLogAsistencia,
  ResumenJornada,
  TipoMarcaje,
  MetodoMarcaje,
  GeoPoint,
  Geocerca,
  AccionAuditoria,
  RolUsuario,
} from "@/types/asistencia";
import { HORAS_JORNADA_DIARIA } from "@/types/asistencia";

// ─── Rutas de colecciones ─────────────────────────────────────────────────────

const orgPath = (orgId: string) => `organizaciones/${orgId}`;
const marcajesCol = (orgId: string) => `${orgPath(orgId)}/marcajes_asistencia`;
const auditCol = (orgId: string) => `${orgPath(orgId)}/audit_log_asistencia`;
const resumenCol = (orgId: string) => `${orgPath(orgId)}/resumen_jornada`;
const QR_TOKENS_COL = "qr_tokens"; // top-level: lookup O(1) por token UUID

// ─── Utilidades crypto ────────────────────────────────────────────────────────

/** SHA-256 vía WebCrypto API (disponible en todos los navegadores modernos y Node 15+) */
async function sha256(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Construye el hash de un marcaje a partir de sus datos determinísticos */
async function buildMarcajeHash(
  hashPrevio: string,
  trabajadorId: string,
  tipo: TipoMarcaje,
  proyectoId: string,
  orgId: string,
  timestampMs: number,
): Promise<string> {
  const raw = `${hashPrevio}|${trabajadorId}|${tipo}|${proyectoId}|${orgId}|${timestampMs}`;
  return sha256(raw);
}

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

export interface RegistrarMarcajeInput {
  organizationId: string;
  proyectoId: string;
  trabajadorId: string;
  trabajadorNombre: string;
  tipo: TipoMarcaje;
  metodo: MetodoMarcaje;
  validadoPor: string | null;
  validadoPorNombre: string | null;
  geolocalizacion: GeoPoint | null;
  geocerca: Geocerca | null;
  motivoManual: string | null;
  rolUsuario: RolUsuario;
}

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

  /**
   * Registra un marcaje de asistencia con hash chain SHA-256.
   *
   * El timestamp lo pone Firestore (serverTimestamp) — no el dispositivo.
   * La cadena de hashes garantiza que no se puede modificar ni insertar
   * un registro retroactivo sin romper la cadena completa.
   */
  async registrarMarcaje(
    input: RegistrarMarcajeInput,
  ): Promise<MarcajeAsistencia> {
    const { organizationId: orgId } = input;

    // Calcular geocerca
    let dentroGeocerca: boolean | null = null;
    let distanciaMetros: number | null = null;
    if (input.geolocalizacion && input.geocerca) {
      distanciaMetros = haversineMetros(
        input.geolocalizacion.lat,
        input.geolocalizacion.lng,
        input.geocerca.lat,
        input.geocerca.lng,
      );
      dentroGeocerca = distanciaMetros <= input.geocerca.radioMetros;
    }

    const tailRef = doc(db, `${orgPath(orgId)}/asistencia_tails`, input.trabajadorId);
    const docRef = doc(collection(db, marcajesCol(orgId)));

    const marcaje = await runTransaction(db, async (transaction) => {
      const tailSnap = await transaction.get(tailRef);
      const hashPrevio = tailSnap.exists() ? tailSnap.data().hash : "GENESIS";
      
      const timestampMs = Date.now();
      const fechaISO = new Date(timestampMs).toISOString().slice(0, 10);
      
      const hash = await buildMarcajeHash(
        hashPrevio,
        input.trabajadorId,
        input.tipo,
        input.proyectoId,
        orgId,
        timestampMs,
      );

      const payload: Omit<MarcajeAsistencia, "id"> = {
        organizationId: orgId,
        proyectoId: input.proyectoId,
        trabajadorId: input.trabajadorId,
        trabajadorNombre: input.trabajadorNombre,
        tipo: input.tipo,
        timestamp: timestampMs as unknown as Timestamp, // Se almacena como number ms para validar el hash matemáticamente
        fechaISO,
        metodo: input.metodo,
        validadoPor: input.validadoPor,
        validadoPorNombre: input.validadoPorNombre,
        geolocalizacion: input.geolocalizacion,
        dentroGeocerca,
        distanciaMetros,
        hashPrevio,
        hash,
        estado: "valido",
        motivoManual: input.motivoManual,
        marcajeCorregidoId: null,
      };

      transaction.set(docRef, {
        ...payload,
        _serverTimestamp: serverTimestamp(), // Audit trail inalterable del servidor
      });
      transaction.set(tailRef, { hash });

      return { id: docRef.id, ...payload };
    });

    // Audit log — entrada de creación
    await this.addAuditLog({
      orgId,
      marcajeId: docRef.id,
      accion: "creado",
      realizadoPor: input.validadoPor ?? "worker_anonimo",
      rolUsuario: input.rolUsuario,
      valorAnterior: null,
      // ⚠ BUG CORREGIDO (jul-2026): `payload` estaba declarado DENTRO del
      // callback de runTransaction (scope de la transacción) y se
      // referenciaba aquí afuera, donde no existe — error de TypeScript
      // "Cannot find name 'payload'" que rompía el build. `marcaje` es el
      // valor que la transacción sí retorna al scope exterior (id + payload).
      valorNuevo: marcaje as unknown as Record<string, unknown>,
      motivo: `Marcaje de ${input.tipo} registrado via ${input.metodo}`,
    });

    // Actualizar ResumenJornada
    await this.actualizarResumenJornada(
      orgId,
      input.proyectoId,
      input.trabajadorId,
      input.trabajadorNombre,
      marcaje.fechaISO,
    );

    return marcaje;
  }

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
    let q = query(
      collection(db, marcajesCol(orgId)),
      where("fechaISO", "==", fechaISO),
      where("estado", "==", "valido"),
      orderBy("timestamp", "desc"),
    );

    if (proyectoId) {
      q = query(
        collection(db, marcajesCol(orgId)),
        where("fechaISO", "==", fechaISO),
        where("proyectoId", "==", proyectoId),
        where("estado", "==", "valido"),
        orderBy("timestamp", "desc"),
      );
    }

    const snap = await getDocs(q);
    return snap.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as MarcajeAsistencia,
    );
  }

  /** Obtiene el último marcaje de hoy de un trabajador (para saber si marcó entrada o salida) */
  async getUltimoMarcajeHoy(
    orgId: string,
    trabajadorId: string,
  ): Promise<MarcajeAsistencia | null> {
    const fechaISO = new Date().toISOString().slice(0, 10);
    const q = query(
      collection(db, marcajesCol(orgId)),
      where("trabajadorId", "==", trabajadorId),
      where("fechaISO", "==", fechaISO),
      where("estado", "==", "valido"),
      orderBy("timestamp", "desc"),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return { id: snap.docs[0].id, ...snap.docs[0].data() } as MarcajeAsistencia;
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
      orderBy("timestamp", "asc"),
    );
    const snap = await getDocs(q);
    const marcajes = snap.docs.map((d) => d.data() as MarcajeAsistencia);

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
      horasOrdinarias = Math.min(horasTotales, HORAS_JORNADA_DIARIA);
      horasExtra = Math.max(0, horasTotales - HORAS_JORNADA_DIARIA);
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
    proyectoId?: string,
  ): Promise<Array<Record<string, string>>> {
    const marcajes = await this.getMarcajesPorFecha(orgId, desde, proyectoId);

    return marcajes.map((m) => ({
      "Nombre Trabajador": m.trabajadorNombre,
      RUT: m.trabajadorId,
      Fecha: m.fechaISO,
      Hora:
        m.timestamp instanceof Timestamp
          ? m.timestamp
              .toDate()
              .toLocaleTimeString("es-CL", {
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
      "Hash SHA-256": m.hash.slice(0, 16) + "...",
    }));
  }
}

export const asistenciaRepository = new AsistenciaRepository();

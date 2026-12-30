import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "../firebase";
import type { DatosOperativosRdo } from "@/lib/domain/obra/parteDiario";
import { smartSave } from "@/lib/services/offlineQueueService";

export interface ParteDiarioData {
  operativo?: DatosOperativosRdo;
  paralizacion?: { horasPerdidas: number | null; causa: string | null };
  /** Ausente al guardar: el servidor conserva la asistencia ya guardada. */
  asistencia?: {
    trabajadorId: string;
    nombre: string;
    rut: string;
    cargo: string;
    estado: string; // "presente" | "ausente" | "licencia"
  }[];
  avance: {
    partidaId: string;
    nombre: string;
    unidad: string;
    cantidadHoy: number;
  }[];
  clima: {
    condicion: string | null;
    /** @deprecated Solo lectura para registros antiguos; no persistir data URL. */
    fotosUrls?: string[];
    fotos?: ParteDiarioFoto[];
    novedades: ParteDiarioNovedad[];
  };
}

export interface ParteDiarioFoto {
  ruta: string;
  ancho: number | null;
  alto: number | null;
  bytes: number;
  tomadaEn: string;
  leyenda: string;
  /** Campos transitorios solo para leer documentos previos. */
  url?: string;
  nombre?: string;
  id?: string;
}

export interface ParteDiarioNovedad {
  id: string;
  texto: string;
  tipo: "info" | "alerta" | "incidente";
  hora: string;
}

/**
 * Guarda un borrador por la API server-side. El servidor aplica en una
 * transacción solo el delta respecto del avance que ya estaba guardado para
 * esa fecha, evitando duplicar el acumulado al volver a guardar.
 */
export async function guardarParteDiario(
  proyectoId: string,
  fechaStr: string, // Formato YYYY-MM-DD
  data: ParteDiarioData,
  idToken: string,
  fotosPendientes: { id: string; nombre: string; file: File }[] = [],
): Promise<"online" | "queued"> {
  if (!proyectoId || !fechaStr || !idToken) {
    throw new Error("Faltan identificadores para guardar el parte diario");
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    const result = await smartSave({
      type: "parte_diario",
      projectId: proyectoId,
      payload: { fecha: fechaStr, data, fotosPendientes },
    });
    return result.status;
  }
  let response: Response;
  try {
    response = await fetch(
      `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios/${encodeURIComponent(fechaStr)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      },
    );
  } catch {
    const result = await smartSave({
      type: "parte_diario",
      projectId: proyectoId,
      payload: { fecha: fechaStr, data, fotosPendientes },
    });
    return result.status;
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error ?? "No se pudo guardar el parte diario.");
  }
  return "online";
}

export async function obtenerParteDiario(
  proyectoId: string,
  fechaStr: string,
  idToken: string,
): Promise<ParteDiarioData | null> {
  const response = await fetch(
    `/api/proyectos/${encodeURIComponent(proyectoId)}/partes-diarios/${encodeURIComponent(fechaStr)}`,
    { headers: { Authorization: `Bearer ${idToken}` }, cache: "no-store" },
  );
  if (!response.ok) throw new Error("No se pudo cargar el borrador del parte.");
  const body = (await response.json()) as { parte: ParteDiarioData | null };
  return body.parte;
}

/**
 * Fecha ("YYYY-MM-DD") del parte diario más reciente de la obra, o null si no
 * hay ninguno. Lo usa la ficha de obra para avisar cuando el libro de obra se
 * dejó de llenar. Un solo campo ordenado: no requiere índice compuesto.
 */
export async function obtenerFechaUltimoParteDiario(
  proyectoId: string,
): Promise<string | null> {
  const snap = await getDocs(
    query(
      collection(db, "proyectos", proyectoId, "partes_diarios"),
      orderBy("fecha", "desc"),
      limit(1),
    ),
  );
  if (snap.empty) return null;
  const fecha = snap.docs[0].data()?.fecha;
  return typeof fecha === "string"
    ? fecha.slice(0, 10)
    : snap.docs[0].id.slice(0, 10);
}

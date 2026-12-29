import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import type { GeoPoint } from "@/types/asistencia";
import { resolverHoraMarcaje } from "@/lib/domain/hr/jornadaDiaria";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  actualizarResumenJornada,
  datosJornadaTrabajador,
} from "@/lib/services/resumenJornadaAdminService";
import { claveDia } from "@/lib/portal/fechas";
import { MENSAJE_VINCULO_TERMINADO, vinculoTerminado } from "@/lib/portal/vinculo";
import { marcaADto, TIPOS_MARCA, type MarcaDTO } from "./marcaDto";

export const runtime = "nodejs";

/** Marcaje que no se registra por una regla de negocio (no es un error del servidor). */
class MarcajeRechazado extends Error {}

/** Respuesta JSON que nunca se guarda en caché: son las marcas del trabajador. */
function responder(cuerpo: unknown, status = 200) {
  return NextResponse.json(cuerpo, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}

/** Cuántas marcas devuelve el GET: 100 por defecto, hasta 300 con `?limite=`. */
const LIMITE_POR_DEFECTO = 100;
const LIMITE_MAXIMO = 300;
/** Tope de lectura cuando falta el índice y hay que ordenar en memoria. */
const LIMITE_RESPALDO = 1000;

/** Firestore pide un índice compuesto que no existe (o aún se construye). */
function faltaIndice(e: unknown): boolean {
  const err = e as { code?: unknown; message?: unknown } | null;
  if (err?.code === 9 || err?.code === "failed-precondition") return true;
  return (
    typeof err?.message === "string" &&
    /FAILED_PRECONDITION|requires an index/i.test(err.message)
  );
}

function buildMarcajeHash(
  hashPrevio: string,
  trabajadorId: string,
  tipo: string,
  proyectoId: string,
  orgId: string,
  timestampMs: number,
): string {
  const raw = `${hashPrevio}|${trabajadorId}|${tipo}|${proyectoId}|${orgId}|${timestampMs}`;
  return createHash("sha256").update(raw).digest("hex");
}

function getDistanceFromLatLonInM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const R = 6371e3; // Radio de la Tierra en metros
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-asistencia:${auth.sesion.trabajadorId}`, { maxRequests: 30, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiados marcajes seguidos. Espera un momento." }, { status: 429 });
  }
  const organizationId = sesion.organizationId;
  const trabajadorId = sesion.trabajadorId;

  let body: {
    tipo: string;
    geolocalizacion?: GeoPoint | null;
    timestampOffline?: number;
    fotoComprobacion?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return responder({ error: "Cuerpo de la petición inválido." }, 400);
  }

  const tipo = body.tipo;
  if (!tipo || !(TIPOS_MARCA as readonly string[]).includes(tipo)) {
    return responder({ error: "Tipo de marcaje inválido." }, 400);
  }

  const db = adminDb();

  // Obtener trabajador para saber su proyecto actual y nombre completo
  const trabajadorSnap = await db
    .collection("trabajadores")
    .doc(trabajadorId)
    .get();
  if (!trabajadorSnap.exists) {
    return responder({ error: "Trabajador no encontrado." }, 404);
  }
  const trabajadorData = trabajadorSnap.data() as Record<string, unknown>;
  if (trabajadorData.organizationId !== organizationId) {
    return responder({ error: "Trabajador no autorizado." }, 403);
  }
  // 422 y no 403: la cola sin señal lo toma como rechazo definitivo y le avisa
  // al trabajador en vez de reintentar para siempre.
  // La marca sin señal se juzga por el día en que se hizo: la salida del último
  // día vale aunque el teléfono recupere la señal pasada la medianoche.
  const horaMarca = Number(body.timestampOffline);
  const ahoraMs = Date.now();
  const momento =
    horaMarca > ahoraMs - 12 * 60 * 60 * 1000 && horaMarca <= ahoraMs
      ? new Date(horaMarca)
      : new Date(ahoraMs);
  if (vinculoTerminado(trabajadorData, momento)) {
    return responder({ error: MENSAJE_VINCULO_TERMINADO }, 422);
  }

  const proyectoId =
    typeof trabajadorData.proyectoId === "string"
      ? trabajadorData.proyectoId
      : "";
  if (!proyectoId) {
    return responder(
      {
        error:
          "Aún no tienes una obra asignada. Avísale a tu jefatura o a Recursos Humanos para poder marcar.",
      },
      422,
    );
  }
  const trabajadorNombre =
    `${trabajadorData.nombres || ""} ${trabajadorData.apellidos || ""}`.trim();

  const proyectoSnap = await db.collection("proyectos").doc(proyectoId).get();
  const proyectoData = proyectoSnap.exists ? proyectoSnap.data() : null;
  // SEC-03: el `proyectoId` de la ficha no prueba que la obra sea de la empresa
  // (lo puede escribir RR.HH. de otra organización). Si el proyecto existe y es
  // de otra organización, no se marca contra él ni se lee su nombre/geocerca.
  if (proyectoData && proyectoData.organizationId !== organizationId) {
    return responder(
      {
        error:
          "La obra asignada en tu ficha no pertenece a tu empresa. Avísale a Recursos Humanos para que la corrijan.",
      },
      422,
    );
  }
  const nombreObra =
    typeof proyectoData?.nombre === "string" ? proyectoData.nombre : null;

  const orgPath = `organizaciones/${organizationId}`;
  const tailRef = db.doc(`${orgPath}/asistencia_tails/${trabajadorId}`);
  const docRef = db.collection(`${orgPath}/marcajes_asistencia`).doc();

  // Geofencing informativo (no bloqueante: la marca siempre se registra para
  // no perjudicar al trabajador si está en un subterráneo, galpón o zona sin GPS).
  // La ubicación y distancia quedan registradas para auditoría de RR.HH.
  let distanciaMetros: number | null = null;
  let dentroGeocerca: boolean | null = null;
  let advertenciaUbicacion: string | null = null;

  if (body.geolocalizacion && proyectoData?.geolocalizacion) {
    distanciaMetros = getDistanceFromLatLonInM(
      body.geolocalizacion.lat,
      body.geolocalizacion.lng,
      proyectoData.geolocalizacion.latitude,
      proyectoData.geolocalizacion.longitude,
    );
    // 50m radio oficial + 30m tolerancia GPS (Fuzzy) = 80m MAX
    dentroGeocerca = distanciaMetros <= 80;
    if (!dentroGeocerca) {
      advertenciaUbicacion = `Marcado a ${distanciaMetros} metros de la obra (fuera del radio recomendado)`;
    }
  } else if (!body.geolocalizacion) {
    advertenciaUbicacion = "Marcado sin geolocalización satelital";
  }

  try {
    const marcaje = await db.runTransaction(async (tx) => {
      const tailSnap = await tx.get(tailRef);
      const tail = tailSnap.exists
        ? (tailSnap.data() as { hash: string; timestamp?: number })
        : null;
      const hashPrevio = tail?.hash ?? "GENESIS";

      // ⚠ CORREGIDO 2026-10-08 — antes se aceptaba cualquier hora del
      // teléfono con menos de 24 h (y también horas FUTURAS). Ahora: en línea
      // manda el reloj del servidor; sin conexión, solo una hora de las
      // últimas 12 h, no futura y no anterior al último marcaje. Ver
      // `resolverHoraMarcaje`. El marcaje queda como "portal_offline" con la
      // hora real de recepción, para revisión de RRHH.
      const recibidoEnMs = Date.now();
      const hora = resolverHoraMarcaje({
        ahoraMs: recibidoEnMs,
        timestampOfflineMs:
          typeof body.timestampOffline === "number"
            ? body.timestampOffline
            : null,
        ultimoMarcajeMs: tail?.timestamp ?? null,
      });
      if (!hora.ok) throw new MarcajeRechazado(hora.error);
      const timestampMs = hora.timestampMs;

      // Fecha civil de Chile: con toISOString() (UTC) un marcaje después de
      // las 21:00 quedaba en el día siguiente.
      const fechaISO = fechaISOChile(new Date(timestampMs));
      const hash = buildMarcajeHash(
        hashPrevio,
        trabajadorId,
        tipo,
        proyectoId,
        organizationId,
        timestampMs,
      );

      const marcajePayload = {
        organizationId,
        proyectoId,
        trabajadorId,
        trabajadorNombre,
        tipo,
        timestamp: timestampMs,
        fechaISO,
        metodo: hora.offline ? "portal_offline" : "portal_online",
        recibidoEnMs,
        validadoPor: trabajadorId,
        validadoPorNombre: trabajadorNombre,
        geolocalizacion: body.geolocalizacion || null,
        fotoComprobacion:
          typeof body.fotoComprobacion === "string"
            ? body.fotoComprobacion
            : null,
        dentroGeocerca,
        distanciaMetros,
        hashPrevio,
        hash,
        estado: "valido",
        motivoManual:
          advertenciaUbicacion ??
          (distanciaMetros && distanciaMetros > 50 && distanciaMetros <= 80
            ? "Marcado con baja precisión de GPS"
            : "Marcado desde Portal Trabajador"),
        marcajeCorregidoId: null,
      };

      tx.set(docRef, {
        ...marcajePayload,
        _serverTimestamp: FieldValue.serverTimestamp(),
      });
      tx.set(tailRef, { hash, timestamp: timestampMs });

      return { id: docRef.id, ...marcajePayload };
    });

    // Guardar en audit_log
    await db.collection(`${orgPath}/audit_log_asistencia`).add({
      organizationId,
      marcajeId: docRef.id,
      accion: "creado",
      realizadoPor: trabajadorId,
      rolUsuario: "trabajador",
      timestamp: FieldValue.serverTimestamp(),
      valorAnterior: null,
      valorNuevo: marcaje,
      motivo: `Marcaje de ${tipo} desde Portal`,
      ipCliente: request.headers.get("x-forwarded-for") || null,
    });

    // Cola de Comprobantes de Email (Exigencia DT)
    await db.collection(`${orgPath}/comprobantes_email`).add({
      marcajeId: docRef.id,
      trabajadorId,
      tipo,
      timestamp: marcaje.timestamp,
      fechaISO: marcaje.fechaISO,
      estado: "pendiente",
      createdAt: FieldValue.serverTimestamp(),
    });

    // Actualizar resumen jornada con la jornada real del trabajador
    await actualizarResumenJornada({
      organizationId,
      proyectoId,
      trabajadorId,
      trabajadorNombre,
      fechaISO: marcaje.fechaISO,
      jornada: await datosJornadaTrabajador(
        organizationId,
        trabajadorId,
        trabajadorData,
        marcaje.fechaISO,
      ),
    });

    return responder({
      ok: true,
      marcaje: marcaADto(marcaje.id, marcaje, nombreObra),
    });
  } catch (error) {
    if (error instanceof MarcajeRechazado) {
      return responder({ error: error.message }, 422);
    }
    console.error("[api/portal/asistencia] Error registrando marcaje:", error);
    return responder({ error: "No se pudo registrar el marcaje." }, 500);
  }
}

/**
 * Marcas del trabajador de la sesión, más recientes primero. Cada una trae su
 * comprobante: hora, tipo, obra y código corto de verificación (Res. Exenta
 * N°38 de la DT). Las fechas salen siempre como milisegundos + día de Chile,
 * sea cual sea la forma en que estén guardadas.
 */
export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const pedido = Number(request.nextUrl.searchParams.get("limite"));
  const limite =
    Number.isFinite(pedido) && pedido > 0
      ? Math.min(Math.floor(pedido), LIMITE_MAXIMO)
      : LIMITE_POR_DEFECTO;

  const db = adminDb();
  try {
    const propias = db
      .collection(`organizaciones/${sesion.organizationId}/marcajes_asistencia`)
      .where("trabajadorId", "==", sesion.trabajadorId);

    // Si el índice compuesto (trabajadorId ↑, timestamp ↓) todavía no existe o
    // se está construyendo, Firestore responde FAILED_PRECONDITION y el
    // trabajador se quedaba sin su historial. En ese caso se lee sin
    // `orderBy` y se ordena en memoria: más lento, pero el portal no cae.
    let snap;
    try {
      snap = await propias.orderBy("timestamp", "desc").limit(limite).get();
    } catch (e) {
      if (!faltaIndice(e)) throw e;
      console.warn(
        "[api/portal/asistencia GET] Falta el índice marcajes_asistencia (trabajadorId, timestamp desc): se ordena en memoria. Desplegar firestore.indexes.json.",
      );
      snap = await propias.limit(LIMITE_RESPALDO).get();
    }

    // Filtro de estado en memoria — más simple y sin índice compuesto.
    // El portal solo ve sus propios marcajes, el volumen es pequeño.
    const docs = snap.docs.filter(
      (d) => (d.data().estado ?? "valido") !== "anulado",
    );

    // Nombre de cada obra (una lectura por obra distinta), solo si es de la misma organización.
    const ids = [
      ...new Set(
        docs
          .map((d) => d.data().proyectoId)
          .filter((p): p is string => typeof p === "string" && p !== ""),
      ),
    ];
    const nombres = new Map<string, string | null>();
    await Promise.all(
      ids.map(async (id) => {
        try {
          const p = await db.collection("proyectos").doc(id).get();
          const datos = p.exists ? p.data() : undefined;
          nombres.set(
            id,
            datos?.organizationId === sesion.organizationId &&
              typeof datos?.nombre === "string"
              ? datos.nombre
              : null,
          );
        } catch {
          nombres.set(id, null);
        }
      }),
    );

    const marcajes = docs
      .map((d) => {
        const data = d.data();
        const proyectoId =
          typeof data.proyectoId === "string" ? data.proyectoId : "";
        return marcaADto(d.id, data, nombres.get(proyectoId) ?? null);
      })
      .filter((m): m is MarcaDTO => m !== null)
      // Orden por la hora ya normalizada: si hay datos mezclados (ms y Timestamp), `orderBy` no los ordena entre sí.
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limite);

    // Si ya no puede marcar, la pantalla lo dice en vez de ofrecer el botón.
    const ficha = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    const aviso = ficha.exists && vinculoTerminado(ficha.data()) ? MENSAJE_VINCULO_TERMINADO : undefined;

    return responder({ ok: true, marcajes, hoy: claveDia(new Date()), aviso });
  } catch (e) {
    console.error("[api/portal/asistencia GET] Error", e);
    return responder(
      {
        error:
          "No pudimos cargar tus marcas. Inténtalo de nuevo en un momento.",
      },
      500,
    );
  }
}

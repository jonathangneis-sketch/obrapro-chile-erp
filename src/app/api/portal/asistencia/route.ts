import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import type { GeoPoint } from "@/types/asistencia";
import { resolverHoraMarcaje } from "@/lib/domain/hr/jornadaDiaria";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { actualizarResumenJornada, datosJornadaTrabajador } from "@/lib/services/resumenJornadaAdminService";

export const runtime = "nodejs";

/** Marcaje que no se registra por una regla de negocio (no es un error del servidor). */
class MarcajeRechazado extends Error {}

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

function getDistanceFromLatLonInM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // Radio de la Tierra en metros
  const p1 = lat1 * Math.PI/180;
  const p2 = lat2 * Math.PI/180;
  const dp = (lat2-lat1) * Math.PI/180;
  const dl = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(dp/2) * Math.sin(dp/2) +
            Math.cos(p1) * Math.cos(p2) *
            Math.sin(dl/2) * Math.sin(dl/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return Math.round(R * c);
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;
  const organizationId = sesion.organizationId;
  const trabajadorId = sesion.trabajadorId;

  let body: { tipo: string; geolocalizacion?: GeoPoint | null; timestampOffline?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo de la petición inválido." }, { status: 400 });
  }

  const tipo = body.tipo;
  if (!tipo || !["entrada", "salida", "inicio_colacion", "fin_colacion"].includes(tipo)) {
    return NextResponse.json({ error: "Tipo de marcaje inválido." }, { status: 400 });
  }

  const db = adminDb();

  // Obtener trabajador para saber su proyecto actual y nombre completo
  const trabajadorSnap = await db.collection("trabajadores").doc(trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return NextResponse.json({ error: "Trabajador no encontrado." }, { status: 404 });
  }
  const trabajadorData = trabajadorSnap.data() as any;
  if (trabajadorData.organizationId !== organizationId) {
    return NextResponse.json({ error: "Trabajador no autorizado." }, { status: 403 });
  }

  const proyectoId = trabajadorData.proyectoId;
  if (!proyectoId) {
    return NextResponse.json({ error: "El trabajador no tiene proyecto asignado." }, { status: 422 });
  }
  const trabajadorNombre = `${trabajadorData.nombres || ""} ${trabajadorData.apellidos || ""}`.trim();

  const proyectoSnap = await db.collection("proyectos").doc(proyectoId).get();
  const proyectoData = proyectoSnap.exists ? proyectoSnap.data() : null;

  const orgPath = `organizaciones/${organizationId}`;
  const tailRef = db.doc(`${orgPath}/asistencia_tails/${trabajadorId}`);
  const docRef = db.collection(`${orgPath}/marcajes_asistencia`).doc();

  // Fuzzy Geofencing
  let distanciaMetros: number | null = null;
  let dentroGeocerca: boolean | null = null;
  let errorGPS = "";
  
  if (body.geolocalizacion && proyectoData?.geolocalizacion) {
    distanciaMetros = getDistanceFromLatLonInM(
      body.geolocalizacion.lat, 
      body.geolocalizacion.lng, 
      proyectoData.geolocalizacion.latitude, 
      proyectoData.geolocalizacion.longitude
    );
    // 50m radio oficial + 30m tolerancia GPS (Fuzzy) = 80m MAX
    dentroGeocerca = distanciaMetros <= 80;
    if (!dentroGeocerca) {
      errorGPS = `Estás demasiado lejos de la obra (${distanciaMetros} metros). Acércate e inténtalo de nuevo.`;
    }
  } else if (!body.geolocalizacion) {
    errorGPS = "Necesitamos tu ubicación GPS para verificar que estás en la obra.";
  }

  if (errorGPS) {
    return NextResponse.json({ error: errorGPS }, { status: 400 });
  }

  try {
    const marcaje = await db.runTransaction(async (tx) => {
      const tailSnap = await tx.get(tailRef);
      const tail = tailSnap.exists ? (tailSnap.data() as { hash: string; timestamp?: number }) : null;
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
        timestampOfflineMs: typeof body.timestampOffline === "number" ? body.timestampOffline : null,
        ultimoMarcajeMs: tail?.timestamp ?? null,
      });
      if (!hora.ok) throw new MarcajeRechazado(hora.error);
      const timestampMs = hora.timestampMs;

      // Fecha civil de Chile: con toISOString() (UTC) un marcaje después de
      // las 21:00 quedaba en el día siguiente.
      const fechaISO = fechaISOChile(new Date(timestampMs));
      const hash = buildMarcajeHash(hashPrevio, trabajadorId, tipo, proyectoId, organizationId, timestampMs);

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
        dentroGeocerca,
        distanciaMetros,
        hashPrevio,
        hash,
        estado: "valido",
        motivoManual: distanciaMetros && distanciaMetros > 50 && distanciaMetros <= 80 ? "Marcado con baja precisión de GPS" : "Marcado desde Portal Trabajador",
        marcajeCorregidoId: null,
      };

      tx.set(docRef, { ...marcajePayload, _serverTimestamp: FieldValue.serverTimestamp() });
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
      jornada: await datosJornadaTrabajador(organizationId, trabajadorId, trabajadorData, marcaje.fechaISO),
    });

    return NextResponse.json({ ok: true, marcaje });
  } catch (error) {
    if (error instanceof MarcajeRechazado) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    console.error("[api/portal/asistencia] Error registrando marcaje:", error);
    return NextResponse.json({ error: "No se pudo registrar el marcaje." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  // Obtener historial de asistencia (últimos 5 marcajes)
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const db = adminDb();
  try {
    const snap = await db.collection(`organizaciones/${sesion.organizationId}/marcajes_asistencia`)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .orderBy("timestamp", "desc")
      .limit(50)
      .get();
      
    const marcajes = snap.docs
      // Filtro de estado en memoria — más simple y sin índice compuesto.
      // El portal solo ve sus propios marcajes, el volumen es pequeño.
      .filter(doc => (doc.data().estado ?? "valido") !== "anulado")
      .map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        tipo: data.tipo,
        timestamp: data.timestamp,
        fechaISO: data.fechaISO,
        // El front (historial) usa estos dos para mostrar los badges
        // "Offline" y "Con GPS" — sin ellos el indicador nunca aparecía.
        timestampOffline: data.metodo === "portal_offline" ? data.timestamp : null,
        geolocalizacion: data.geolocalizacion ?? null,
      };
    });

    return NextResponse.json({ ok: true, marcajes });
  } catch(e) {
    console.error("[api/portal/asistencia GET] Error", e);
    return NextResponse.json({ error: "Error al cargar historial" }, { status: 500 });
  }
}

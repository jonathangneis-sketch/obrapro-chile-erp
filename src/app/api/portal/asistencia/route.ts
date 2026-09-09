import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { HORAS_JORNADA_DIARIA, type MarcajeAsistencia, type GeoPoint } from "@/types/asistencia";

export const runtime = "nodejs";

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
      const hashPrevio = tailSnap.exists ? (tailSnap.data() as { hash: string }).hash : "GENESIS";

      // Si viene timestamp offline, lo respetamos (con un tope maximo de 24h para evitar fraude extremo)
      const now = Date.now();
      let timestampMs = now;
      if (body.timestampOffline && now - body.timestampOffline < 86400000) {
        timestampMs = body.timestampOffline;
      }

      const fechaISO = new Date(timestampMs).toISOString().slice(0, 10);
      const hash = buildMarcajeHash(hashPrevio, trabajadorId, tipo, proyectoId, organizationId, timestampMs);

      const marcajePayload = {
        organizationId,
        proyectoId,
        trabajadorId,
        trabajadorNombre,
        tipo,
        timestamp: timestampMs,
        fechaISO,
        metodo: body.timestampOffline ? "portal_offline" : "portal_online",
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
      tx.set(tailRef, { hash });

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

    // Actualizar resumen jornada
    await actualizarResumenJornada(db, organizationId, proyectoId, trabajadorId, trabajadorNombre, marcaje.fechaISO);

    return NextResponse.json({ ok: true, marcaje });
  } catch (error) {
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

async function actualizarResumenJornada(
  db: FirebaseFirestore.Firestore,
  orgId: string,
  proyectoId: string,
  trabajadorId: string,
  trabajadorNombre: string,
  fechaISO: string,
): Promise<void> {
  const orgPath = `organizaciones/${orgId}`;
  const snap = await db
    .collection(`${orgPath}/marcajes_asistencia`)
    .where("trabajadorId", "==", trabajadorId)
    .where("fechaISO", "==", fechaISO)
    .where("estado", "==", "valido")
    .orderBy("timestamp", "asc")
    .get();
  
  const marcajes = snap.docs.map((d) => d.data() as MarcajeAsistencia);
  const entrada = marcajes.find((m) => m.tipo === "entrada")?.timestamp ?? null;
  const salida = marcajes.find((m) => m.tipo === "salida")?.timestamp ?? null;
  const inicioColacion = marcajes.find((m) => m.tipo === "inicio_colacion")?.timestamp ?? null;
  const finColacion = marcajes.find((m) => m.tipo === "fin_colacion")?.timestamp ?? null;

  let horasOrdinarias = 0;
  let horasExtra = 0;
  let minutosColacion = 0;

  if (entrada && salida) {
    const entradaMs = Number(entrada);
    const salidaMs = Number(salida);

    if (inicioColacion && finColacion) {
      minutosColacion = Math.round((Number(finColacion) - Number(inicioColacion)) / 60_000);
    }

    const horasTotales = (salidaMs - entradaMs) / 3_600_000 - minutosColacion / 60;
    horasOrdinarias = Math.min(horasTotales, HORAS_JORNADA_DIARIA);
    horasExtra = Math.max(0, horasTotales - HORAS_JORNADA_DIARIA);
  }

  const anomalias: string[] = [];
  const estadoJornada = !entrada ? "ausente" : !salida ? "parcial" : "completa";
  const id = `${trabajadorId}_${fechaISO}`;

  await db.doc(`${orgPath}/resumen_jornada/${id}`).set({
    id,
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
    minutosAtraso: 0,
    minutosColacion,
    estadoJornada,
    anomalias,
    _syncedAt: FieldValue.serverTimestamp(),
  });
}

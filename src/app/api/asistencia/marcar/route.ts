import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import type {
  TipoMarcaje,
  MetodoMarcaje,
  GeoPoint,
  Geocerca,
  RolUsuario,
  MarcajeAsistencia,
} from "@/types/asistencia";
import { HORAS_JORNADA_DIARIA } from "@/types/asistencia";

/**
 * POST /api/asistencia/marcar
 *
 * ── Por qué existe (fix de seguridad + bug de producción, jul-2026) ──────────
 * `AsistenciaRepository.registrarMarcaje()` (cliente) usaba `Date.now()` del
 * DISPOSITIVO como entrada de la cadena de hashes SHA-256 y como el campo
 * `timestamp` canónico del marcaje, mientras su propio docstring afirmaba
 * "el timestamp lo pone Firestore (serverTimestamp) — no el dispositivo".
 * Cualquier trabajador podía adelantar o atrasar el reloj de su celular y
 * el marcaje quedaba con una hora fabricada pero perfectamente autoconsistente
 * (la cadena de hashes no detecta esto: solo prueba que nadie la alteró
 * DESPUÉS de creada, no que el timestamp de origen sea verdadero). Esto
 * invalida la garantía de inalterabilidad exigida por la Resolución Exenta
 * N°38 de la Dirección del Trabajo.
 *
 * Además, `firestore.rules` para `organizaciones/{orgId}/asistencia_tails`
 * NO tiene regla propia y cae en el catch-all `allow write: if
 * esOwnerOEditor(orgId)` — un trabajador anónimo que escanea el QR NUNCA es
 * owner/editor, así que el `transaction.set(tailRef, ...)` fallaba con
 * "permission-denied" y abortaba la transacción completa. El flujo público
 * de marcaje por QR estaba roto en producción, no solo era inseguro.
 *
 * Este endpoint corre con Admin SDK (Node runtime, reloj del servidor,
 * bypassa Security Rules) y es ahora la ÚNICA vía para crear un marcaje:
 *  - El timestamp de la cadena de hashes es `Date.now()` del SERVIDOR.
 *  - `organizationId`/`proyectoId` se resuelven server-side (del qr_token o
 *    del custom claim del usuario autenticado), nunca del body del cliente.
 *  - `trabajadorNombre` se lee de la nómina real, nunca del body del cliente.
 *  - `firestore.rules` ahora niega `create` directo en `marcajes_asistencia`
 *    (ver comentario ahí) — solo Admin SDK puede escribir.
 */

interface MarcarBody {
  metodo: MetodoMarcaje;
  qrToken?: string;
  proyectoId?: string;
  trabajadorId?: string;
  tipo?: TipoMarcaje;
  geolocalizacion?: GeoPoint | null;
  motivoManual?: string | null;
  deviceId?: string | null;
}

const TIPOS_VALIDOS: TipoMarcaje[] = [
  "entrada",
  "salida",
  "inicio_colacion",
  "fin_colacion",
];
const METODOS_VALIDOS: MetodoMarcaje[] = [
  "qr_scan",
  "capataz",
  "manual_supervisor",
];

function haversineMetros(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6_371_000;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildMarcajeHash(
  hashPrevio: string,
  trabajadorId: string,
  tipo: TipoMarcaje,
  proyectoId: string,
  orgId: string,
  timestampMs: number,
): string {
  const raw = `${hashPrevio}|${trabajadorId}|${tipo}|${proyectoId}|${orgId}|${timestampMs}`;
  return createHash("sha256").update(raw).digest("hex");
}

export async function POST(req: Request) {
  const authResult = await verifyRequestAuth(req);
  if (authResult.error !== null) return authResult.error;
  const { uid, organizationId: claimOrgId, role, payload } = authResult;

  let body: MarcarBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo de la petición inválido." }, { status: 400 });
  }

  if (!body.metodo || !METODOS_VALIDOS.includes(body.metodo)) {
    return NextResponse.json({ error: "Método de marcaje inválido." }, { status: 400 });
  }
  if (!body.tipo || !TIPOS_VALIDOS.includes(body.tipo)) {
    return NextResponse.json({ error: "Tipo de marcaje inválido." }, { status: 400 });
  }
  if (!body.trabajadorId || typeof body.trabajadorId !== "string") {
    return NextResponse.json({ error: "Falta el trabajador." }, { status: 400 });
  }

  const db = adminDb();

  let organizationId: string;
  let proyectoId: string;
  let geocerca: Geocerca | null = null;
  let validadoPor: string | null = null;
  let validadoPorNombre: string | null = null;
  let rolUsuario: RolUsuario;

  if (body.metodo === "qr_scan") {
    if (!body.qrToken) {
      return NextResponse.json({ error: "Falta el token del QR." }, { status: 400 });
    }
    const tokenSnap = await db.collection("qr_tokens").doc(body.qrToken).get();
    if (!tokenSnap.exists) {
      return NextResponse.json({ error: "QR no encontrado." }, { status: 404 });
    }
    const tokenData = tokenSnap.data() as Record<string, unknown>;
    if (tokenData.activo !== true) {
      return NextResponse.json({ error: "Este QR fue revocado." }, { status: 403 });
    }
    organizationId = tokenData.organizationId as string;
    proyectoId = tokenData.proyectoId as string;
    geocerca = (tokenData.geocerca as Geocerca | undefined) ?? null;
    if (!organizationId || !proyectoId) {
      return NextResponse.json({ error: "El QR está mal formado." }, { status: 422 });
    }
    
    // Security Fix: Prevent one phone from marking attendance for multiple workers in a single day
    if (!body.deviceId) {
      return NextResponse.json({ error: "Falta identificación de dispositivo." }, { status: 400 });
    }
    const hoyISO = new Date().toISOString().slice(0, 10);
    const deviceRef = await db.collection(`organizaciones/${organizationId}/marcajes_asistencia`)
      .where("metodo", "==", "qr_scan")
      .where("deviceId", "==", body.deviceId)
      .where("fechaISO", "==", hoyISO)
      .get();
      
    if (!deviceRef.empty) {
      const otroTrabajador = deviceRef.docs.find(d => d.data().trabajadorId !== body.trabajadorId);
      if (otroTrabajador) {
        return NextResponse.json(
          { error: "Este dispositivo ya registró asistencia para otro trabajador hoy. Cada trabajador debe usar su propio teléfono." },
          { status: 403 }
        );
      }
    }
    
    rolUsuario = "trabajador";
  } else {
    // capataz / manual_supervisor — requiere sesión real con organización asignada.
    if (!claimOrgId) {
      return NextResponse.json(
        { error: "Tu usuario no tiene una organización asignada." },
        { status: 403 },
      );
    }
    const deny = denyIfReadOnly(role);
    if (deny) return deny;
    if (!body.proyectoId) {
      return NextResponse.json({ error: "Falta el proyecto." }, { status: 400 });
    }
    organizationId = claimOrgId;
    proyectoId = body.proyectoId;
    validadoPor = uid;
    validadoPorNombre = (payload.name as string | undefined) ?? null;
    rolUsuario = body.metodo === "capataz" ? "capataz" : "rrhh";
  }

  // Nunca confiar en trabajadorNombre del cliente — se lee de la nómina real.
  //
  // ⚠ Fix ago-2026: leía de organizaciones/{orgId}/trabajadores (subcolección
  // legada, abandonada desde el 23-jul-2026 — ver qr/[token]/route.ts). Ahora
  // lee de la colección plana canónica trabajadores/{id}. A diferencia de la
  // ruta anidada, la colección plana no scopea el tenant por path, así que
  // hay que verificar organizationId explícitamente (Admin SDK bypassea
  // Firestore Rules) para no permitir marcar asistencia de un trabajador de
  // OTRA organización con solo adivinar/probar su id.
  const trabajadorSnap = await db.collection("trabajadores").doc(body.trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return NextResponse.json({ error: "Trabajador no encontrado." }, { status: 404 });
  }
  const trabajador = trabajadorSnap.data() as Record<string, unknown>;
  if (trabajador.organizationId !== organizationId) {
    return NextResponse.json({ error: "Trabajador no encontrado." }, { status: 404 });
  }
  if (trabajador.proyectoId !== proyectoId) {
    return NextResponse.json(
      { error: "El trabajador no pertenece a este proyecto." },
      { status: 422 },
    );
  }
  const trabajadorNombre = `${(trabajador.nombres as string) ?? ""} ${(trabajador.apellidos as string) ?? ""}`.trim();

  const geolocalizacion = body.geolocalizacion ?? null;
  let dentroGeocerca: boolean | null = null;
  let distanciaMetros: number | null = null;
  if (geolocalizacion && geocerca) {
    distanciaMetros = haversineMetros(
      geolocalizacion.lat,
      geolocalizacion.lng,
      geocerca.lat,
      geocerca.lng,
    );
    dentroGeocerca = distanciaMetros <= geocerca.radioMetros;
  }

  const orgPath = `organizaciones/${organizationId}`;
  const tailRef = db.doc(`${orgPath}/asistencia_tails/${body.trabajadorId}`);
  const docRef = db.collection(`${orgPath}/marcajes_asistencia`).doc();
  const tipo = body.tipo;
  const metodo = body.metodo;
  const motivoManual = body.motivoManual ?? null;

  try {
    const marcaje = await db.runTransaction(async (tx) => {
      const tailSnap = await tx.get(tailRef);
      const hashPrevio = tailSnap.exists ? (tailSnap.data() as { hash: string }).hash : "GENESIS";

      // Reloj del SERVIDOR (Node runtime, Admin SDK) — no manipulable por el
      // dispositivo del trabajador. Ver comentario de cabecera de este archivo.
      const timestampMs = Date.now();
      const fechaISO = new Date(timestampMs).toISOString().slice(0, 10);
      const hash = buildMarcajeHash(
        hashPrevio,
        body.trabajadorId!,
        tipo,
        proyectoId,
        organizationId,
        timestampMs,
      );

      const marcajePayload = {
        organizationId,
        proyectoId,
        trabajadorId: body.trabajadorId!,
        trabajadorNombre,
        tipo,
        // Se almacena como number ms (no Timestamp) para poder validar el
        // hash matemáticamente — mismo formato que usaba el repositorio de
        // cliente antes de este fix.
        timestamp: timestampMs,
        fechaISO,
        metodo,
        validadoPor,
        validadoPorNombre,
        geolocalizacion,
        dentroGeocerca,
        distanciaMetros,
        hashPrevio,
        hash,
        estado: "valido",
        motivoManual,
        marcajeCorregidoId: null,
        deviceId: body.deviceId ?? null,
      };

      tx.set(docRef, { ...marcajePayload, _serverTimestamp: FieldValue.serverTimestamp() });
      tx.set(tailRef, { hash });

      return { id: docRef.id, ...marcajePayload };
    });

    await db.collection(`${orgPath}/audit_log_asistencia`).add({
      organizationId,
      marcajeId: docRef.id,
      accion: "creado",
      realizadoPor: validadoPor ?? "worker_anonimo",
      rolUsuario,
      timestamp: FieldValue.serverTimestamp(),
      valorAnterior: null,
      valorNuevo: marcaje as unknown as Record<string, unknown>,
      motivo: `Marcaje de ${tipo} registrado via ${metodo}`,
      ipCliente: null,
    });

    await actualizarResumenJornada(
      organizationId,
      proyectoId,
      body.trabajadorId!,
      trabajadorNombre,
      marcaje.fechaISO,
    );

    return NextResponse.json(marcaje);
  } catch (error) {
    console.error("[api/asistencia/marcar] Error registrando marcaje:", error);
    return NextResponse.json({ error: "No se pudo registrar el marcaje." }, { status: 500 });
  }
}

/** Recalcula y persiste el ResumenJornada — réplica server-side (Admin SDK) de
 * AsistenciaRepository.actualizarResumenJornada(), necesaria porque esa versión
 * usa el SDK de cliente y no puede correr en este runtime. */
async function actualizarResumenJornada(
  orgId: string,
  proyectoId: string,
  trabajadorId: string,
  trabajadorNombre: string,
  fechaISO: string,
): Promise<void> {
  const db = adminDb();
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
  const inicioColacion =
    marcajes.find((m) => m.tipo === "inicio_colacion")?.timestamp ?? null;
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
  const fueraGeocerca = marcajes.some((m) => m.dentroGeocerca === false);
  if (fueraGeocerca) anomalias.push("fuera_geocerca");
  if (marcajes.filter((m) => m.tipo === "entrada").length > 1) anomalias.push("marcaje_doble");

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

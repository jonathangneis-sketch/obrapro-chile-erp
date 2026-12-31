import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth, denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarPinFirma } from "@/lib/auth/pinFirma";
import { checkRateLimitAsync, rateLimitHeaders } from "@/lib/security/rateLimit";
import { getClientIp } from "@/lib/infrastructure/rateLimiter";
import {
  leerVinculo,
  tocarVinculo,
  vincularSesion,
} from "@/lib/auth/vinculoQr";
import type {
  TipoMarcaje,
  MetodoMarcaje,
  GeoPoint,
  Geocerca,
  RolUsuario,
} from "@/types/asistencia";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import {
  actualizarResumenJornada,
  datosJornadaTrabajador,
} from "@/lib/services/resumenJornadaAdminService";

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
  /**
   * PIN de firma del trabajador. Solo se exige para `qr_scan` cuando la sesión
   * aún no está vinculada a un trabajador (ver lib/auth/vinculoQr.ts).
   * Nunca se persiste ni se registra en logs.
   */
  pin?: string | null;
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

const esIdValido = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 200 && !v.includes("/") && v !== "." && v !== "..";

function esPuntoValido(p: unknown): p is GeoPoint {
  if (typeof p !== "object" || p === null) return false;
  const { lat, lng, precision } = p as Record<string, unknown>;
  const enRango = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  return (
    enRango(lat, -90, 90) &&
    enRango(lng, -180, 180) &&
    (precision === undefined || enRango(precision, 0, 40_000_000))
  );
}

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

/**
 * Estados de la ficha que ya no pueden marcar por QR. `identificar` solo deja
 * pasar «activo» y «licencia»; aquí se rechaza explícitamente lo que no
 * trabaja (una ficha sin `estado`, anterior a ese campo, se deja pasar).
 */
const ESTADOS_SIN_MARCAJE_QR: readonly unknown[] = ["inactivo", "finiquitado", "suspendido"];

/**
 * Topes de intentos de PIN por minuto. Cada intento cuesta una derivación
 * scrypt; el bloqueo de `verificarPinFirma` (5 fallos, 15 min) frena el
 * adivinar, y estos topes frenan el barrido masivo y el gasto de CPU. El de IP
 * coincide con el de `identificar` (60/min) para no estorbar al turno que
 * marca junto en una misma red móvil.
 */
/** Roles que pueden registrar la asistencia de otra persona (capataz o manual). */
const ROLES_MARCAN_POR_OTRO: readonly string[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RRHH",
  "GERENTE_PROYECTO",
  "JEFE_TERRENO",
];
const MAX_MOTIVO_MANUAL = 500;

const TOPE_PIN_POR_TRABAJADOR = { windowMs: 60_000, max: 10 };
const TOPE_PIN_POR_IP = { windowMs: 60_000, max: 60 };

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
  // Único flujo que admite sesión anónima (el trabajador que escanea el QR).
  const authResult = await verifyRequestAuth(req, { permitirAnonimo: true });
  if (authResult.error !== null) return authResult.error;
  const { uid, organizationId: claimOrgId, role, rolAplicacion, payload } = authResult;

  let body: MarcarBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Cuerpo de la petición inválido." },
      { status: 400 },
    );
  }

  if (!body.metodo || !METODOS_VALIDOS.includes(body.metodo)) {
    return NextResponse.json(
      { error: "Método de marcaje inválido." },
      { status: 400 },
    );
  }
  if (!body.tipo || !TIPOS_VALIDOS.includes(body.tipo)) {
    return NextResponse.json(
      { error: "Tipo de marcaje inválido." },
      { status: 400 },
    );
  }
  if (!body.trabajadorId || typeof body.trabajadorId !== "string") {
    return NextResponse.json(
      { error: "Falta el trabajador." },
      { status: 400 },
    );
  }
  // Los ids arman rutas de Firestore: sin barras ni tamaños arbitrarios.
  const idsOpcionales = [body.qrToken, body.proyectoId, body.deviceId];
  if (!esIdValido(body.trabajadorId) || idsOpcionales.some((v) => v != null && v !== "" && !esIdValido(v))) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }
  if (body.geolocalizacion != null && !esPuntoValido(body.geolocalizacion)) {
    return NextResponse.json({ error: "Ubicación inválida." }, { status: 400 });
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
      return NextResponse.json(
        { error: "Falta el token del QR." },
        { status: 400 },
      );
    }
    const tokenSnap = await db.collection("qr_tokens").doc(body.qrToken).get();
    if (!tokenSnap.exists) {
      return NextResponse.json({ error: "QR no encontrado." }, { status: 404 });
    }
    const tokenData = tokenSnap.data() as Record<string, unknown>;
    if (tokenData.activo !== true) {
      return NextResponse.json(
        { error: "Este QR fue revocado." },
        { status: 403 },
      );
    }
    organizationId = tokenData.organizationId as string;
    proyectoId = tokenData.proyectoId as string;
    geocerca = (tokenData.geocerca as Geocerca | undefined) ?? null;
    if (!organizationId || !proyectoId) {
      return NextResponse.json(
        { error: "El QR está mal formado." },
        { status: 422 },
      );
    }

    // Security Fix: Prevent one phone from marking attendance for multiple workers in a single day
    if (!body.deviceId) {
      return NextResponse.json(
        { error: "Falta identificación de dispositivo." },
        { status: 400 },
      );
    }
    const hoyISO = fechaISOChile();
    const deviceRef = await db
      .collection(`organizaciones/${organizationId}/marcajes_asistencia`)
      .where("metodo", "==", "qr_scan")
      .where("deviceId", "==", body.deviceId)
      .where("fechaISO", "==", hoyISO)
      .get();

    if (!deviceRef.empty) {
      const otroTrabajador = deviceRef.docs.find(
        (d) => d.data().trabajadorId !== body.trabajadorId,
      );
      if (otroTrabajador) {
        return NextResponse.json(
          {
            error:
              "Este dispositivo ya registró asistencia para otro trabajador hoy. Cada trabajador debe usar su propio teléfono.",
          },
          { status: 403 },
        );
      }
    }

    rolUsuario = "trabajador";

    // ── Vínculo sesión ↔ trabajador (fix de seguridad crítico, oct-2026) ──────
    //
    // La sesión de este flujo es ANÓNIMA (signInAnonymously en el cliente): un
    // token anónimo no prueba quién eres. Antes de dejar que escriba en la
    // cadena de hashes exigida por la Res. Ex. N°38 de la DT, el servidor exige
    // prueba real de identidad: el PIN de firma del trabajador (scrypt + salt,
    // lib/auth/pinFirma.ts) y liga el `uid` autenticado a ese trabajador.
    //
    // Desde ese momento esa sesión SOLO puede marcar a ese trabajador. En un
    // teléfono compartido el siguiente ingresa con su propio PIN, que reemplaza
    // el vínculo — siempre mediando una prueba válida, nunca una adivinanza.
    const vinculo = await leerVinculo(db, organizationId, uid);

    if (vinculo && vinculo.trabajadorId !== body.trabajadorId) {
      return NextResponse.json(
        {
          error:
            "Este teléfono ya quedó asociado a otro trabajador. Usa tu propio teléfono o pide a tu capataz que registre tu asistencia.",
          requiereLiberarSesion: true,
        },
        { status: 403 },
      );
    }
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
    // Marcar a nombre de otro queda en la cadena de la Res. Ex. N°38 con
    // «rol_autorizado»: solo quien dirige la cuadrilla o lleva la nómina.
    // Un token antiguo de dueño sin rol de aplicación es SUPER_ADMIN.
    const rolApp =
      rolAplicacion || (role === "owner" ? "SUPER_ADMIN" : undefined);
    if (!rolApp || !ROLES_MARCAN_POR_OTRO.includes(rolApp)) {
      return NextResponse.json(
        { error: "Tu rol no puede registrar la asistencia de otras personas." },
        { status: 403 },
      );
    }
    if (body.metodo === "manual_supervisor") {
      const motivo = typeof body.motivoManual === "string" ? body.motivoManual.trim() : "";
      if (!motivo) {
        return NextResponse.json(
          { error: "Escribe el motivo del registro manual." },
          { status: 400 },
        );
      }
    }
    if (!body.proyectoId) {
      return NextResponse.json(
        { error: "Falta el proyecto." },
        { status: 400 },
      );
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
  const trabajadorSnap = await db
    .collection("trabajadores")
    .doc(body.trabajadorId)
    .get();
  if (!trabajadorSnap.exists) {
    return NextResponse.json(
      { error: "Trabajador no encontrado." },
      { status: 404 },
    );
  }
  const trabajador = trabajadorSnap.data() as Record<string, unknown>;
  if (trabajador.organizationId !== organizationId) {
    return NextResponse.json(
      { error: "Trabajador no encontrado." },
      { status: 404 },
    );
  }
  if (trabajador.proyectoId !== proyectoId) {
    return NextResponse.json(
      { error: "El trabajador no pertenece a este proyecto." },
      { status: 422 },
    );
  }
  if (body.metodo === "qr_scan" && ESTADOS_SIN_MARCAJE_QR.includes(trabajador.estado)) {
    return NextResponse.json(
      { error: "Trabajador no encontrado." },
      { status: 404 },
    );
  }
  const trabajadorNombre =
    `${(trabajador.nombres as string) ?? ""} ${(trabajador.apellidos as string) ?? ""}`.trim();

  // ── Prueba de identidad del marcaje por QR (fix de seguridad crítico, oct-2026) ──
  //
  // Va DESPUÉS de validar que el trabajador pertenece a esta organización y a
  // este proyecto, y a propósito: si se verificara antes, un atacante podría
  // usar la ruta como oráculo para probar PINes de trabajadores ajenos
  // (probaría RUTs hasta que una respuesta 200 delate cuál existe y cuál tiene
  // PIN). El orden correcto es: primero confirmar a QUIÉN pertenece el registro,
  // después probar que el solicitante ES esa persona.
  let evidenciaIdentidad: "pin" | "sesion_vinculada" | "rol_autorizado" =
    "rol_autorizado";

  if (body.metodo === "qr_scan") {
    const vinculoActual = await leerVinculo(db, organizationId, uid);

    if (!vinculoActual) {
      if (!body.pin) {
        return NextResponse.json(
          {
            error:
              "Para registrar asistencia necesitas confirmar tu PIN de firma. Si no lo tienes configurado, créalo en tu Perfil del Portal o pídelo a tu jefatura.",
            pinRequerido: true,
          },
          { status: 401 },
        );
      }
      // Topes parejos (cuentan aciertos y fallos) y ANTES de gastar scrypt.
      const topes = [
        [`asistencia-pin-ip:${getClientIp(req)}`, TOPE_PIN_POR_IP],
        [`asistencia-pin-trab:${body.trabajadorId}`, TOPE_PIN_POR_TRABAJADOR],
      ] as const;
      for (const [clave, tope] of topes) {
        const rl = await checkRateLimitAsync(clave, tope);
        if (!rl.allowed) {
          return NextResponse.json(
            { error: "Demasiados intentos con el PIN. Espera un minuto e intenta de nuevo." },
            { status: 429, headers: rateLimitHeaders(rl) },
          );
        }
      }
      // Un PIN antiguo de 4 dígitos sigue marcando: la asistencia no se frena.
      const verif = await verificarPinFirma(body.trabajadorId, body.pin, { admitirPinCorto: true });
      if (!verif.ok) {
        if (verif.pinNoConfigurado) {
          return NextResponse.json(
            {
              error:
                "Todavía no tienes un PIN de firma configurado. Créalo en tu Perfil del Portal o pide que tu jefatura lo habilite.",
              pinNoConfigurado: true,
            },
            { status: 409 },
          );
        }
        if (verif.pinBloqueado) {
          return NextResponse.json(
            { error: verif.error, pinBloqueado: true },
            { status: 423 },
          );
        }
        return NextResponse.json(
          { error: verif.error },
          { status: verif.status },
        );
      }
      // El PIN es válido: esta sesión autenticada queda comprometida con este
      // trabajador. Un mismo `uid` no podrá volver a marcar por otra persona.
      await vincularSesion(db, {
        organizationId,
        uid,
        trabajadorId: body.trabajadorId,
        proyectoId,
        metodo: "pin",
      });
      evidenciaIdentidad = "pin";
    } else {
      evidenciaIdentidad = "sesion_vinculada";
    }
  }

  // Solo lat, lng y precisión: nada más del cliente queda en el marcaje.
  const punto = body.geolocalizacion;
  const geolocalizacion = punto
    ? ({
        lat: punto.lat,
        lng: punto.lng,
        ...(punto.precision === undefined ? {} : { precision: punto.precision }),
      } as GeoPoint)
    : null;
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
  const motivoManual =
    typeof body.motivoManual === "string" && body.motivoManual.trim()
      ? body.motivoManual.trim().slice(0, MAX_MOTIVO_MANUAL)
      : null;

  try {
    const marcaje = await db.runTransaction(async (tx) => {
      const tailSnap = await tx.get(tailRef);
      const hashPrevio = tailSnap.exists
        ? (tailSnap.data() as { hash: string }).hash
        : "GENESIS";

      // Reloj del SERVIDOR (Node runtime, Admin SDK) — no manipulable por el
      // dispositivo del trabajador. Ver comentario de cabecera de este archivo.
      const timestampMs = Date.now();
      // Fecha civil de Chile (con UTC, un marcaje después de las 21:00 caía al día siguiente).
      const fechaISO = fechaISOChile(new Date(timestampMs));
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
        /**
         * Cómo se probó la identidad de quien marcó. Es lo que distingue un
         * marcaje con respaldo de un marcaje de sesión anónima sin prueba, y es
         * lo que un fiscalizador necesita ver para creer en la cadena.
         */
        evidenciaIdentidad,
        sesionVinculadaUid: body.metodo === "qr_scan" ? uid : null,
      };

      tx.set(docRef, {
        ...marcajePayload,
        _serverTimestamp: FieldValue.serverTimestamp(),
      });
      tx.set(tailRef, { hash, timestamp: timestampMs });

      return { id: docRef.id, ...marcajePayload };
    });

    // La sesión del marcaje por QR ahora está vinculada a un trabajador con
    // identidad probada, así que el audit log registra el uid real y no un
    // "worker_anonimo" que no permite rastrear a nadie.
    if (body.metodo === "qr_scan") {
      await tocarVinculo(db, organizationId, uid).catch((e: unknown) => {
        // El marcaje YA está escrito y validado: un fallo al tocar la marca de
        // actividad no debe invalidarlo ni devolver un 500 al trabajador que
        // ya marcó. Se loguea y sigue.
        console.error(
          "[api/asistencia/marcar] No se pudo actualizar el vínculo de sesión:",
          e,
        );
      });
    }

    // El marcaje YA quedó escrito en la transacción. Si la bitácora o el
    // resumen fallan, responder 500 haría que el teléfono reintente y deje una
    // segunda marca en la cadena de hashes: se registra el error y se responde
    // con el marcaje.
    try {
      await db.collection(`${orgPath}/audit_log_asistencia`).add({
        organizationId,
        marcajeId: docRef.id,
        accion: "creado",
        realizadoPor: validadoPor ?? uid,
        rolUsuario,
        timestamp: FieldValue.serverTimestamp(),
        valorAnterior: null,
        valorNuevo: marcaje as unknown as Record<string, unknown>,
        motivo: `Marcaje de ${tipo} registrado via ${metodo} (identidad: ${evidenciaIdentidad})`,
        ipCliente: null,
      });

      await actualizarResumenJornada({
        organizationId,
        proyectoId,
        trabajadorId: body.trabajadorId!,
        trabajadorNombre,
        fechaISO: marcaje.fechaISO,
        jornada: await datosJornadaTrabajador(
          organizationId,
          body.trabajadorId!,
          trabajador,
          marcaje.fechaISO,
        ),
      });
    } catch (e: unknown) {
      console.error(
        "[api/asistencia/marcar] Marcaje guardado, pero falló la bitácora o el resumen de jornada:",
        e,
      );
    }

    return NextResponse.json(marcaje);
  } catch (error) {
    console.error("[api/asistencia/marcar] Error registrando marcaje:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el marcaje." },
      { status: 500 },
    );
  }
}

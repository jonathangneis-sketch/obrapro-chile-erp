import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { EstadoObservacion, PrioridadObservacion } from "@/types/observaciones";
import { aFecha } from "@/lib/portal/fechas";

export const runtime = "nodejs";

/** Respuesta JSON que nunca se guarda en caché. */
function responder(cuerpo: unknown, status = 200) {
  return NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

/** Campos de fecha conocidos de una observación: `creadoEn`, `resueltoEn`, `fechaCierre`… */
const ES_CAMPO_FECHA = /(En|Fecha|Hasta|Desde)$|^fecha/;

/** ¿Es un Timestamp de Firestore (Admin o cliente), vivo o ya serializado? */
function esMarcaDeTiempo(v: unknown): boolean {
  if (v === null || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.toDate === "function" || typeof o.seconds === "number" || typeof o._seconds === "number";
}

/**
 * Documento de Firestore a JSON plano para el portal: toda fecha sale como
 * texto ISO (o `null` si no es válida) y se quita `_ts`, el sello interno del
 * servidor. Antes se devolvía `{ id, ...d.data() }`: un Timestamp se
 * serializaba como `{ _seconds }` y la pantalla mostraba «Invalid Date».
 */
function observacionADto(id: string, data: Record<string, unknown>): Record<string, unknown> {
  const salida: Record<string, unknown> = { id };
  for (const [clave, valor] of Object.entries(data)) {
    if (clave === "_ts") continue;
    salida[clave] = esMarcaDeTiempo(valor) || (ES_CAMPO_FECHA.test(clave) && valor != null)
      ? (aFecha(valor)?.toISOString() ?? null)
      : valor;
  }
  return salida;
}

/**
 * SEC-03: ¿el proyecto de la ficha pertenece a la organización del trabajador?
 *
 * El `proyectoId` de la ficha lo puede escribir desde el navegador RR.HH. de
 * cualquier organización, así que NO prueba que la obra sea de la empresa: sin
 * esta comprobación un trabajador podía leer/escribir las observaciones de una
 * obra ajena. Un proyecto inexistente también se rechaza.
 */
async function proyectoEsDeLaOrganizacion(
  db: FirebaseFirestore.Firestore,
  proyectoId: string,
  organizationId: string,
): Promise<boolean> {
  const snap = await db.collection("proyectos").doc(proyectoId).get();
  if (!snap.exists) return false;
  return snap.data()?.organizationId === organizationId;
}

const ERROR_PROYECTO_AJENO =
  "La obra asignada en tu ficha no pertenece a tu empresa. Avisa a Recursos Humanos para que la corrijan.";

/**
 * GET/POST /api/portal/observaciones
 *
 * Permite al trabajador (Portal) ver y levantar observaciones de terreno
 * (punchlist) del proyecto al que está asignado.
 *
 * ── Seguridad ────────────────────────────────────────────────────────────────
 * Auth: `verificarSesionPortal` — exige claim `portal:true`, extrae
 * `organizationId` y `trabajadorId` del token; no hay query-string que
 * permita saltar de tenant ni ver datos de otro trabajador.
 *
 * El `proyectoId` se resuelve desde la ficha del trabajador (campo
 * `proyectoId`), nunca desde el cuerpo de la petición, y además se comprueba
 * que ese proyecto sea de la organización del trabajador (SEC-03).
 *
 * ── Colección ────────────────────────────────────────────────────────────────
 * `proyectos/{proyectoId}/observaciones_terreno/{autoId}` — misma que usa
 * `ObservacionTerrenoRepository` (client-side) y `QuickObservation.tsx`.
 *
 * ── GET ──────────────────────────────────────────────────────────────────────
 * Devuelve las observaciones del proyecto asignado, más recientes primero.
 * Filtro opcional: `?estado=abierta`.
 *
 * ── POST ─────────────────────────────────────────────────────────────────────
 * Crea una observación nueva. Campos requeridos: `descripcion`, `ubicacion`.
 * Opcionales: `prioridad` (default "media"), `fotoUrl`.
 */

const PRIORIDADES_VALIDAS = new Set<PrioridadObservacion>(["baja", "media", "alta", "critica"]);
const ESTADOS_VALIDOS = new Set<EstadoObservacion>(["abierta", "en_proceso", "resuelta", "cerrada"]);

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const db = adminDb();

  // Resolver proyecto desde la ficha del trabajador
  const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return responder({ error: "Ficha de trabajador no encontrada." }, 404);
  }

  const trabajadorData = trabajadorSnap.data()!;
  if (trabajadorData.organizationId !== sesion.organizationId) {
    return responder({ error: "Ficha no pertenece a la organización." }, 403);
  }

  const proyectoId = trabajadorData.proyectoId as string | undefined;
  if (!proyectoId) {
    return responder({
      ok: true,
      observaciones: [],
      mensaje: "No tienes un proyecto asignado actualmente.",
    });
  }

  try {
    if (!(await proyectoEsDeLaOrganizacion(db, proyectoId, sesion.organizationId))) {
      return responder({ error: ERROR_PROYECTO_AJENO }, 403);
    }
    const estadoFiltro = request.nextUrl.searchParams.get("estado") as EstadoObservacion | null;
    const colRef = db.collection("proyectos").doc(proyectoId).collection("observaciones_terreno");

    let q: FirebaseFirestore.Query = colRef.orderBy("creadoEn", "desc").limit(200);
    if (estadoFiltro && ESTADOS_VALIDOS.has(estadoFiltro)) {
      q = colRef
        .where("estado", "==", estadoFiltro)
        .orderBy("creadoEn", "desc")
        .limit(200);
    }

    const snap = await q.get();
    const observaciones = snap.docs.map((d) => observacionADto(d.id, d.data()));

    return responder({ ok: true, observaciones, proyectoId });
  } catch (err) {
    console.error("[api/portal/observaciones GET]", err);
    return responder({ error: "No se pudieron cargar las observaciones." }, 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-observaciones:${auth.sesion.trabajadorId}`, { maxRequests: 20, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas observaciones seguidas. Espera un momento." }, { status: 429 });
  }

  const db = adminDb();

  // Resolver proyecto desde la ficha del trabajador
  const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return responder({ error: "Ficha de trabajador no encontrada." }, 404);
  }

  const trabajadorData = trabajadorSnap.data()!;
  if (trabajadorData.organizationId !== sesion.organizationId) {
    return responder({ error: "Ficha no pertenece a la organización." }, 403);
  }

  const proyectoId = trabajadorData.proyectoId as string | undefined;
  if (!proyectoId) {
    return responder({
      error: "No tienes un proyecto asignado. Contacta a RRHH para que te asignen una obra.",
    }, 400);
  }

  try {
    if (!(await proyectoEsDeLaOrganizacion(db, proyectoId, sesion.organizationId))) {
      return responder({ error: ERROR_PROYECTO_AJENO }, 403);
    }
    const body = await request.json();
    const { descripcion, ubicacion, prioridad, fotoUrl } = body;

    if (!descripcion || typeof descripcion !== "string" || descripcion.trim().length < 5) {
      return responder({ error: "La descripción debe tener al menos 5 caracteres." }, 400);
    }
    if (!ubicacion || typeof ubicacion !== "string" || ubicacion.trim().length < 2) {
      return responder({ error: "La ubicación es requerida." }, 400);
    }

    const prioridadFinal: PrioridadObservacion =
      prioridad && PRIORIDADES_VALIDAS.has(prioridad) ? prioridad : "media";

    const nombreTrabajador = `${trabajadorData.nombres ?? ""} ${trabajadorData.apellidos ?? ""}`.trim();

    const nuevaObservacion = {
      organizationId: sesion.organizationId,
      proyectoId,
      descripcion: descripcion.trim(),
      ubicacion: ubicacion.trim(),
      fotoUrl: fotoUrl ?? null,
      estado: "abierta" as const,
      prioridad: prioridadFinal,
      creadoPor: sesion.trabajadorId,
      creadoPorNombre: nombreTrabajador,
      creadoEn: new Date().toISOString(),
      _ts: FieldValue.serverTimestamp(),
    };

    const colRef = db.collection("proyectos").doc(proyectoId).collection("observaciones_terreno");
    const docRef = await colRef.add(nuevaObservacion);

    return responder({
      ok: true,
      id: docRef.id,
      proyectoId,
    });
  } catch (err) {
    console.error("[api/portal/observaciones POST]", err);
    return responder({ error: "No se pudo registrar la observación." }, 500);
  }
}

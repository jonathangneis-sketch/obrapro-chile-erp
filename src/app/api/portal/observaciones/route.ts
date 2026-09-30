import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import type { EstadoObservacion, PrioridadObservacion } from "@/types/observaciones";

export const runtime = "nodejs";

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
 * `proyectoId`), nunca desde el cuerpo de la petición: un trabajador solo
 * puede levantar observaciones en SU obra asignada.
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
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const db = adminDb();

  // Resolver proyecto desde la ficha del trabajador
  const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return NextResponse.json({ error: "Ficha de trabajador no encontrada." }, { status: 404 });
  }

  const trabajadorData = trabajadorSnap.data()!;
  if (trabajadorData.organizationId !== sesion.organizationId) {
    return NextResponse.json({ error: "Ficha no pertenece a la organización." }, { status: 403 });
  }

  const proyectoId = trabajadorData.proyectoId as string | undefined;
  if (!proyectoId) {
    return NextResponse.json({
      ok: true,
      observaciones: [],
      mensaje: "No tienes un proyecto asignado actualmente.",
    });
  }

  try {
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
    const observaciones = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    return NextResponse.json({ ok: true, observaciones, proyectoId });
  } catch (err) {
    console.error("[api/portal/observaciones GET]", err);
    return NextResponse.json({ error: "No se pudieron cargar las observaciones." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const db = adminDb();

  // Resolver proyecto desde la ficha del trabajador
  const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
  if (!trabajadorSnap.exists) {
    return NextResponse.json({ error: "Ficha de trabajador no encontrada." }, { status: 404 });
  }

  const trabajadorData = trabajadorSnap.data()!;
  if (trabajadorData.organizationId !== sesion.organizationId) {
    return NextResponse.json({ error: "Ficha no pertenece a la organización." }, { status: 403 });
  }

  const proyectoId = trabajadorData.proyectoId as string | undefined;
  if (!proyectoId) {
    return NextResponse.json({
      error: "No tienes un proyecto asignado. Contacta a RRHH para que te asignen una obra.",
    }, { status: 400 });
  }

  try {
    const body = await request.json();
    const { descripcion, ubicacion, prioridad, fotoUrl } = body;

    if (!descripcion || typeof descripcion !== "string" || descripcion.trim().length < 5) {
      return NextResponse.json({ error: "La descripción debe tener al menos 5 caracteres." }, { status: 400 });
    }
    if (!ubicacion || typeof ubicacion !== "string" || ubicacion.trim().length < 2) {
      return NextResponse.json({ error: "La ubicación es requerida." }, { status: 400 });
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

    return NextResponse.json({
      ok: true,
      id: docRef.id,
      proyectoId,
    });
  } catch (err) {
    console.error("[api/portal/observaciones POST]", err);
    return NextResponse.json({ error: "No se pudo registrar la observación." }, { status: 500 });
  }
}

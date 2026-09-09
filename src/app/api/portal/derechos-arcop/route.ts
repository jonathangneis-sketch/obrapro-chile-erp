/**
 * GET/POST /api/portal/derechos-arcop
 *
 * Tramitación formal de RECTIFICACIÓN y OPOSICIÓN (Ley 21.719). Ver
 * `derechosArcop.ts` (`DERECHOS_CON_SOLICITUD`) para por qué solo estos dos
 * derechos pasan por acá: Acceso y Portabilidad se sirven al instante en
 * `/api/portal/mis-datos` y Cancelación tiene su propio botón de "Eliminar
 * Cuenta y Datos" — ninguno de los tres necesita una cola con plazo.
 *
 * Estos dos SÍ la necesitan porque el sistema no puede resolverlos solo: es
 * el CLIENTE (Responsable del Tratamiento) quien decide si corrige o cesa un
 * tratamiento, no ObraPro (Encargado). Esta ruta solo registra la solicitud y
 * arranca el plazo de 30 días corridos — responderla vive en
 * `PATCH /api/rrhh/derechos-arcop/[id]`.
 *
 * `POST` avisa por correo al responsable RRHH de inmediato (no en el resumen
 * del cron): el plazo legal corre desde el instante de la solicitud, así que
 * un aviso que llegara un día después ya restaría un día de margen real.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import {
  calcularPlazoArcop,
  describirPlazoArcop,
  LABEL_DERECHO,
  DERECHOS_CON_SOLICITUD,
  type DerechoArcop,
  type EstadoSolicitudArcop,
} from "@/lib/domain/legal/derechosArcop";
import { notificarSolicitudArcopRecibida } from "@/lib/services/email/rrhhNotificaciones";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";

const COLECCION = "solicitudes_arcop";

function comoFecha(valor: unknown): Date | null {
  const conToDate = valor as { toDate?: () => Date } | undefined;
  return typeof conToDate?.toDate === "function" ? conToDate.toDate() : null;
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const snap = await adminDb()
      .collection(COLECCION)
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();

    const hoy = new Date();
    const solicitudes = snap.docs.map((doc) => {
      const d = doc.data();
      const derecho = d.derecho as DerechoArcop;
      const estado = d.estado as EstadoSolicitudArcop;
      const fechaSolicitud = comoFecha(d.creadoEn) ?? hoy;
      const plazo = calcularPlazoArcop(fechaSolicitud, derecho, estado, hoy);
      return {
        id: doc.id,
        derecho,
        derechoLabel: LABEL_DERECHO[derecho],
        detalle: d.detalle as string,
        campoObjetado: (d.campoObjetado as string | null) ?? null,
        estado,
        respuesta: (d.respuesta as string | null) ?? null,
        fechaSolicitud: fechaSolicitud.toISOString(),
        plazoTexto: describirPlazoArcop(plazo),
        severidad: plazo.severidad,
      };
    });

    solicitudes.sort(
      (a, b) => new Date(b.fechaSolicitud).getTime() - new Date(a.fechaSolicitud).getTime(),
    );

    return NextResponse.json({ ok: true, solicitudes });
  } catch (error) {
    console.error("[api/portal/derechos-arcop GET] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar tus solicitudes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const body = await request.json();
    const derecho = body.derecho as string;
    const detalle = typeof body.detalle === "string" ? body.detalle.trim() : "";
    const campoObjetado =
      typeof body.campoObjetado === "string" && body.campoObjetado.trim().length > 0
        ? body.campoObjetado.trim()
        : null;

    if (!DERECHOS_CON_SOLICITUD.includes(derecho as DerechoArcop)) {
      return NextResponse.json(
        { error: "Derecho no válido. Por esta vía solo se tramitan Rectificación y Oposición." },
        { status: 400 },
      );
    }
    if (detalle.length < 10) {
      return NextResponse.json(
        { error: "Cuéntanos con más detalle qué dato está mal o a qué te opones (mínimo 10 caracteres)." },
        { status: 400 },
      );
    }

    const db = adminDb();
    const [trabajadorSnap, orgSnap] = await Promise.all([
      db.collection("trabajadores").doc(sesion.trabajadorId).get(),
      db.collection("organizaciones").doc(sesion.organizationId).get(),
    ]);

    if (!trabajadorSnap.exists) {
      return NextResponse.json({ error: "No encontramos tu ficha." }, { status: 404 });
    }
    const trabajador = trabajadorSnap.data()!;
    const orgData = orgSnap.data();

    const trabajadorNombre = `${trabajador.nombres ?? ""} ${trabajador.apellidos ?? ""}`.trim();

    const nuevaSolicitud = {
      organizationId: sesion.organizationId,
      trabajadorId: sesion.trabajadorId,
      trabajadorRut: trabajador.rut ?? "",
      trabajadorNombre,
      derecho,
      detalle,
      campoObjetado,
      estado: "pendiente" as EstadoSolicitudArcop,
      respuesta: null,
      respondidoPorEmail: null,
      respondidoEn: null,
      creadoEn: FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection(COLECCION).add(nuevaSolicitud);

    // Correo a RRHH: mismo orden de fallback que el cron de vencimientos
    // (emailRrhh → emailContacto → emailAdmin), para que "quién recibe estos
    // avisos" sea una sola respuesta en todo el proyecto, no una por ruta.
    const emailRRHH: string | null =
      orgData?.emailRrhh ?? orgData?.emailContacto ?? orgData?.emailAdmin ?? null;

    if (emailRRHH) {
      try {
        const hoy = new Date();
        const plazo = calcularPlazoArcop(hoy, derecho as DerechoArcop, "pendiente", hoy);
        const appOrigin = resolverAppOrigin(request);
        await notificarSolicitudArcopRecibida({
          destinatario: emailRRHH,
          empresaNombre: orgData?.razonSocial ?? orgData?.nombre ?? "tu empresa",
          trabajadorNombre,
          trabajadorRut: trabajador.rut ?? "",
          derechoLabel: LABEL_DERECHO[derecho as DerechoArcop],
          detalle,
          fechaLimiteTexto: plazo.fechaLimite.toLocaleDateString("es-CL"),
          panelUrl: `${appOrigin}/dashboard/rrhh/derechos-arcop`,
        });
      } catch (err) {
        // La solicitud YA quedó registrada y el plazo YA corre — un correo
        // que falla no debe dar a entender que la solicitud no se guardó.
        console.error("[api/portal/derechos-arcop] Error notificando a RRHH:", err);
      }
    } else {
      console.warn(
        `[api/portal/derechos-arcop] organización ${sesion.organizationId} sin correo RRHH configurado (emailRrhh/emailContacto/emailAdmin) — nadie fue notificado.`,
      );
    }

    return NextResponse.json({ ok: true, id: docRef.id });
  } catch (error) {
    console.error("[api/portal/derechos-arcop POST] Error:", error);
    return NextResponse.json({ error: "No se pudo registrar tu solicitud." }, { status: 500 });
  }
}

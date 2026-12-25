/**
 * GET/POST /api/portal/derechos-arcop
 *
 * Tramitación formal de RECTIFICACIÓN, CANCELACIÓN y OPOSICIÓN (Ley 21.719).
 * Ver `derechosArcop.ts` (`DERECHOS_CON_SOLICITUD`) para el criterio: Acceso y
 * Portabilidad se sirven al instante en `/api/portal/mis-datos` porque no
 * requieren decisión de nadie, mientras que estos tres SÍ la requieren — el
 * CLIENTE (Responsable del Tratamiento) decide si corrige, elimina o cesa un
 * tratamiento, no ObraPro (Encargado). En Cancelación la decisión además choca
 * con obligaciones legales de conservación (nómina, contrato, finiquito,
 * asistencia), así que el sistema no puede borrar solo.
 *
 * Esta ruta solo registra la solicitud y arranca el plazo de 30 días corridos —
 * responderla vive en `PATCH /api/rrhh/derechos-arcop/[id]`.
 *
 * `POST` avisa por correo al responsable RRHH de inmediato (no en el resumen
 * del cron): el plazo legal corre desde el instante de la solicitud, así que
 * un aviso que llegara un día después ya restaría un día de margen real.
 */
import { NextRequest } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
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
import { resolverDestinatarioRrhhConRespaldo } from "@/lib/services/email/destinatarioRrhhConRespaldo";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { avisarCasoLegalEnCampana } from "@/lib/services/notificaciones/avisoCasoLegal";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { aFecha, fechaCorta } from "@/lib/portal/fechas";
import { json } from "@/lib/portal/perfil/respuesta";

export const runtime = "nodejs";

const COLECCION = "solicitudes_arcop";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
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
      const fechaSolicitud = aFecha(d.creadoEn) ?? hoy;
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

    // `fechaSolicitud` es ISO propio de esta ruta: el orden por texto ISO es el cronológico.
    solicitudes.sort((a, b) =>
      b.fechaSolicitud.localeCompare(a.fechaSolicitud),
    );

    return json({ ok: true, solicitudes });
  } catch (error) {
    console.error("[api/portal/derechos-arcop GET] Error:", error);
    return json({ error: "No se pudieron cargar tus solicitudes." }, 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-arcop:${auth.sesion.trabajadorId}`, { maxRequests: 10, windowMs: 60_000 });
  if (!limite.allowed) {
    return json({ error: "Demasiadas solicitudes seguidas. Espera un momento." }, 429);
  }

  try {
    const body = (await request.json().catch(() => ({}))) ?? {};
    const derecho = body.derecho as string;
    const detalle = typeof body.detalle === "string" ? body.detalle.trim() : "";
    const campoObjetado =
      typeof body.campoObjetado === "string" &&
      body.campoObjetado.trim().length > 0
        ? body.campoObjetado.trim()
        : null;

    if (!DERECHOS_CON_SOLICITUD.includes(derecho as DerechoArcop)) {
      return json(
        {
          error:
            "Derecho no válido. Por esta vía se tramitan Rectificación, Cancelación y Oposición.",
        },
        400,
      );
    }
    if (detalle.length < 10) {
      return json(
        {
          error:
            "Cuéntanos con más detalle qué dato está mal o a qué te opones (mínimo 10 caracteres).",
        },
        400,
      );
    }

    const db = adminDb();
    const [trabajadorSnap, orgSnap] = await Promise.all([
      db.collection("trabajadores").doc(sesion.trabajadorId).get(),
      db.collection("organizaciones").doc(sesion.organizationId).get(),
    ]);

    if (!trabajadorSnap.exists) {
      return json({ error: "No encontramos tu ficha." }, 404);
    }
    const trabajador = trabajadorSnap.data()!;
    const orgData = orgSnap.data();

    const trabajadorNombre =
      `${trabajador.nombres ?? ""} ${trabajador.apellidos ?? ""}`.trim();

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

    // Aviso en la campana (mejor esfuerzo, sin datos personales).
    await avisarCasoLegalEnCampana({
      caso: "arcop",
      organizationId: sesion.organizationId,
      registroId: docRef.id,
    });

    // Correo a RRHH: la misma regla que Ley Karin y los vencimientos (emailRrhh → emailContacto →
    // emailAdmin → un administrador de la empresa, ignorando campos vacíos).
    const emailRRHH = (await resolverDestinatarioRrhhConRespaldo(sesion.organizationId, orgData))?.email;

    if (emailRRHH) {
      try {
        const hoy = new Date();
        const plazo = calcularPlazoArcop(
          hoy,
          derecho as DerechoArcop,
          "pendiente",
          hoy,
        );
        const appOrigin = resolverAppOrigin(request);
        await notificarSolicitudArcopRecibida({
          destinatario: emailRRHH,
          empresaNombre:
            orgData?.razonSocial ?? orgData?.nombre ?? "tu empresa",
          trabajadorNombre,
          trabajadorRut: trabajador.rut ?? "",
          derechoLabel: LABEL_DERECHO[derecho as DerechoArcop],
          detalle,
          fechaLimiteTexto: fechaCorta(plazo.fechaLimite),
          panelUrl: `${appOrigin}/dashboard/rrhh/derechos-arcop`,
        });
      } catch (err) {
        // La solicitud YA quedó registrada y el plazo YA corre — un correo
        // que falla no debe dar a entender que la solicitud no se guardó.
        console.error(
          "[api/portal/derechos-arcop] Error notificando a RRHH:",
          err,
        );
        await avisarFalla({
          origen: "arcop-aviso",
          titulo: "No se pudo avisar a RRHH de una solicitud de derechos (ARCOP)",
          detalle: [
            `Organización ${sesion.organizationId} · solicitud ${docRef.id}.`,
            // Sin el mensaje del error: puede traer la dirección de correo. El detalle queda en los registros del servidor.
            "El envío del correo falló; revisa los registros del servidor.",
          ],
          gravedad: "critica",
          claveExtra: `${sesion.organizationId}-${docRef.id}`,
        }).catch(() => undefined);
      }
    } else {
      // Hay un plazo legal corriendo (30 días): no puede quedar un aviso mudo.
      await avisarFalla({
        origen: "arcop-aviso",
        titulo: "Entró una solicitud de derechos (ARCOP) y no hay correo de RRHH configurado",
        detalle: [
          `Organización ${sesion.organizationId} · solicitud ${docRef.id}.`,
          "Nadie fue notificado. Revisa Derechos ARCOP en RRHH y configura el correo de RRHH.",
        ],
        gravedad: "critica",
        claveExtra: `${sesion.organizationId}-${docRef.id}`,
      }).catch(() => undefined);
    }

    return json({ ok: true, id: docRef.id });
  } catch (error) {
    console.error("[api/portal/derechos-arcop POST] Error:", error);
    return json({ error: "No se pudo registrar tu solicitud." }, 500);
  }
}

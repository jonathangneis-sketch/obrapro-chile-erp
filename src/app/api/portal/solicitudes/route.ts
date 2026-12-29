import { NextRequest, NextResponse } from "next/server";
import { leerCuerpoJson, MENSAJE_CUERPO_NO_JSON } from "@/lib/infrastructure/leerCuerpoJson";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { calculateChileanVacationDays, pushToNextBusinessDay, getFeriados } from "@/lib/utils/vacaciones";
import { format } from "date-fns";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { saldoFeriado } from "@/lib/domain/hr/feriadoLegal";
import { toDate } from "@/lib/shared/trabajador";
import { aFecha, claveDia } from "@/lib/portal/fechas";
import { MENSAJE_VINCULO_TERMINADO, vinculoTerminado } from "@/lib/portal/vinculo";
import { avisarSolicitudVacaciones } from "@/lib/services/notificaciones/avisoSolicitudVacaciones";

export const runtime = "nodejs";

/** Respuesta JSON que nunca se guarda en caché: son datos personales del trabajador. */
function responder(cuerpo: unknown, status = 200) {
  return NextResponse.json(cuerpo, { status, headers: { "Cache-Control": "private, no-store, max-age=0" } });
}

const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Día calendario `yyyy-mm-dd`: un texto que ya empieza así se respeta; el resto (Timestamp, ms) se lleva a hora de Chile. */
function diaCalendario(valor: unknown): string | null {
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor.trim())) return valor.trim().slice(0, 10);
  return claveDia(valor);
}

/**
 * Estado de la solicitud en minúscula (`pendiente`, `aprobado`, `rechazado`).
 * En la base está como lo escribe RRHH («Pendiente», «Aprobado»); el portal no
 * debería depender de las mayúsculas.
 */
function estadoSolicitud(valor: unknown): string {
  return typeof valor === "string" && valor.trim() ? valor.trim().toLowerCase() : "pendiente";
}

/**
 * Saldo real de feriado (Art. 67/70 CT) de un trabajador.
 *
 * Antes acá había `trabajadorData?.diasVacaciones ?? 15` (un saldo
 * inventado) y, más tarde, `?? null` ("no lo sabemos" — más honesto, pero
 * dejaba a CUALQUIER trabajador sin tope real, porque nada en el proyecto
 * escribe `diasVacaciones`). Ahora se calcula desde `fechaIngreso` (siempre
 * presente) y lo efectivamente aprobado en `vacaciones` — el mismo motor que
 * usa `/api/rrhh/vacaciones/[id]/aprobar`, para que ambos lados de la misma
 * solicitud vean el mismo número.
 *
 * Devuelve `null` solo si el trabajador no tiene `fechaIngreso` registrada
 * (dato corrupto/incompleto) — un caso que la UI ya sabía mostrar como
 * "no registrado".
 */
async function saldoDelTrabajador(
  trabajadorId: string,
  organizationId: string,
  trabajadorData: FirebaseFirestore.DocumentData | undefined,
): Promise<ReturnType<typeof saldoFeriado> | null> {
  const fechaIngreso = toDate(trabajadorData?.fechaIngreso);
  if (!fechaIngreso) return null;
  const diasUsados = await liquidacionAdminRepository.diasFeriadoUsados(trabajadorId, organizationId);
  return saldoFeriado({
    fechaIngreso,
    fechaCorte: new Date(),
    diasUsados,
    aniosTrabajoPrevios: Number(trabajadorData?.aniosTrabajoPrevios) || 0,
  });
}

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  try {
    const db = adminDb();

    // 1. Saldo de vacaciones del trabajador (Art. 67/70 CT, ver saldoDelTrabajador).
    const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    const trabajadorData = trabajadorSnap.data();
    const saldo = await saldoDelTrabajador(sesion.trabajadorId, sesion.organizationId, trabajadorData);
    const diasDisponibles = saldo?.disponibles ?? null;

    // 2. Cargar solicitudes
    const solicitudesSnap = await db.collection("vacaciones")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();

    const solicitudes = solicitudesSnap.docs.map((doc) => {
      const data = doc.data();
      const dias = Number(data.dias);
      return {
        id: doc.id,
        tipo: typeof data.tipo === "string" && data.tipo.trim() ? data.tipo : "Vacaciones",
        // `yyyy-mm-dd`, venga como texto, Timestamp o milisegundos.
        fechaInicio: diaCalendario(data.fechaInicio),
        fechaFin: diaCalendario(data.fechaFin),
        dias: Number.isFinite(dias) ? dias : null,
        estado: estadoSolicitud(data.estado),
        creadoEn: aFecha(data.creadoEn)?.toISOString() ?? null,
      };
    });

    // Ordenar por más recientes (las que no tienen fecha de creación, al final)
    solicitudes.sort((a, b) => {
      if (!a.creadoEn) return 1;
      if (!b.creadoEn) return -1;
      return b.creadoEn.localeCompare(a.creadoEn);
    });

    return responder({
      ok: true,
      solicitudes,
      diasDisponibles,
      aviso: vinculoTerminado(trabajadorData) && trabajadorData ? MENSAJE_VINCULO_TERMINADO : undefined,
      saldo: saldo
        ? {
            devengados: Math.round(saldo.devengados * 10) / 10,
            usados: saldo.usados,
            disponibles: saldo.disponibles,
            advertencia: saldo.advertencia,
          }
        : null,
    });
  } catch (error) {
    console.error("[api/portal/solicitudes GET] Error:", error);
    return responder({ error: "No se pudieron cargar las solicitudes." }, 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return responder({ error: auth.error }, auth.status);
  const { sesion } = auth;

  const limite = await checkRateLimit(`portal-solicitudes:${auth.sesion.trabajadorId}`, { maxRequests: 20, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes seguidas. Espera un momento." }, { status: 429 });
  }

  try {
    const ficha = await adminDb().collection("trabajadores").doc(sesion.trabajadorId).get();
    if (vinculoTerminado(ficha.data())) {
      return responder({ error: MENSAJE_VINCULO_TERMINADO }, 403);
    }

    const lectura = await leerCuerpoJson(request);
    if (!lectura.ok) {
      return responder({ error: MENSAJE_CUERPO_NO_JSON }, 400);
    }
    const { fechaInicio, fechaFin, observaciones } = lectura.cuerpo as {
      fechaInicio?: unknown;
      fechaFin?: unknown;
      observaciones?: unknown;
    };

    if (!fechaInicio || !fechaFin) {
      return responder({ error: "Indica desde qué día y hasta qué día quieres tus vacaciones." }, 400);
    }
    // Solo `yyyy-mm-dd` (lo que manda el selector de fecha): cualquier otra cosa
    // daba una fecha inválida que rompía el cálculo de días.
    const inicio = typeof fechaInicio === "string" && SOLO_FECHA.test(fechaInicio) ? aFecha(fechaInicio) : null;
    const fin = typeof fechaFin === "string" && SOLO_FECHA.test(fechaFin) ? aFecha(fechaFin) : null;
    if (!inicio || !fin) {
      return responder({ error: "Las fechas no son válidas. Elígelas de nuevo." }, 400);
    }

    const db = adminDb();
    const feriados = await getFeriados();

    let realStartDate = inicio;
    const endDate = fin;

    // VIVEZA CRIOLLA: Efecto Inicio Inhábil. Si eligió fin de semana, empujar al lunes.
    realStartDate = pushToNextBusinessDay(realStartDate, feriados);

    if (endDate < realStartDate) {
      return responder({ error: "La fecha de término no puede ser anterior a la de inicio hábil." }, 400);
    }

    // Calcular días hábiles
    const diasHabiles = calculateChileanVacationDays(realStartDate, endDate, feriados);

    if (diasHabiles === 0) {
      return responder({ error: "El rango seleccionado no contiene días hábiles." }, 400);
    }

    // Validación contra el saldo real (Art. 67/70 CT) — solo si el trabajador
    // tiene `fechaIngreso` registrada. Sin ella no hay cómo devengar nada, y
    // la solicitud pasa como Pendiente para que RRHH la revise a mano.
    const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    const trabajadorData = trabajadorSnap.data();
    const saldo = await saldoDelTrabajador(sesion.trabajadorId, sesion.organizationId, trabajadorData);

    if (saldo !== null) {
      // Art. 67 del Código del Trabajo: el feriado principal debe tomarse en un
      // bloque de al menos 10 días hábiles continuos.
      if (diasHabiles < 10 && saldo.disponibles >= 10) {
        return responder({
          error: "Por ley (Art. 67), tus vacaciones principales deben ser de mínimo 10 días hábiles continuos."
        }, 400);
      }

      if (diasHabiles > saldo.disponibles) {
        return responder({ error: `Solo tienes ${saldo.disponibles} días de vacaciones disponibles.` }, 400);
      }
    }

    const nuevaSolicitud = {
      organizationId: sesion.organizationId,
      trabajadorId: sesion.trabajadorId,
      trabajadorRut: trabajadorData?.rut ?? "",
      trabajadorNombre: `${trabajadorData?.nombres ?? ""} ${trabajadorData?.apellidos ?? ""}`.trim(),
      cargoId: trabajadorData?.cargoId ?? "",
      tipo: "Vacaciones",
      fechaInicio: format(realStartDate, 'yyyy-MM-dd'),
      fechaFin: format(endDate, 'yyyy-MM-dd'),
      dias: diasHabiles,
      observaciones: typeof observaciones === "string" ? observaciones.trim().slice(0, 500) : "",
      estado: "Pendiente",
      creadoEn: FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection("vacaciones").add(nuevaSolicitud);
    await avisarSolicitudVacaciones({ organizationId: sesion.organizationId, solicitudId: docRef.id });

    return responder({ ok: true, id: docRef.id, diasCobrados: diasHabiles, startDateAdjusted: format(realStartDate, 'yyyy-MM-dd') });
  } catch (error) {
    console.error("[api/portal/solicitudes POST] Error:", error);
    return responder({ error: "No se pudo crear la solicitud." }, 500);
  }
}

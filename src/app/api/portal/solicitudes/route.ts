import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { calculateChileanVacationDays, pushToNextBusinessDay, getFeriados } from "@/lib/utils/vacaciones";
import { format } from "date-fns";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { saldoFeriado } from "@/lib/domain/hr/feriadoLegal";
import { toDate } from "@/lib/shared/trabajador";

export const runtime = "nodejs";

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
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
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

    const solicitudes: {
      id: string;
      tipo: string;
      fechaInicio: unknown;
      fechaFin: unknown;
      dias: unknown;
      estado: string;
      creadoEn: string | null;
    }[] = [];
    solicitudesSnap.forEach(doc => {
      const data = doc.data();
      solicitudes.push({
        id: doc.id,
        tipo: data.tipo ?? "Vacaciones",
        fechaInicio: data.fechaInicio,
        fechaFin: data.fechaFin,
        dias: data.dias,
        estado: data.estado ?? "Pendiente",
        creadoEn: data.creadoEn ? data.creadoEn.toDate().toISOString() : null,
      });
    });

    // Ordenar por más recientes
    solicitudes.sort((a, b) => {
      if (!a.creadoEn) return 1;
      if (!b.creadoEn) return -1;
      return new Date(b.creadoEn).getTime() - new Date(a.creadoEn).getTime();
    });

    return NextResponse.json({ ok: true, solicitudes, diasDisponibles });
  } catch (error) {
    console.error("[api/portal/solicitudes GET] Error:", error);
    return NextResponse.json({ error: "No se pudieron cargar las solicitudes." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const body = await request.json();
    const { fechaInicio, fechaFin, observaciones } = body;

    if (!fechaInicio || !fechaFin) {
      return NextResponse.json({ error: "Faltan campos requeridos." }, { status: 400 });
    }

    const db = adminDb();
    const feriados = await getFeriados();

    let realStartDate = new Date(fechaInicio);
    const endDate = new Date(fechaFin);

    // VIVEZA CRIOLLA: Efecto Inicio Inhábil. Si eligió fin de semana, empujar al lunes.
    realStartDate = pushToNextBusinessDay(realStartDate, feriados);

    if (endDate < realStartDate) {
      return NextResponse.json({ error: "La fecha de término no puede ser anterior a la de inicio hábil." }, { status: 400 });
    }

    // Calcular días hábiles
    const diasHabiles = calculateChileanVacationDays(realStartDate, endDate, feriados);

    if (diasHabiles === 0) {
      return NextResponse.json({ error: "El rango seleccionado no contiene días hábiles." }, { status: 400 });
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
        return NextResponse.json({
          error: "Por ley (Art. 67), tus vacaciones principales deben ser de mínimo 10 días hábiles continuos."
        }, { status: 400 });
      }

      if (diasHabiles > saldo.disponibles) {
        return NextResponse.json({ error: `Solo tienes ${saldo.disponibles} días de vacaciones disponibles.` }, { status: 400 });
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
      observaciones: observaciones ?? "",
      estado: "Pendiente",
      creadoEn: FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection("vacaciones").add(nuevaSolicitud);

    return NextResponse.json({ ok: true, id: docRef.id, diasCobrados: diasHabiles, startDateAdjusted: format(realStartDate, 'yyyy-MM-dd') });
  } catch (error) {
    console.error("[api/portal/solicitudes POST] Error:", error);
    return NextResponse.json({ error: "No se pudo crear la solicitud." }, { status: 500 });
  }
}

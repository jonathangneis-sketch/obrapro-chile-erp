import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { calculateChileanVacationDays, pushToNextBusinessDay, getFeriados } from "@/lib/utils/vacaciones";
import { format } from "date-fns";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const auth = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const db = adminDb();
    
    // 1. Saldo de vacaciones del trabajador.
    //
    // Antes acá había `?? 15`, que convertía "no sabemos" en "tiene 15 días".
    // Nadie en todo el proyecto ESCRIBE `diasVacaciones` —no hay pantalla de
    // RRHH que lo registre ni proceso que lo devengue—, así que ese 15 se le
    // mostraba a todos los trabajadores como si fuera su saldo legal real, y
    // más abajo se usaba para validar el Art. 67 contra un número inventado.
    //
    // Ahora `null` significa "no registrado" y el front lo dice así. Cuando
    // exista el devengo de feriado legal, este campo pasa a tener valor y no
    // hay que tocar nada más acá.
    const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    const trabajadorData = trabajadorSnap.data();
    const diasDisponibles = typeof trabajadorData?.diasVacaciones === "number"
      ? trabajadorData.diasVacaciones
      : null;

    // 2. Cargar solicitudes
    const solicitudesSnap = await db.collection("vacaciones")
      .where("organizationId", "==", sesion.organizationId)
      .where("trabajadorId", "==", sesion.trabajadorId)
      .get();
      
    const solicitudes: any[] = [];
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

    // Validación contra el saldo — solo si el saldo EXISTE de verdad.
    //
    // Antes se validaba contra `?? 15`: a un trabajador sin saldo registrado se
    // le rechazaba la solicitud citando la ley ("solo tienes 15 días") con una
    // cifra que el sistema se acababa de inventar. Si no hay saldo, la
    // solicitud pasa y queda como Pendiente: quien aprueba en RRHH sí conoce
    // los días que corresponden.
    const trabajadorSnap = await db.collection("trabajadores").doc(sesion.trabajadorId).get();
    const trabajadorData = trabajadorSnap.data();
    const saldo = typeof trabajadorData?.diasVacaciones === "number"
      ? trabajadorData.diasVacaciones
      : null;

    if (saldo !== null) {
      // Art. 67 del Código del Trabajo: el feriado principal debe tomarse en un
      // bloque de al menos 10 días hábiles continuos.
      if (diasHabiles < 10 && saldo >= 10) {
        return NextResponse.json({
          error: "Por ley (Art. 67), tus vacaciones principales deben ser de mínimo 10 días hábiles continuos."
        }, { status: 400 });
      }

      if (diasHabiles > saldo) {
        return NextResponse.json({ error: `Solo tienes ${saldo} días de vacaciones disponibles.` }, { status: 400 });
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

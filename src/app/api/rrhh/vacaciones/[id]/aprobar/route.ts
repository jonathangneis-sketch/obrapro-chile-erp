import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Falta el id de la solicitud." }, { status: 400 });
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  try {
    const db = adminDb();
    
    // 1. Obtener la solicitud
    const vacacionRef = db.collection("vacaciones").doc(id);
    const vacacionSnap = await vacacionRef.get();
    
    if (!vacacionSnap.exists) {
      return NextResponse.json({ error: "La solicitud no existe." }, { status: 404 });
    }

    const vacacion = vacacionSnap.data()!;

    // Verificación de tenant
    if (vacacion.organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "No tienes permisos para aprobar esta solicitud." }, { status: 403 });
    }

    if (vacacion.estado === "Aprobado") {
      return NextResponse.json({ error: "La solicitud ya fue aprobada." }, { status: 400 });
    }

    const trabajadorId = vacacion.trabajadorId;
    const diasADescontar = vacacion.dias || 0;

    // 2. Transacción para descontar los días del trabajador y marcar como Aprobado
    await db.runTransaction(async (t) => {
      const trabajadorRef = db.collection("trabajadores").doc(trabajadorId);
      const trabajadorSnap = await t.get(trabajadorRef);

      if (!trabajadorSnap.exists) {
        throw new Error("El trabajador no existe.");
      }

      const trabajadorData = trabajadorSnap.data()!;
      const saldoActual = trabajadorData.diasVacaciones ?? 15;

      if (saldoActual < diasADescontar) {
        throw new Error(`El trabajador no tiene saldo suficiente (Saldo: ${saldoActual}, Solicita: ${diasADescontar}).`);
      }

      // Descontamos del saldo
      t.update(trabajadorRef, {
        diasVacaciones: saldoActual - diasADescontar,
        // Mocking the PDF URL inside the worker's docs for the portal to read
        "documentos.vacacionesUrl": `https://example.com/comprobante-feriado-${id}.pdf`
      });

      // Marcamos como aprobado
      t.update(vacacionRef, {
        estado: "Aprobado",
        aprobadoPor: sesion.uid,
        aprobadoEn: FieldValue.serverTimestamp(),
        comprobanteUrl: `https://example.com/comprobante-feriado-${id}.pdf`
      });
    });

    return NextResponse.json({ 
      ok: true, 
      mensaje: "Solicitud aprobada y saldo descontado."
    });

  } catch (error: any) {
    console.error("[api/rrhh/vacaciones/aprobar] Error:", error);
    return NextResponse.json(
      { error: error.message || "Error interno al aprobar la solicitud." },
      { status: 500 }
    );
  }
}

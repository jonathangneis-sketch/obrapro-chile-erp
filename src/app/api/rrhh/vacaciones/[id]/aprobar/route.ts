import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { adminDb } from "@/lib/firebaseAdmin";
import { FieldValue } from "firebase-admin/firestore";
import { generarYSubirComprobanteFeriado } from "@/lib/services/pdf/comprobanteFeriadoPdfService";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import {
  saldoFeriado,
  esSolicitudDeFeriado,
} from "@/lib/domain/hr/feriadoLegal";
import { toDate } from "@/lib/shared/trabajador";
import { notificarVacacionesAprobadas } from "@/lib/services/email/rrhhNotificaciones";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Preserva el código de estado HTTP de cada validación cuando todas quedan
 * dentro de una única función (algunas se repiten dentro de la transacción,
 * para cerrar la ventana de carrera entre el chequeo inicial y el commit).
 */
class ErrorAprobacion extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json(
      { error: "Falta el id de la solicitud." },
      { status: 400 },
    );
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  // Candado de PLAN, no de rol: el rol ya se validó arriba. Son dos preguntas
  // distintas ("¿puedes tú?" vs "¿lo contrató tu empresa?") y por eso esto
  // responde 402 y no 403. Ver src/lib/auth/moduloGuard.ts.
  const accesoModulo = await verificarModuloDelPlan(
    sesion.organizationId,
    "rrhh",
  );
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  const limite = await checkRateLimit(`aprobar-vacaciones:${auth.sesion.uid}`, { maxRequests: 30, windowMs: 60_000 });
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas aprobaciones seguidas. Espera un momento." }, { status: 429 });
  }

  try {
    const db = adminDb();
    const vacacionRef = db.collection("vacaciones").doc(id);
    const vacacionSnap = await vacacionRef.get();

    if (!vacacionSnap.exists) {
      return NextResponse.json(
        { error: "La solicitud no existe." },
        { status: 404 },
      );
    }
    const vacacion = vacacionSnap.data()!;

    if (vacacion.organizationId !== sesion.organizationId) {
      // 404 y no 403: un 403 confirmaría que el id existe en otra organización.
      return NextResponse.json(
        { error: "La solicitud no existe o no pertenece a tu organización." },
        { status: 404 },
      );
    }
    if (vacacion.estado === "Aprobado") {
      return NextResponse.json(
        { error: "La solicitud ya fue aprobada." },
        { status: 400 },
      );
    }
    if (vacacion.estado === "Rechazado") {
      // Una solicitud rechazada no se revive aprobándola: el trabajador debe
      // ingresar una nueva (queda trazabilidad de ambas decisiones).
      return NextResponse.json(
        { error: "La solicitud fue rechazada; el trabajador debe ingresar una nueva." },
        { status: 409 },
      );
    }

    const trabajadorId = vacacion.trabajadorId as string;
    const diasSolicitados = Number(vacacion.dias) || 0;
    // Solo el feriado legal descuenta saldo (Art. 67 CT). Un permiso de otro
    // tipo se aprueba sin exigir ni descontar días de vacaciones.
    const esFeriado = esSolicitudDeFeriado(vacacion.tipo);
    const diasADescontar = esFeriado ? diasSolicitados : 0;

    // Admin SDK en los dos: `organizacionService` (SDK de cliente) no
    // funciona server-side — sin `request.auth`, la lectura fallaba o caía
    // al fallback de localStorage (inexistente en el servidor), y el
    // comprobante imprimía "Empresa" / "—" en vez del nombre y RUT reales.
    const [trabajador, org] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(
        trabajadorId,
        sesion.organizationId,
      ),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);

    if (!trabajador) {
      return NextResponse.json(
        { error: "El trabajador no existe." },
        { status: 404 },
      );
    }

    const fechaIngreso = toDate(trabajador.fechaIngreso);
    if (!fechaIngreso) {
      return NextResponse.json(
        {
          error:
            "El trabajador no tiene fecha de ingreso registrada: no se puede calcular su saldo de feriado.",
        },
        { status: 400 },
      );
    }

    // Saldo real (Art. 67 CT), NO el contador `diasVacaciones` — ese campo no
    // lo devenga ni lo escribe nada en todo el proyecto. Se excluye a esta
    // misma solicitud (todavía no está "Aprobado", así que la consulta ya la
    // deja fuera sola).
    const diasUsadosPrevios =
      await liquidacionAdminRepository.diasFeriadoUsados(
        trabajadorId,
        sesion.organizationId,
      );
    const saldo = saldoFeriado({
      fechaIngreso,
      fechaCorte: new Date(),
      diasUsados: diasUsadosPrevios,
      aniosTrabajoPrevios: trabajador.aniosTrabajoPrevios,
    });

    if (saldo.disponibles < diasADescontar) {
      return NextResponse.json(
        {
          error: `El trabajador no tiene saldo suficiente (Saldo: ${saldo.disponibles} días, Solicita: ${diasADescontar} días).`,
        },
        { status: 400 },
      );
    }

    const empresaDoc = empresaDocumentoDesdeOrganizacion(
      org as unknown as Record<string, unknown> | null,
    );
    const saldoActual = saldo.disponibles;
    const saldoRestante = saldoActual - diasADescontar;
    const aprobadoEn = fechaISOChile();

    // El PDF se genera ANTES de la transacción: los números que imprime
    // (saldo anterior/restante) tienen que quedar fijos para el documento.
    // La transacción de abajo vuelve a verificar el saldo al momento del
    // commit — si otra aprobación se coló en el medio, la transacción
    // rechaza en vez de descontar de más; el PDF ya generado queda huérfano
    // en Storage, un costo aceptable frente a aprobar sin saldo.
    const pdfResultado = await generarYSubirComprobanteFeriado({
      organizationId: sesion.organizationId,
      solicitudId: id,
      trabajadorNombre:
        vacacion.trabajadorNombre ??
        `${trabajador.nombres} ${trabajador.apellidos}`,
      trabajadorRut: vacacion.trabajadorRut ?? trabajador.rut ?? "",
      cargoId: vacacion.cargoId ?? trabajador.cargoId ?? "",
      // Membrete con el logo de la empresa.
      empresa: empresaDoc,
      empresaNombre: empresaDoc.nombre,
      empresaRut: empresaDoc.rut || "—",
      // Antes se imprimía el uid de Firebase de quien aprobaba.
      aprobadoPorNombre: sesion.email || empresaDoc.representante || "RRHH",
      fechaInicio: vacacion.fechaInicio ?? "—",
      fechaFin: vacacion.fechaFin ?? "—",
      diasHabiles: diasSolicitados,
      saldoAnterior: saldoActual,
      saldoRestante,
      aprobadoEn,
    });

    // URL de descarga vía nuestra propia API (no una URL firmada de Storage).
    const comprobanteApiUrl = `/api/rrhh/vacaciones/${id}/comprobante`;

    await db.runTransaction(async (t) => {
      const freshSnap = await t.get(vacacionRef);
      if (!freshSnap.exists)
        throw new ErrorAprobacion("La solicitud no existe.", 404);
      if (freshSnap.data()!.estado === "Aprobado") {
        throw new ErrorAprobacion("La solicitud ya fue aprobada.", 400);
      }
      if (freshSnap.data()!.estado === "Rechazado") {
        throw new ErrorAprobacion(
          "La solicitud fue rechazada; el trabajador debe ingresar una nueva.",
          409,
        );
      }

      const aprobadasQuery = db
        .collection("vacaciones")
        .where("organizationId", "==", sesion.organizationId)
        .where("trabajadorId", "==", trabajadorId)
        .where("estado", "==", "Aprobado");
      const aprobadasSnap = await t.get(aprobadasQuery);
      let diasUsadosAlCommit = 0;
      for (const doc of aprobadasSnap.docs) {
        if (!esSolicitudDeFeriado(doc.data().tipo)) continue;
        const dias = Number(doc.data().dias);
        if (Number.isFinite(dias) && dias > 0) diasUsadosAlCommit += dias;
      }
      const saldoAlCommit = saldoFeriado({
        fechaIngreso,
        fechaCorte: new Date(),
        diasUsados: diasUsadosAlCommit,
        aniosTrabajoPrevios: trabajador.aniosTrabajoPrevios,
      });
      if (saldoAlCommit.disponibles < diasADescontar) {
        throw new ErrorAprobacion(
          `El trabajador ya no tiene saldo suficiente (Saldo: ${saldoAlCommit.disponibles} días, Solicita: ${diasADescontar} días). Es posible que se haya aprobado otra solicitud en paralelo.`,
          409,
        );
      }

      t.update(vacacionRef, {
        estado: "Aprobado",
        aprobadoPor: sesion.uid,
        aprobadoEn: FieldValue.serverTimestamp(),
        comprobanteUrl: comprobanteApiUrl,
        ...(pdfResultado.almacenado ? { comprobantePath: pdfResultado.storagePath } : {}),
        comprobantePdfHash: pdfResultado.pdfHash,
        saldoAntes: saldoActual,
        saldoDespues: saldoRestante,
      });
    });

    // Notificación al trabajador — best-effort: si el correo falla, la
    // aprobación ya quedó registrada y no hay que deshacerla por eso.
    // El destinatario se resuelve con la regla única (`correoDeTrabajador`),
    // que ignora el correo sintético del portal por RUT (no es un buzón real).
    const destinatario = correoDeTrabajador(trabajador);
    if (destinatario) {
      const appOrigin = resolverAppOrigin(request);
      notificarVacacionesAprobadas({
        destinatario,
        nombreTrabajador:
          vacacion.trabajadorNombre ??
          `${trabajador.nombres} ${trabajador.apellidos}`,
        fechaInicio: vacacion.fechaInicio ?? "—",
        fechaFin: vacacion.fechaFin ?? "—",
        diasHabiles: diasSolicitados,
        saldoRestante,
        comprobanteUrl: `${appOrigin}${comprobanteApiUrl}`,
      }).catch((err) =>
        console.error(
          "[api/rrhh/vacaciones/aprobar] Notificación al trabajador falló:",
          err,
        ),
      );
    }

    return NextResponse.json({
      ok: true,
      mensaje:
        "Solicitud aprobada, saldo descontado y comprobante PDF generado.",
      saldoRestante,
      comprobanteUrl: comprobanteApiUrl,
    });
  } catch (error) {
    if (error instanceof ErrorAprobacion) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error("[api/rrhh/vacaciones/aprobar] Error:", error);
    return NextResponse.json(
      { error: "Error interno al aprobar la solicitud." },
      { status: 500 },
    );
  }
}

/**
 * POST /api/rrhh/liquidaciones/[id]/emitir
 *
 * Emite el PDF oficial de una liquidación y se lo envía al trabajador.
 *
 * Reemplaza al flujo anterior, en el que el PDF se generaba en el NAVEGADOR
 * (jsPDF dentro de `dashboard/rrhh/liquidaciones/page.tsx`) y solo se
 * descargaba al disco de quien apretaba el botón: ese documento no quedaba
 * archivado, no tenía hash de integridad y el trabajador nunca lo recibía.
 * Generarlo en el servidor permite además firmarlo, versionarlo y adjuntarlo
 * a un correo — cosas imposibles desde el cliente.
 *
 * La ruta NO contiene lógica de negocio ni toca Firestore: autentica, valida y
 * delega en `liquidacionEmisionService` (ver docs/audit/19_RECOMMENDATIONS #4).
 */
import { NextRequest, NextResponse } from "next/server";
import {
  verificarSesionStaff,
  ROLES_NOMINA,
} from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { liquidacionEmisionService } from "@/lib/services/liquidacionEmisionService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";

// Node runtime obligatorio: @react-pdf/renderer y firebase-admin no corren en
// el runtime Edge. Declararlo evita un fallo en despliegue difícil de leer.
export const runtime = "nodejs";
// Renderizar el PDF y subirlo a Storage puede tomar varios segundos con
// históricos largos; el default de 10s de Vercel queda justo.
export const maxDuration = 60;

/** Emitir es una operación pesada (render + Storage + correo): se acota. */
const LIMITE_EMISION = { maxRequests: 30, windowMs: 60_000 };

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Falta el id de la liquidación." }, { status: 400 });
  }

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { sesion } = auth;

  // Candado de PLAN, no de rol: el rol ya se validó arriba. Son dos preguntas
  // distintas ("¿puedes tú?" vs "¿lo contrató tu empresa?") y por eso esto
  // responde 402 y no 403. Ver src/lib/auth/moduloGuard.ts.
  const accesoModulo = await verificarModuloDelPlan(sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json(
      { error: accesoModulo.error },
      { status: accesoModulo.status },
    );
  }

  // La cuota se cuenta por usuario, no por IP: varias personas de RRHH en la
  // misma oficina comparten IP y no deben quitarse cuota entre sí.
  const limite = await checkRateLimit(`emitir-liq:${sesion.uid}`, LIMITE_EMISION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas emisiones seguidas. Espera un momento e inténtalo de nuevo." },
      { status: 429 },
    );
  }

  let notificar = true;
  try {
    const body = (await request.json()) as { notificar?: boolean } | null;
    if (body && typeof body.notificar === "boolean") notificar = body.notificar;
  } catch {
    // Body vacío o no-JSON: se mantiene el comportamiento por defecto (notificar).
  }

  try {
    const resultado = await liquidacionEmisionService.emitirYNotificar({
      liquidacionId: id,
      organizationId: sesion.organizationId,
      actorUid: sesion.uid,
      actorRol: sesion.rolAplicacion,
      appOrigin: resolverAppOrigin(request),
      ipCliente: getClientIp(request),
      notificar,
    });

    if (!resultado.ok) {
      const mensajes: Record<string, { status: number; error: string }> = {
        no_encontrada: { status: 404, error: "La liquidación no existe o no pertenece a tu organización." },
        ya_firmada: {
          status: 409,
          error:
            "Esta liquidación ya fue firmada por el trabajador y no se puede re-emitir. " +
            "Para corregirla, emite un documento nuevo para el mismo periodo.",
        },
        sin_datos_trabajador: { status: 422, error: "Faltan datos del trabajador para emitir el documento." },
      };
      const detalle = mensajes[resultado.motivo ?? ""] ?? {
        status: 400,
        error: "No se pudo emitir la liquidación.",
      };
      return NextResponse.json({ error: detalle.error }, { status: detalle.status });
    }

    // 200 aunque el correo haya fallado: el documento SÍ se emitió y quedó
    // archivado. El detalle del envío va en la respuesta para que la UI diga la
    // verdad ("emitida, pero no se pudo avisar") en vez de un éxito genérico.
    return NextResponse.json({
      ok: true,
      liquidacionId: resultado.liquidacionId,
      codigoVerificacion: resultado.codigoVerificacion,
      correo: resultado.correo,
    });
  } catch (error) {
    console.error("[api/rrhh/liquidaciones/emitir] Error:", error);
    return NextResponse.json(
      { error: "Error interno al emitir la liquidación." },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaffPorIdToken } from "@/lib/auth/apiSession";
import { MENSAJE_SIN_PERMISO_PLAN, puedeGestionarPlan } from "@/lib/auth/gestionPlan";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { createFlowPayment, flowConfigured, FlowConfigError } from "@/lib/services/flowService";
import { PLANES } from "@/types/billing";
import type { Plan } from "@/types/billing";
import { getClientIP, rateLimitedResponse } from "@/lib/security/apiAuth";
import { leerOrdenesPendientes } from "@/lib/billing/ordenesPendientes";
import { checkRateLimitAsync, EXPORT_RATE_LIMIT } from "@/lib/security/rateLimit";
import { formatFechaConOpciones } from "@/lib/formato";
import { resolverVigencia } from "@/lib/billing/vigencia";
import type { SuscripcionVigenciaEntrada } from "@/lib/billing/vigencia";
import { CODIGO_BAJA_DE_PLAN, esBajaDePlan, mensajeBajaDePlan } from "@/lib/billing/bajaDePlan";

/**
 * Ventana en la que una orden `pending` cuenta como "pago en curso" (COB-05).
 * Dentro de ella no se crea otra orden para la misma organización: si es del
 * mismo plan se devuelve el enlace de pago ya creado; si es de otro plan se
 * responde 409. Pasada la ventana la orden se considera abandonada.
 * TODO sandbox: confirmar que el enlace de Flow sigue vigente en esta ventana.
 */
const VENTANA_ORDEN_PENDIENTE_MIN = 30;

/**
 * POST /api/billing/checkout
 *
 * Inicia una sesión de pago en Flow para suscribir una organización al plan Pro.
 * Requiere autenticación (idToken en body). Retorna la URL de redirección a Flow.
 *
 * Body: { idToken: string, plan: "pro", confirmarBajaDePlan?: true }
 * (se acepta también `token`). `confirmarBajaDePlan` es obligatorio solo para
 * pasar a un plan más barato con el actual todavía vigente (409 si falta).
 *
 * ⚠ 2026-10-07: el 2026-09-21 este archivo se cambió a Stripe, pero producción
 * nunca tuvo claves de Stripe (solo FLOW_API_KEY/FLOW_SECRET_KEY) y el webhook
 * que activa la suscripción (/api/billing/webhook) es el de Flow. Resultado:
 * todo cliente que elegía un plan pagado recibía "No se pudo crear la sesión de
 * pago con Stripe". billing.test.ts lo detectaba y se estaba saltando con
 * --no-verify. Se vuelve a Flow, conservando el límite de intentos.
 */
export async function POST(request: NextRequest) {
  const rl = await checkRateLimitAsync(`checkout:${getClientIP(request)}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  if (!flowConfigured()) {
    return NextResponse.json(
      {
        error:
          "Pasarela de pago no configurada. Configura FLOW_API_KEY y FLOW_SECRET_KEY.",
      },
      { status: 503 },
    );
  }

  let body: { idToken?: string; token?: string; plan?: string; confirmarBajaDePlan?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  const { plan = "pro" } = body;
  const idToken = body.idToken ?? body.token;

  if (!idToken) {
    return NextResponse.json(
      { error: "Token de sesión requerido" },
      { status: 401 },
    );
  }

  const planConfig = PLANES.find((p) => p.id === plan);
  if (!planConfig || planConfig.precioCLP <= 0) {
    return NextResponse.json(
      { error: "Plan no válido para pago online" },
      { status: 400 },
    );
  }

  // Sesión de staff con revocación comprobada y rol de dueño/administrador:
  // pagar cambia el plan de toda la organización.
  const ses = await verificarSesionStaffPorIdToken(idToken);
  if (!ses.ok) {
    return NextResponse.json({ error: ses.error }, { status: ses.status });
  }
  if (!puedeGestionarPlan(ses.sesion)) {
    return NextResponse.json({ error: MENSAJE_SIN_PERMISO_PLAN }, { status: 403 });
  }
  const { uid, organizationId } = ses.sesion;
  const email = (ses.sesion.email ?? "").trim();
  // COB-21: Flow rechaza un pago sin correo y el cliente veía un 502 genérico.
  if (!email) {
    return NextResponse.json(
      { error: "Tu cuenta no tiene un correo asociado; agrégalo en tu perfil para poder pagar." },
      { status: 400 },
    );
  }

  // Verificar que el usuario pertenece a la organización.
  const orgSnap = await adminDb()
    .collection("organizaciones")
    .doc(organizationId)
    .get();
  if (!orgSnap.exists) {
    return NextResponse.json(
      { error: "Organización no encontrada" },
      { status: 404 },
    );
  }

  // Baja de plan: pasar a un plan más barato con el actual aún vigente quita
  // de inmediato los módulos ya pagados (el webhook cambia el plan al pagar y
  // no hay crédito ni reembolso). Se exige confirmación explícita. El plan
  // actual sale de la suscripción leída aquí, nunca del body; si no se puede
  // leer, no se sigue (no se sabe si se estaría pisando un plan pagado).
  let suscripcion: SuscripcionVigenciaEntrada | null = null;
  try {
    const subSnap = await adminDb().collection("subscriptions").doc(organizationId).get();
    suscripcion = subSnap.exists ? (subSnap.data() as SuscripcionVigenciaEntrada) : null;
  } catch (error) {
    console.error("[billing/checkout] No se pudo leer la suscripción:", error);
    return NextResponse.json(
      { error: "No pudimos verificar tu plan actual. Intenta nuevamente en unos minutos." },
      { status: 503 },
    );
  }
  const vigencia = resolverVigencia(suscripcion);
  if (
    esBajaDePlan(vigencia.planEfectivo, vigencia.fase, plan) &&
    body.confirmarBajaDePlan !== true
  ) {
    return NextResponse.json(
      {
        error: mensajeBajaDePlan(
          vigencia.venceEn
            ? formatFechaConOpciones(vigencia.venceEn, { day: "numeric", month: "long", year: "numeric" })
            : null,
        ),
        codigo: CODIGO_BAJA_DE_PLAN,
        planActual: vigencia.planEfectivo,
        venceEn: vigencia.venceEn,
      },
      { status: 409 },
    );
  }

  // COB-05: frenar órdenes pendientes duplicadas (doble clic, otra pestaña, otro
  // administrador). Se leen las pendientes MÁS RECIENTES primero para que una
  // orden nueva nunca quede fuera por haber muchas abandonadas.
  const limiteMs = Date.now() - VENTANA_ORDEN_PENDIENTE_MIN * 60_000;
  const pendientes = await leerOrdenesPendientes(adminDb(), organizationId);
  const vigente = pendientes
    .filter((o) => Date.parse(o.creadoEn ?? "") >= limiteMs)
    .sort((a, b) => Date.parse(b.creadoEn ?? "") - Date.parse(a.creadoEn ?? ""))[0];
  if (vigente) {
    if (vigente.plan === plan && vigente.flowUrl) {
      return NextResponse.json({ redirectUrl: vigente.flowUrl, reutilizada: true });
    }
    return NextResponse.json(
      {
        error: `Ya hay un pago en curso para tu organización. Complétalo o espera unos ${VENTANA_ORDEN_PENDIENTE_MIN} minutos antes de iniciar otro, para no pagar dos veces.`,
        pagoPendiente: true,
      },
      { status: 409 },
    );
  }

  // Generar order ID único y reproducible para esta org + mes.
  const now = new Date();
  const periodo = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const commerceOrder = `OP-${organizationId.slice(-8)}-${periodo}-${Date.now()}`;

  // El origen NO se toma de la cabecera `Origin` de la petición: quien la
  // controla decidiría a dónde vuelve el pago y dónde Flow confirma. Sale de la
  // configuración (o del origen canónico en producción).
  const origin = resolverAppOrigin();

  try {
    const payment = await createFlowPayment({
      commerceOrder,
      subject: `ObraPro ${planConfig.nombre} — ${periodo}`,
      amount: planConfig.precioCLP,
      email,
      urlConfirmation: `${origin}/api/billing/webhook`,
      // Ruta que acepta GET y POST, consulta el estado real y devuelve al usuario
      // a la pantalla de facturación (COB-07).
      urlReturn: `${origin}/api/billing/retorno`,
    });

    // Guardar la orden pendiente para verificarla en el webhook.
    await adminDb()
      .collection("billing_orders")
      .doc(commerceOrder)
      .set({
        commerceOrder,
        orgId: organizationId,
        uid,
        plan: plan as Plan,
        amount: planConfig.precioCLP,
        flowToken: payment.token,
        flowUrl: payment.redirectUrl,
        estado: "pending",
        creadoEn: new Date().toISOString(),
      });

    return NextResponse.json({
      redirectUrl: payment.redirectUrl,
      token: payment.token,
    });
  } catch (error) {
    console.error("[billing/checkout] Error Flow:", error);
    if (error instanceof FlowConfigError) {
      // Ya se avisó (avisarFalla) desde flowService: mensaje claro al usuario.
      return NextResponse.json(
        { error: "El cobro no está disponible en este momento. Ya avisamos al equipo; intenta más tarde." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Error al iniciar el pago. Intenta nuevamente." },
      { status: 502 },
    );
  }
}

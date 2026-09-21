import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminAuth } from "@/lib/firebaseAdmin";
import { getClientIP, rateLimitedResponse } from "@/lib/security/apiAuth";
import {
  checkRateLimitAsync,
  EXPORT_RATE_LIMIT,
} from "@/lib/security/rateLimit";
import { PLANES } from "@/types/billing";
import { z } from "zod";

const CheckoutSchema = z
  .object({
    token: z.string().optional(),
    idToken: z.string().optional(),
    plan: z.string().default("pro"),
    rut: z.string().optional(),
    razonSocial: z.string().optional(),
  })
  .transform((data) => ({
    ...data,
    authToken: data.token || data.idToken || "",
  }))
  .refine((data) => data.authToken !== "", {
    message: "Faltan datos requeridos (token o idToken).",
    path: ["authToken"],
  });

export async function POST(req: NextRequest) {
  const ip = getClientIP(req);
  const rl = await checkRateLimitAsync(`checkout:${ip}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  try {
    const rawBody = await req.json();
    const parsedBody = CheckoutSchema.safeParse(rawBody);

    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: `Input inválido: ${parsedBody.error.issues.map((e) => e.message).join(", ")}`,
        },
        { status: 400 },
      );
    }

    const { authToken, plan: planId, rut, razonSocial } = parsedBody.data;

    const planConfig = PLANES.find((p) => p.id === planId);
    if (!planConfig) {
      return NextResponse.json({ error: "Plan inválido." }, { status: 400 });
    }

    // Verificar quién está comprando
    const decodedToken = await adminAuth().verifyIdToken(authToken);
    const uid = decodedToken.uid;
    const email = decodedToken.email || "";

    // Crear la sesión de Checkout
    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "subscription",
      customer_email: email,
      metadata: {
        uid, // El usuario que se va a volver Admin
        rutEmpresa: rut || "",
        razonSocial: razonSocial || "",
        plan: planId,
      },
      line_items: [
        {
          price_data: {
            currency: "clp",
            product_data: {
              name: `ObraPro Chile - ${planConfig.nombre}`,
              description: `Suscripción mensual al software ERP de construcción.`,
            },
            unit_amount: planConfig.precioCLP,
            recurring: {
              interval: "month",
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}/dashboard/billing?checkout_success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/unirse?checkout_canceled=true`,
    });

    return NextResponse.json({ url: session.url, redirectUrl: session.url });
  } catch (error: any) {
    console.error("Error creating Stripe checkout session:", error);
    return NextResponse.json(
      { error: "No se pudo crear la sesión de pago con Stripe." },
      { status: 500 },
    );
  }
}

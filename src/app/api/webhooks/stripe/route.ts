import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { adminDb } from "@/lib/firebaseAdmin";
import Stripe from "stripe";

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  let event: Stripe.Event;

  try {
    // Mock sin firma SOLO en desarrollo local Y sin secreto configurado: un
    // despliegue con NODE_ENV=development mal puesto pero con el secreto real
    // sigue exigiendo firma.
    if (!sig && process.env.NODE_ENV === "development" && !endpointSecret) {
      event = JSON.parse(body) as Stripe.Event;
    } else {
      if (!sig) throw new Error("No Stripe signature found");
      event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
    }
  } catch (err: unknown) {
    console.error(`⚠️  Webhook signature verification failed.`, err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Handle the event
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      
      const { uid, rutEmpresa, razonSocial, plan } = session.metadata || {};

      if (uid) {
        // Provisionar la organización y asignar al usuario
        try {
          // Id determinista (sesión de checkout, o id del evento como respaldo):
          // un reintento de Stripe no duplica la organización.
          const orgId = `org_${uid}_${session.id || event.id}`;
          const orgRef = adminDb().collection("organizaciones").doc(orgId);

          if ((await orgRef.get()).exists) {
            console.log(`↩️ Evento ${event.id} ya procesado (org ${orgId}); se ignora.`);
            break;
          }

          await orgRef.set({
            nombre: razonSocial || `Empresa de ${session.customer_email}`,
            rut: rutEmpresa || "",
            creadoEn: new Date().toISOString(),
            plan: plan || "pro",
            stripeCustomerId: session.customer,
            stripeSubscriptionId: session.subscription,
            estado: "activa"
          });

          // Crear rol de admin para el usuario que pagó
          const rolesRef = orgRef.collection("miembros").doc(uid);
          await rolesRef.set({
            email: session.customer_email,
            rol: "admin",
            agregadoEn: new Date().toISOString(),
            estado: "activo"
          });

          console.log(`✅ Organización aprovisionada exitosamente para ${uid}`);
        } catch (error) {
          console.error("Error provisioning organization:", error);
          // P-07: antes se tragaba el error y se respondía 200, así que Stripe
          // daba el evento por entregado y no reintentaba. Se responde 500 para
          // que reintente; es seguro porque el id de la organización es
          // determinista (sesión de checkout) y un reintento no duplica nada.
          return NextResponse.json(
            { error: "No se pudo aprovisionar la organización" },
            { status: 500 },
          );
        }
      }
      break;
    }
    
    // Podemos agregar 'customer.subscription.deleted' para revocar acceso
    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      console.log(`❌ Suscripción cancelada: ${subscription.id}`);
      // Lógica de downgrade de organización aquí
      break;
    }

    default:
      console.log(`Unhandled event type ${event.type}`);
  }

  return NextResponse.json({ received: true });
}

import Stripe from "stripe";
import { env } from "@/env";

if (!env.STRIPE_SECRET_KEY) {
  console.warn("⚠️ STRIPE_SECRET_KEY no está configurada. Usando mock local.");
}

export const stripe = new Stripe(env.STRIPE_SECRET_KEY || "sk_test_mock", {
  apiVersion: "2025-01-27.acacia" as unknown as Stripe.LatestApiVersion,
  appInfo: {
    name: "ObraPro Chile SaaS",
    version: "1.0.0",
  },
});

import { z } from "zod";

/**
 * Esquema de validación para las variables de entorno del servidor.
 * Aquí definimos qué variables son ABSOLUTAMENTE CRÍTICAS para que la app arranque.
 */
const serverSchema = z.object({
  // Firebase Admin (Necesario para Auth y DB en servidor)
  FIREBASE_PROJECT_ID: z.string().min(1, "Falta FIREBASE_PROJECT_ID"),
  FIREBASE_CLIENT_EMAIL: z
    .string()
    .email("Falta o es inválido FIREBASE_CLIENT_EMAIL"),
  // Permitimos que la private key esté en base64 o como string normal
  FIREBASE_PRIVATE_KEY: z.string().min(1, "Falta FIREBASE_PRIVATE_KEY"),

  // Stripe (Facturación)
  STRIPE_SECRET_KEY: z.string().min(1, "Falta STRIPE_SECRET_KEY").optional(),
  STRIPE_WEBHOOK_SECRET: z
    .string()
    .min(1, "Falta STRIPE_WEBHOOK_SECRET")
    .optional(),

  // SII (Integración con Impuestos Internos)
  SII_CERT_PASSWORD: z.string().optional(),
});

/**
 * Variables expuestas al cliente (NEXT_PUBLIC_)
 */
const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_FIREBASE_API_KEY: z
    .string()
    .min(1, "Falta NEXT_PUBLIC_FIREBASE_API_KEY"),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z
    .string()
    .min(1, "Falta NEXT_PUBLIC_FIREBASE_PROJECT_ID"),
});

const processEnv = {
  // Server
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  SII_CERT_PASSWORD: process.env.SII_CERT_PASSWORD,
  // Client
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

// Durante el build de Next.js, algunas variables pueden faltar.
// Relajamos un poco la validación en tiempo de build si se requiere, pero en dev/prod debe estar estricto.
const skipEnvValidation = !!process.env.SKIP_ENV_VALIDATION;

const parsedServer = serverSchema.safeParse(processEnv);
const parsedClient = clientSchema.safeParse(processEnv);

if (!skipEnvValidation && (!parsedServer.success || !parsedClient.success)) {
  console.error("❌ Invalid environment variables:");
  if (!parsedServer.success) {
    console.error(parsedServer.error.flatten().fieldErrors);
  }
  if (!parsedClient.success) {
    console.error(parsedClient.error.flatten().fieldErrors);
  }
  throw new Error("Invalid environment variables");
}

export const env = {
  ...(parsedServer.success
    ? parsedServer.data
    : (processEnv as unknown as z.infer<typeof serverSchema>)),
  ...(parsedClient.success ? parsedClient.data : {}),
};

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Captura el 10% de las transacciones en producción para performance
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Captura el 100% de errores en producción
  // (ajustar a 0.1 si el volumen es muy alto)
  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: process.env.NODE_ENV === "production" ? 0.05 : 0,

  // No enviar en local para no gastar cuota
  enabled: process.env.NODE_ENV === "production",

  // Contexto ObraPro
  environment: process.env.NODE_ENV,
  release: "obrapro-chile@1.0.0",

  // Ignorar errores de Firebase conocidos y no accionables
  ignoreErrors: [
    "auth/popup-closed-by-user",
    "auth/cancelled-popup-request",
    "ResizeObserver loop limit exceeded",
    "Non-Error promise rejection captured",
  ],

  beforeSend(event) {
    // No enviar datos personales en el mensaje de error
    if (event.user) {
      delete event.user.email;
      delete event.user.ip_address;
    }
    return event;
  },
});

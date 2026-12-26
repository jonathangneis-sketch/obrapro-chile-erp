import * as Sentry from "@sentry/nextjs";

const CANONICAL_APP_ORIGIN = "https://obrapro-chile.vercel.app";

function esOrigenLocal(valor: string): boolean {
  const v = valor.toLowerCase();
  return (
    v.includes("localhost") ||
    v.includes("127.0.0.1") ||
    v.startsWith("http://") && !v.startsWith("https://localhost")
  );
}

/**
 * Origen público para enlaces en correos, metadatos SEO y robots.txt cuando no
 * hay un request a mano. En producción NUNCA devuelve localhost ni http://
 * (si la variable de entorno está mal puesta, usa el dominio real), y si no hay
 * ninguna configuración devuelve el dominio real en vez de una cadena vacía.
 */
export function origenPublicoApp(): string {
  return resolverAppOrigin() || CANONICAL_APP_ORIGIN;
}

/**
 * Resuelve el origen público de la aplicación para construir enlaces absolutos
 * (correos, códigos QR, páginas de verificación).
 */
export function resolverAppOrigin(req?: { headers: { get(name: string): string | null } } | null): string {
  const esProduccion = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";

  const configurado = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configurado) {
    const limpio = configurado.replace(/\/+$/, "");
    if (esProduccion && (esOrigenLocal(limpio) || limpio.startsWith("http://"))) {
      try {
        Sentry.captureMessage("appOrigin: NEXT_PUBLIC_APP_URL ignorado por localhost en producción", {
          level: "warning",
          tags: { origen: "appOrigin" },
        });
      } catch {
        // ignorar
      }
      return CANONICAL_APP_ORIGIN;
    }
    return limpio;
  }

  // En producción las cabeceras (Origin/Host) las controla quien llama: no se usan.
  if (req?.headers && !esProduccion) {
    const origin = req.headers.get("origin");
    if (origin) {
      const limpio = origin.replace(/\/+$/, "");
      if (esProduccion && (esOrigenLocal(limpio) || limpio.startsWith("http://"))) {
        try {
          Sentry.captureMessage("appOrigin: origin header ignorado por localhost en producción", {
            level: "warning",
            tags: { origen: "appOrigin" },
          });
        } catch {
          // ignorar
        }
        return CANONICAL_APP_ORIGIN;
      }
      return limpio;
    }

    const host = req.headers.get("host");
    if (host) {
      if (esProduccion && (host.startsWith("localhost") || host.startsWith("127.0.0.1"))) {
        try {
          Sentry.captureMessage("appOrigin: host header ignorado por localhost en producción", {
            level: "warning",
            tags: { origen: "appOrigin" },
          });
        } catch {
          // ignorar
        }
        return CANONICAL_APP_ORIGIN;
      }
      const proto = host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https";
      return `${proto}://${host}`.replace(/\/+$/, "");
    }
  }

  if (esProduccion) {
    return CANONICAL_APP_ORIGIN;
  }

  return "";
}

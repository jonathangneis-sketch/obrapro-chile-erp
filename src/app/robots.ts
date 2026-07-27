import type { MetadataRoute } from "next";

/**
 * robots.ts — condicional por entorno.
 *
 * STAGING / PREVIEW: bloquea TODO (disallow: "/") para que Googlebot y otros
 *   crawlers no indexen URLs de Vercel Preview ni ambientes de prueba.
 *
 * PRODUCCIÓN: permite la landing y bloquea dashboard y API.
 *
 * La detección se basa en NEXT_PUBLIC_APP_URL: si contiene el dominio canónico
 * de producción (obrapro.cl) se asume producción; cualquier otro valor (ej.
 * localhost, vercel.app, obrapro-staging.vercel.app) se trata como staging.
 */
export default function robots(): MetadataRoute.Robots {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const isProduction = appUrl.includes("obrapro.cl");

  if (!isProduction) {
    // Staging / Preview: bloquear completamente a todos los crawlers
    return {
      rules: [{ userAgent: "*", disallow: ["/"] }],
    };
  }

  // Producción
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard/", "/api/"],
      },
    ],
    sitemap: "https://obrapro.cl/sitemap.xml",
  };
}

import type { MetadataRoute } from "next";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

/**
 * robots.ts — condicional por entorno.
 *
 * STAGING / PREVIEW: bloquea TODO (disallow: "/") para que Googlebot y otros
 *   crawlers no indexen URLs de Vercel Preview ni ambientes de prueba.
 *
 * PRODUCCIÓN: permite la landing y bloquea dashboard y API.
 *
 * ⚠ CORREGIDO 18-sep-2026 (mismo bug que `layout.tsx`): la detección
 * comparaba NEXT_PUBLIC_APP_URL contra "obrapro.cl", dominio que aún no se
 * posee — el tráfico real corre en *.vercel.app, así que esto SIEMPRE se
 * trataba como staging y bloqueaba producción de verdad. Ahora usa
 * `VERCEL_ENV` (inyectada por Vercel, no depende del dominio conectado) y
 * el sitemap usa la URL canónica real (env var con fallback al dominio
 * *.vercel.app actual).
 */
export default function robots(): MetadataRoute.Robots {
  const isProduction = process.env.VERCEL_ENV === "production";
  const siteUrl = origenPublicoApp();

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
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}

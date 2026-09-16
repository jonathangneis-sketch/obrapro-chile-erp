import withPWAInit from "@ducanh2912/next-pwa";
import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

const withPWA = withPWAInit({
  dest: "public",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === "development",
  workboxOptions: {
    disableDevLogs: true,
  },
});

// SEGURIDAD (auditoría 06-ago-2026, P1-3): 'unsafe-eval' se acota a desarrollo
// — Turbopack/HMR y algunas herramientas de dev lo necesitan, producción no.
// ⚠ Verificado con build (`npm run build`) pero NO con un navegador real
// contra un servidor de producción (`npm run build && npm run start`) —
// falta confirmar en consola que Leaflet (mapas) y html2canvas (export a
// imagen) no lo necesiten en runtime antes de mergear esto con confianza.
//
// 'unsafe-inline' en script-src SIGUE en ambos entornos — quitarlo requiere
// nonces dinámicos por request (src/proxy.ts ya genera un
// crypto.randomUUID() para X-Request-ID; el mismo mecanismo podría
// reusarse para inyectar un nonce en cada respuesta y en cada <script>
// inline del árbol de Next.js). Fuera de alcance de este fix — documentado,
// no resuelto.
const isDev = process.env.NODE_ENV === "development";
const scriptSrc = isDev
  ? "'self' 'unsafe-eval' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://apis.google.com https://unpkg.com"
  : "'self' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://apis.google.com https://unpkg.com";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Activa el filtro XSS del navegador y bloquea la página si detecta ataque
  { key: "X-XSS-Protection", value: "1; mode=block" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // geolocation=(self) requerido para módulo de emplazamiento/mapas
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
      "font-src 'self' https://fonts.gstatic.com",
      // Firebase Storage + avatares de Google OAuth (photoURL, dominio variable
      // lh3.googleusercontent.com y similares) + tiles de OpenStreetMap (Leaflet).
      // SEGURIDAD (auditoría 06-ago-2026, H2): antes tenía un wildcard `https:`
      // que permitía CUALQUIER host https — hacía inútil la lista explícita de
      // abajo. Verificado que photoURL de Google es el único uso real de host
      // dinámico (src/app/dashboard/perfil/page.tsx, CommandCenter.tsx,
      // ProfileSettingsModal.tsx) antes de acotar.
      "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://*.googleusercontent.com https://images.unsplash.com https://*.tile.openstreetmap.org https://*.tile.openstreetmap.de",
      // Flow (pasarela de pago) y Anthropic (copiloto) son llamadas server→server,
      // pero Sentry SDK sí reporta desde el browser, y se listan por defensa en profundidad.
      // Nominatim geocoding pasa por nuestro proxy /api/geocode → no necesita connect-src directo.
      "connect-src 'self' https://*.firebaseio.com https://*.googleapis.com https://*.google.com wss://*.firebaseio.com https://www.flow.cl https://sandbox.flow.cl https://api.anthropic.com https://*.sentry.io https://*.ingest.sentry.io https://firebasestorage.googleapis.com https://*.firebaseapp.com",
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      // Forzar HTTPS en producción y bloquear contenido mixto
      "upgrade-insecure-requests",
      "block-all-mixed-content",
    ].join("; "),
  },
  // Evitar que el navegador adivine el tipo MIME de respuestas
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  // pdf-parse: usa fs/módulos Node reales para leer el PDF — igual criterio
  // que @google-cloud/tasks, se excluye del bundling de webpack/turbopack.
  serverExternalPackages: ["@google-cloud/tasks", "pdf-parse"],
  turbopack: {
    root: process.cwd(),
  },
  // ExcelJS usa módulos Node.js (stream, path) que no existen en el browser.
  // Este fallback indica a webpack que los ignore en el bundle del cliente.
  webpack(config, { isServer }) {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        stream: false,
        crypto: false,
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  // NOTA (2026-08-15): la redirección de `/dashboard/rrhh/lista` vivía aquí y se
  // movió a `src/app/dashboard/rrhh/lista/page.tsx`, que es la convención ya
  // establecida en el repo (`configuracion/usuarios`, `activos/mantenimiento`,
  // `configuracion/catalogos`). Tener las dos vías obligaba a buscar
  // redirecciones en dos lugares y dejaba vivo un `page.tsx` de ~180 líneas que
  // ninguna ruta alcanzaba — el mismo patrón de código huérfano que la
  // auditoría del 2026-08-13 documentó como problema crónico.
};

const configWithPWA = withPWA(nextConfig);

export default withSentryConfig(configWithPWA, {
  // Sentry org/project — completar en .env o aquí directamente
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,

  silent: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
    deleteSourcemapsAfterUpload: true,
  },
});


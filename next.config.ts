import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

/**
 * PWA — el service worker es `public/sw.js`, escrito a mano.
 *
 * ⚠ Por qué se quitó `@ducanh2912/next-pwa` (oct-2026): esa librería genera el
 * service worker con `workbox-webpack-plugin`, que **solo corre bajo webpack**.
 * Este proyecto compila con Turbopack, así que el plugin se registraba y nunca
 * se ejecutaba: tras `npm run build` no existía `public/sw.js`. Android sin
 * service worker no muestra el prompt de instalación, y la app no abría sin
 * señal — para un maestro de obra en faena, el producto no existía.
 *
 * Con el archivo a mano no hay dependencia del bundler: no se puede volver a
 * romper en silencio si Next cambia de compilador. La estrategia de caché está
 * documentada al inicio de `public/sw.js` y es conservadora a propósito: en un
 * ERP con dinero, servir un estado de pago viejo es tan grave como servir uno
 * equivocado.
 *
 * Se registra desde `src/instrumentation-client.ts`.
 *
 * La dependencia sigue en `package.json` pero ya no se usa. Se puede quitar en
 * una limpieza; se dejó para no mezclar un cambio de comportamiento con uno de
 * dependencias en el mismo commit.
 */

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
  ? "'self' 'unsafe-eval' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://apis.google.com"
  : "'self' 'unsafe-inline' https://*.googleapis.com https://*.gstatic.com https://apis.google.com";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // El filtro XSS antiguo se apaga (recomendación OWASP): podía usarse para
  // filtrar datos; la protección la da la CSP.
  { key: "X-XSS-Protection", value: "0" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // geolocation=(self) requerido para módulo de emplazamiento/mapas
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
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
      // El service worker (public/sw.js) se registra desde el mismo origen.
      // Sin `worker-src` el CSP cae a `child-src` → `default-src 'self'`, que
      // hoy lo permitiría por suerte; declararlo evita que un endurecimiento
      // futuro de `default-src` rompa la PWA sin que nadie entienda por qué.
      "worker-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      // `data:`: los íconos de la Carta Gantt vienen incrustados en su hoja de estilos.
      "font-src 'self' data: https://fonts.gstatic.com",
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
      "connect-src 'self' https://*.firebaseio.com https://*.googleapis.com https://*.google.com wss://*.firebaseio.com https://www.flow.cl https://sandbox.flow.cl https://api.anthropic.com https://*.sentry.io https://*.ingest.sentry.io https://firebasestorage.googleapis.com https://*.firebaseapp.com" +
        // Emuladores locales de Firebase: solo en desarrollo con la bandera.
        (isDev && process.env.NEXT_PUBLIC_USE_EMULATORS === "1"
          ? " http://127.0.0.1:9099 http://127.0.0.1:8080 http://127.0.0.1:9199 ws://127.0.0.1:8080"
          : ""),
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
      "object-src 'none'",
      // Nadie puede meter la app en un marco (equivale a X-Frame-Options: DENY).
      "frame-ancestors 'none'",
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
  poweredByHeader: false,
  // La compilación revisa los tipos del producto, no los de las 800+ pruebas: en
  // Vercel (8 GB) esa revisión se quedaba sin memoria (29-dic-2026). Las pruebas
  // las revisa la CI de GitHub con `tsc --noEmit` antes de fusionar.
  typescript: { tsconfigPath: "tsconfig.build.json" },
  // Sentry agrega su propia configuración de webpack y eso apaga el proceso aparte
  // que Next usa para compilar; se activa a mano para liberar esa memoria antes de
  // revisar tipos. https://nextjs.org/docs/app/guides/memory-usage
  experimental: {
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
  },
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
  webpack(config, { isServer, dev }) {
    // Sin caché en disco al compilar: prepararla subía el pico de memoria de 3,9 a
    // 5,6 GB (medido el 30-dic-2026) y Vercel, con 8 GB, a veces cortaba la
    // compilación en frío (out_of_memory). https://nextjs.org/docs/app/guides/memory-usage
    if (!dev) config.cache = Object.freeze({ type: "memory" });
    // `unzipper` 0.12 (lo usa ExcelJS) pide `@aws-sdk/client-s3` dentro de una
    // función para leer zips desde S3, que aquí nadie llama; sin esto webpack
    // corta la compilación porque el paquete no está instalado.
    config.resolve.alias = { ...config.resolve.alias, "@aws-sdk/client-s3": false };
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
      // `sw.js` cacheado por el navegador = los usuarios quedan pegados a una
      // versión vieja del service worker indefinidamente, y en Android eso
      // impide incluso desinstalar la PWA. Con `no-cache` el navegador lo
      // revalida en cada carga y es la `VERSION` del propio SW la que decide
      // qué cachés se limpian al activarse.
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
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

export default withSentryConfig(nextConfig, {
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

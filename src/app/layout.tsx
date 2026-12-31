import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeBootstrap } from "@/components/ui/ThemeBootstrap";
import { DebugErrorBoundary } from "@/components/DebugErrorBoundary";
import { CookieNotice } from "@/components/ui/CookieNotice";
import { VisorDocumentoGlobal } from "@/components/documentos/VisorDocumento";
import { Toaster } from "sonner";
import { MovimientoCalmado } from "@/components/ui/MovimientoCalmado";
import "@/app/globals.css";
import { cn } from "@/lib/utils";
import Script from "next/script";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

/**
 * ── Tipografías autoalojadas, sin llamar a Google en el build ────────────
 *
 * Antes esto usaba `next/font/google`. Next descarga esas familias EN TIEMPO
 * DE COMPILACIÓN desde fonts.googleapis.com y las sirve desde nuestro propio
 * dominio —el runtime nunca tocó Google, eso ya estaba bien—, pero el build
 * quedaba dependiendo de que Google respondiera: sin salida a internet, con
 * el dominio bloqueado o con Google caído, `next build` falla entero y no por
 * culpa del código.
 *
 * Ahora los archivos vienen de `@fontsource-variable/*`, versionados en
 * package.json como cualquier otra dependencia. Se referencian desde
 * node_modules en vez de copiar los .woff2 al repositorio: así las
 * actualizaciones llegan por npm y no hay binarios en git.
 *
 * Son fuentes VARIABLES: un solo archivo cubre todo el rango de grosores, por
 * eso `weight` es un rango ("300 800") y no una lista. Los rangos son los
 * mismos que se pedían antes, así ninguna clase de Tailwind (font-light …
 * font-extrabold) se queda sin su peso. `display`, `fallback` y `preload` se
 * conservan tal cual estaban.
 */
const sora = localFont({
  src: "../../node_modules/@fontsource-variable/sora/files/sora-latin-wght-normal.woff2",
  variable: "--font-sora",
  weight: "100 800",
  display: "swap",
  fallback: ["Inter", "ui-sans-serif", "system-ui"],
  preload: true,
});
const inter = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "300 700",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "-apple-system"],
  preload: true,
});
const jetbrains = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains",
  weight: "400 600",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
  preload: true,
});

/**
 * Zoom con pellizco habilitado (WCAG 1.4.4). Antes `maximumScale: 1` +
 * `userScalable: false` lo bloqueaban para evitar el zoom automático de iOS al
 * enfocar un campo; eso se resuelve en globals.css subiendo los campos a 16 px
 * solo en iOS, sin quitarle el zoom a quien lo necesita.
 * `viewportFit: "cover"` activa env(safe-area-inset-*) para la barra inferior.
 */
export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * generateMetadata — condicional por entorno.
 *
 * ⚠ CORREGIDO 18-sep-2026: la detección de "producción" comparaba
 * NEXT_PUBLIC_APP_URL contra el string "obrapro.cl" — un dominio que
 * todavía no se compra (ver docs del proyecto). Como el tráfico real de
 * producción corre hoy en *.vercel.app, esa comparación SIEMPRE daba
 * `false`, y el sitio quedaba con `noindex` en producción real, no solo en
 * preview — exactamente lo que este bloque dice que NO debía pasar.
 *
 * Ahora "¿es producción?" se responde con `VERCEL_ENV` (la variable que
 * Vercel inyecta automáticamente: "production" | "preview" |
 * "development"), que no depende de qué dominio esté conectado. Y la URL
 * canónica se lee de `NEXT_PUBLIC_APP_URL` con un fallback al dominio real
 * actual — así, el día que se compre obrapro.cl, basta con cambiar esa
 * variable de entorno en Vercel, sin tocar código.
 */
export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = origenPublicoApp();
  const isProduction = process.env.VERCEL_ENV === "production";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      template: "%s — ObraPro Chile",
      default: "ObraPro Chile — El ERP para constructoras chilenas",
    },
    description:
      "ERP para constructoras chilenas: cubicación, APU, presupuesto con cierre financiero, programación Gantt, terreno, remuneraciones y estados de pago en un solo sistema.",
    keywords: [
      "construcción",
      "ingeniería",
      "erp",
      "chile",
      "cubicación",
      "presupuestos",
      "estados de pago",
      "remuneraciones",
      "ric",
      "ridaa",
    ],
    authors: [{ name: "ObraPro" }],
    openGraph: {
      type: "website",
      locale: "es_CL",
      url: siteUrl,
      siteName: "ObraPro Chile",
      title: "ObraPro Chile — El ERP para constructoras chilenas",
      description:
        "De la cubicación al estado de pago: presupuesto, Gantt, terreno, remuneraciones y finanzas en un solo sistema.",
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: "ObraPro Chile",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "ObraPro Chile — El ERP para constructoras chilenas",
      description:
        "De la cubicación al estado de pago: presupuesto, Gantt, terreno, remuneraciones y finanzas en un solo sistema.",
      images: ["/og-image.png"],
    },
    manifest: "/manifest.json",
    icons: { apple: "/apple-touch-icon.png" },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "ObraPro Chile",
    },
    formatDetection: { telephone: false },
    // SECURITY: Staging/preview deployments are NOT indexed by search engines.
    // Production: indexed normalmente (ver corrección arriba: VERCEL_ENV, no dominio).
    robots: {
      index: isProduction,
      follow: isProduction,
      googleBot: { index: isProduction, follow: isProduction },
    },
    alternates: { canonical: "/" },
  };
}

const jsonLdSiteUrl = origenPublicoApp();

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "ObraPro Chile",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: jsonLdSiteUrl,
      description:
        "ERP para constructoras chilenas: de la cubicación al estado de pago.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
      inLanguage: "es-CL",
    },
    {
      "@type": "Organization",
      name: "ObraPro Chile",
      url: jsonLdSiteUrl,
      description: "Software ERP para construcción en Chile.",
      areaServed: { "@type": "Country", name: "Chile" },
    },
  ],
};

/**
 * Script anti-FOUC — se ejecuta SINCRONAMENTE en el navegador antes del primer paint.
 * Escrito como string literal para evitar que TypeScript o PowerShell lo interpole.
 * Lee localStorage, aplica data-theme y data-mode en <html> antes de React hidratar.
 * Solo existen dos temas (canvas claro y graphite oscuro): los ids retirados se
 * migran con LG (oscuros → graphite, light-enterprise → canvas) y cualquier
 * valor desconocido cae al default. Mantener DK/LG alineados con THEMES y
 * LEGACY_THEME_MAP de src/lib/theme/_definitions.ts.
 *
 * En las páginas públicas (/, /login, /portal/login) NO se aplica el tema
 * guardado del ERP: usan siempre el tema por defecto. Además la landing y el
 * login cuelgan de `.lp` (tokens --lp-* propios), así que no dependen del tema.
 */
const antiFlashScript: string = [
  "(function(){",
  "  var K='obrapro:theme',D='obrapro-canvas',",
  "      DK=['graphite'],",
  "      LG={'midnight':'graphite','ingenieria-clasica':'graphite','ocean':'graphite','emerald':'graphite','royal':'graphite','sunset':'graphite','obrapro-industrial':'graphite','light-enterprise':'obrapro-canvas'};",
  "  try{",
  "    var s=localStorage.getItem(K);",
  "    var t=s||D;",
  "    if(Object.prototype.hasOwnProperty.call(LG,t))t=LG[t];",
  "    if(t!==D&&DK.indexOf(t)===-1)t=D;",
  "    var m=DK.indexOf(t)!==-1?'dark':'light';",
  "    document.documentElement.setAttribute('data-theme',t);",
  "    document.documentElement.setAttribute('data-mode',m);",
  "    if(m==='dark') document.documentElement.classList.add('dark'); else document.documentElement.classList.remove('dark');",
  "  }catch(e){",
  "    document.documentElement.setAttribute('data-theme',D);",
  "    document.documentElement.setAttribute('data-mode','light');",
  "    document.documentElement.classList.remove('dark');",
  "  }",
  "})();",
].join("\n");

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={cn(
        inter.variable,
        sora.variable,
        jetbrains.variable,
        "font-sans",
      )}
      suppressHydrationWarning
    >
      <head>
        {/* CRITICO: primer elemento — bloquea el render hasta resolver el tema */}
        <Script
          id="anti-flash"
          dangerouslySetInnerHTML={{ __html: antiFlashScript }}
          suppressHydrationWarning
        />
        <script
          id="json-ld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className="antialiased min-h-screen relative"
        suppressHydrationWarning
      >
        {/* Franja superior de marca: solo dentro del ERP (/dashboard). Antes
            aparecía en TODAS las páginas, incluida la landing, y con un
            degradado; ahora es un color sólido y solo en el dashboard. */}
        <AuthProvider>
          <ThemeBootstrap>
            <MovimientoCalmado>
              <DebugErrorBoundary>{children}</DebugErrorBoundary>
            </MovimientoCalmado>
          </ThemeBootstrap>
        </AuthProvider>
        <CookieNotice />
        {/* Vista previa de documentos: liquidaciones, contratos, certificados… se ven
            antes de bajarlos (31-dic-2026). Ver src/lib/documentos/visorDocumento.ts. */}
        <VisorDocumentoGlobal />
        {/* Avisos calmados (30-dic-2026): sin fondos saturados (richColors),
            a lo más tres a la vez y, en el celular, sobre la barra inferior
            en vez de taparla. */}
        <Toaster
          position="bottom-right"
          visibleToasts={3}
          closeButton
          mobileOffset={{
            bottom: "calc(var(--bottom-nav-h, 76px) + env(safe-area-inset-bottom) + 8px)",
          }}
        />
      </body>
    </html>
  );
}

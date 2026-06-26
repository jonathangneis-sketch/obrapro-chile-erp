import type { Metadata, Viewport } from "next";
import { Inter, Outfit, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { DebugErrorBoundary } from "@/components/DebugErrorBoundary";
import "@/app/globals.css";
import { cn } from "@/lib/utils";

const outfit     = Outfit({ subsets: ["latin"], variable: "--font-sora", weight: ["300","400","500","600","700","800"] });
const inter      = Inter({ subsets: ["latin"], variable: "--font-inter", weight: ["300","400","500","600","700"] }); 
const jetbrains  = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", weight: ["400","500","600"] });

export const viewport: Viewport = {
  themeColor: "#001f3f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: {
    template: "%s — ObraPro Chile",
    default: "ObraPro Chile",
  },
  description: "Sistema Operativo de la Construcción — ERP integral para proyectos de ingeniería y construcción en Chile",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ObraPro Chile",
  },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "name": "ObraPro Chile",
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web",
      "url": "https://obrapro.cl",
      "description": "ERP integral para gestión de proyectos de construcción e ingeniería en Chile.",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "CLP" },
      "inLanguage": "es-CL",
    },
    {
      "@type": "Organization",
      "name": "ObraPro Chile",
      "url": "https://obrapro.cl",
      "description": "Software ERP especializado en gestión de proyectos de construcción en Chile.",
      "areaServed": { "@type": "Country", "name": "Chile" },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={cn(
      inter.variable,
      outfit.variable, jetbrains.variable,
      "font-sans"
    )} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased min-h-screen selection:bg-blue-500/30 relative" suppressHydrationWarning>
        <div className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 z-50"></div>
        <AuthProvider>
          <ThemeProvider>
            <DebugErrorBoundary>
              {children}
            </DebugErrorBoundary>
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

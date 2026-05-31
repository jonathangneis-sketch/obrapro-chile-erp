import type { Metadata, Viewport } from "next";
import { Inter, Outfit, Roboto, Montserrat, Geist, Sora, JetBrains_Mono } from "next/font/google";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { DebugErrorBoundary } from "@/components/DebugErrorBoundary";
import "@/app/globals.css";
import { cn } from "@/lib/utils";

const geist      = Geist({ subsets: ['latin'], variable: '--font-sans' });
const inter      = Inter({ subsets: ["latin"], variable: "--font-inter" });
const outfit     = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const roboto     = Roboto({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-roboto" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });
const sora       = Sora({ subsets: ["latin"], variable: "--font-sora", weight: ["300","400","500","600","700","800"] });
const jetbrains  = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", weight: ["400","500","600"] });

export const viewport: Viewport = {
  themeColor: "#001f3f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "Estudios MVP | Terminal de Ingeniería",
  description: "Plataforma de ingeniería de alto rendimiento para auditoría SEC y OGUC.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Estudios MVP",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={cn(
      inter.variable, outfit.variable, roboto.variable,
      montserrat.variable, geist.variable,
      sora.variable, jetbrains.variable,
      "font-sans"
    )} suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-slate-50 dark:bg-[#09090b] text-slate-900 dark:text-slate-100 selection:bg-blue-500/30 relative" suppressHydrationWarning>
        {/* Enterprise Workstation Background Mesh */}
        <div className="fixed inset-0 z-[-1] pointer-events-none bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-200/50 via-slate-50 to-slate-50 dark:from-blue-900/10 dark:via-[#09090b] dark:to-[#09090b]"></div>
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

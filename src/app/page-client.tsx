import { LandingNav } from "@/components/landing/LandingNav";
import { DemoHost } from "@/components/landing/DemoHost";
import { ControlCostos } from "@/components/landing/ControlCostos";
import { FlujoObra } from "@/components/landing/FlujoObra";
import { Normativa } from "@/components/landing/Normativa";
import { Exportaciones } from "@/components/landing/Exportaciones";
import { Hero } from "@/components/ui/Hero";
import { WorkerPortal } from "@/components/ui/WorkerPortal";
import { Pricing } from "@/components/ui/Pricing";
import { Security } from "@/components/ui/Security";
import { FAQ } from "@/components/ui/FAQ";
import { FinalCTA } from "@/components/ui/FinalCTA";
import { Footer } from "@/components/ui/Footer";

/**
 * Landing pública. Todo cuelga de `.lp` (tokens `--lp-*` de landing.css), así que
 * se ve igual sin importar el tema del ERP guardado en el navegador del usuario.
 * Orden: barra, hero con pantalla real, flujo, control de costos, normativa,
 * portal, precios, exportaciones, seguridad, preguntas, cierre, pie.
 */
export default function LandingPage() {
  return (
    <div className="lp">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:px-4 focus:py-3"
        style={{ background: "var(--lp-ink)", color: "var(--lp-bg)" }}
      >
        Saltar al contenido
      </a>
      <LandingNav />
      <main id="contenido">
        <Hero />
        <FlujoObra />
        <ControlCostos />
        <Normativa />
        <WorkerPortal />
        <Pricing />
        <Exportaciones />
        <Security />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
      <DemoHost />
    </div>
  );
}

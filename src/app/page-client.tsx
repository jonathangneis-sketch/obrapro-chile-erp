import { LandingNav } from "@/components/landing/LandingNav";
import { DemoHost } from "@/components/landing/DemoHost";
import { ControlCostos } from "@/components/landing/ControlCostos";
import { UnSoloSistema } from "@/components/landing/UnSoloSistema";
import { CalculadoraEdp } from "@/components/landing/CalculadoraEdp";
import { BarraRegistroCelular } from "@/components/landing/BarraRegistroCelular";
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
import { diasPruebaGratis } from "@/lib/billing/pruebaGratis";

/**
 * Landing pública. Todo cuelga de `.lp` (tokens `--lp-*` de landing.css), así que
 * se ve igual sin importar el tema del ERP guardado en el navegador del usuario.
 * Orden (rediseño 30-dic-2026, pensado para llevar al registro): barra, hero
 * con el dolor y la pantalla de costos, por qué cambiar, flujo, calculadora de
 * estado de pago (se prueba sin registrarse), programación, normativa, portal,
 * precios, exportaciones, seguridad, preguntas, cierre, pie. En celular, un
 * botón de registro fijo al pie aparece después del primer pantallazo.
 */
export default function LandingPage() {
  // Mismo valor que usa /api/org/crear al abrir la prueba (DIAS_PRUEBA_GRATIS, 14 por omisión; 0 la apaga).
  const diasPrueba = diasPruebaGratis();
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
        <Hero diasPrueba={diasPrueba} />
        <UnSoloSistema />
        <FlujoObra />
        <CalculadoraEdp />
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
      {/* Espacio para que la barra fija del celular no tape el pie. */}
      <div aria-hidden className="h-24 sm:hidden" />
      <BarraRegistroCelular />
      <DemoHost />
    </div>
  );
}

import Link from "next/link";
import { ObraProLogo } from "@/components/ui/ObraProLogo";

/**
 * Pie de página. Solo contacto real (contacto@obrapro.cl) y las páginas legales
 * que existen. Sin teléfono ni dirección sin verificar, sin páginas "próximamente".
 */
export function Footer() {
  return (
    <footer style={{ borderTop: "2px solid var(--lp-rule)", background: "var(--lp-bg)" }}>
      <div className="lp-container py-12 md:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2" style={{ color: "var(--lp-ink)" }}>
              <ObraProLogo variante="completo" alto={36} />
            </div>
            <p className="lp-body mt-4 max-w-xs">
              El ERP para constructoras chilenas, de la cubicación al estado de pago.
            </p>
          </div>

          <nav aria-label="Producto">
            <h2 className="lp-label mb-4">Producto</h2>
            <ul className="space-y-1">
              <li><FooterLink href="/#producto">Producto</FooterLink></li>
              <li><FooterLink href="/#normativa">Normativa</FooterLink></li>
              <li><FooterLink href="/#precios">Precios</FooterLink></li>
              <li><FooterLink href="/#preguntas">Preguntas</FooterLink></li>
            </ul>
          </nav>

          <nav aria-label="Acceso">
            <h2 className="lp-label mb-4">Acceso</h2>
            <ul className="space-y-1">
              <li><FooterLink href="/login">Ingresar</FooterLink></li>
              <li><FooterLink href="/login?tab=register">Crear cuenta</FooterLink></li>
              <li><FooterLink href="/portal/login">Portal trabajadores</FooterLink></li>
            </ul>
          </nav>

          <div>
            <h2 className="lp-label mb-4">Contacto</h2>
            <a
              href="mailto:contacto@obrapro.cl"
              className="inline-flex min-h-11 items-center text-[0.9375rem] underline underline-offset-4"
              style={{ color: "var(--lp-text)" }}
            >
              contacto@obrapro.cl
            </a>
          </div>
        </div>

        <div
          className="mt-12 flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderTop: "1px solid var(--lp-line)" }}
        >
          <p className="text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
            &copy; {new Date().getFullYear()} ObraPro Chile. Todos los derechos reservados.
          </p>
          <div className="flex gap-6 text-[0.8125rem]">
            <FooterLink href="/legal/terminos">Términos legales</FooterLink>
            <FooterLink href="/legal/privacidad">Privacidad</FooterLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      // /login comparte el límite de 10 solicitudes/min por IP del proxy: no se precarga.
      prefetch={href.startsWith("/login") ? false : undefined}
      className="inline-flex min-h-11 items-center text-[0.9375rem] hover:underline underline-offset-4"
      style={{ color: "var(--lp-muted)" }}
    >
      {children}
    </Link>
  );
}

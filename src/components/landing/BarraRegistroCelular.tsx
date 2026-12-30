"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Botón de registro fijo al pie, solo en celular. Aparece cuando el botón del
 * primer pantallazo ya salió de la vista y se oculta al llegar al cierre, que
 * tiene su propio botón. Sin JavaScript (o sin IntersectionObserver) no se
 * muestra: la portada sigue teniendo el registro arriba y en el menú.
 */
export function BarraRegistroCelular() {
  const [pasoHero, setPasoHero] = useState(false);
  const [enCierre, setEnCierre] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const hero = document.getElementById("titulo-hero");
    const cierre = document.getElementById("titulo-cierre");
    const observador = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.target === hero) setPasoHero(!e.isIntersecting && e.boundingClientRect.top < 0);
        if (e.target === cierre) setEnCierre(e.isIntersecting);
      }
    });
    if (hero) observador.observe(hero);
    if (cierre) observador.observe(cierre);
    return () => observador.disconnect();
  }, []);

  if (!pasoHero || enCierre) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 px-4 pt-3 sm:hidden"
      style={{
        background: "var(--lp-bg)",
        borderTop: "1px solid var(--lp-line)",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
      }}
    >
      <Link prefetch={false} href="/login?tab=register" className="lp-btn lp-btn--primary w-full">
        Crear cuenta gratis
      </Link>
      <p className="mt-1.5 text-center text-[0.8125rem]" style={{ color: "var(--lp-muted)" }}>
        Plan gratuito, sin tarjeta.
      </p>
    </div>
  );
}

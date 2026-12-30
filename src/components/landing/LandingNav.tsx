"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { abrirDemo } from "./abrirDemo";
import { useDialogo } from "./useDialogo";

/** Secciones ancladas de la página, en el orden en que aparecen. */
const ENLACES = [
  { id: "producto", label: "Producto" },
  { id: "calculadora", label: "Calcula tu EDP" },
  { id: "normativa", label: "Normativa" },
  { id: "portal", label: "Portal del trabajador" },
  { id: "precios", label: "Precios" },
  { id: "seguridad", label: "Seguridad" },
  { id: "preguntas", label: "Preguntas" },
] as const;

/** Los que caben en la barra de escritorio; el resto va solo en el menú lateral. */
const ENLACES_BARRA = ENLACES.filter((e) =>
  ["producto", "normativa", "precios", "preguntas"].includes(e.id),
);

function useSeccionActiva(): string | null {
  const [activa, setActiva] = useState<string | null>(null);
  useEffect(() => {
    const elementos = ENLACES.map((e) => document.getElementById(e.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (elementos.length === 0 || typeof IntersectionObserver === "undefined")
      return;
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) setActiva(entrada.target.id);
        }
      },
      // La sección "activa" es la que cruza el tercio superior de la pantalla.
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 },
    );
    elementos.forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, []);
  return activa;
}

export function LandingNav() {
  const [abierto, setAbierto] = useState(false);
  const activa = useSeccionActiva();
  const reducir = useReducedMotion();
  const botonMenu = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const cerrar = useCallback(() => setAbierto(false), []);

  useDialogo(abierto, panel, cerrar);

  // Si se agranda la ventana con el menú abierto, se cierra.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setAbierto(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <header
        className="sticky top-0 z-40"
        style={{
          background: "var(--lp-bg)",
          borderBottom: "1px solid var(--lp-line)",
        }}
      >
        <div className="lp-container flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="ObraPro — Inicio"
            className="flex items-center gap-2 min-h-11"
            style={{ color: "var(--lp-ink)" }}
          >
            <ObraProLogo variante="logotipo" alto={26} />
            <span className="lp-dot" aria-hidden="true" />
          </Link>

          {/* Escritorio */}
          <nav aria-label="Secciones" className="hidden lg:flex items-center">
            {ENLACES_BARRA.map((e) => (
              <a
                key={e.id}
                href={`#${e.id}`}
                className="lp-navlink"
                aria-current={activa === e.id ? "true" : undefined}
              >
                {e.label}
              </a>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-2">
            <Link href="/portal/login" className="lp-navlink">
              Portal trabajadores
            </Link>
            <Link prefetch={false} href="/login" className="lp-navlink">
              Ingresar
            </Link>
            <Link
              prefetch={false}
              href="/login?tab=register"
              className="lp-btn lp-btn--primary ml-2"
            >
              Crear cuenta gratis
            </Link>
            <div className="ml-2 pl-3 flex items-center border-l border-[var(--lp-line)]">
              <ThemeToggle size="sm" />
            </div>
          </div>

          {/* Móvil y tablet */}
          <div className="lg:hidden flex items-center gap-2">
            <ThemeToggle size="sm" />
            <button
              ref={botonMenu}
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center"
              style={{
                border: "1px solid var(--lp-line)",
                color: "var(--lp-ink)",
              }}
              aria-label="Abrir menú"
              aria-expanded={abierto}
              aria-controls="menu-lateral"
              onClick={() => setAbierto(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Fuera del <header> (sticky crea su propio contexto de apilamiento) y por
          encima del aviso de cookies (z-200) para que ningún botón quede tapado. */}
      <AnimatePresence>
        {abierto && (
          <>
            <motion.div
              key="fondo"
              className="fixed inset-0 z-[210] lg:hidden"
              style={{ background: "rgba(10,10,10,0.6)" }}
              initial={reducir ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={cerrar}
              aria-hidden="true"
            />
            <motion.div
              key="panel"
              id="menu-lateral"
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label="Menú de navegación"
              className="fixed right-0 top-0 bottom-0 z-[211] flex w-[min(20rem,88vw)] flex-col lg:hidden"
              style={{
                background: "var(--lp-bg)",
                borderLeft: "1px solid var(--lp-line)",
                overflowY: "auto",
              }}
              initial={reducir ? false : { x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              <div
                className="flex h-16 shrink-0 items-center justify-between px-4"
                style={{ borderBottom: "1px solid var(--lp-line)" }}
              >
                <div className="flex items-center gap-3">
                  <span className="lp-label">Menú</span>
                  <ThemeToggle size="sm" />
                </div>
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center"
                  style={{
                    border: "1px solid var(--lp-line)",
                    color: "var(--lp-ink)",
                  }}
                  aria-label="Cerrar menú"
                  onClick={cerrar}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Secciones" className="flex flex-col px-4 py-2">
                {ENLACES.map((e) => (
                  <a
                    key={e.id}
                    href={`#${e.id}`}
                    onClick={() => setAbierto(false)}
                    className="flex min-h-12 items-center text-[1rem] font-medium"
                    style={{
                      color: "var(--lp-ink)",
                      borderBottom: "1px solid var(--lp-line)",
                      boxShadow:
                        activa === e.id
                          ? "inset 3px 0 0 var(--lp-accent)"
                          : "none",
                      paddingLeft: activa === e.id ? "0.75rem" : 0,
                    }}
                    aria-current={activa === e.id ? "true" : undefined}
                  >
                    {e.label}
                  </a>
                ))}
              </nav>

              <div className="mt-auto flex flex-col gap-3 p-4">
                <Link
                  href="/portal/login"
                  className="lp-btn lp-btn--secondary w-full"
                  onClick={() => setAbierto(false)}
                >
                  Portal trabajadores
                </Link>
                <Link prefetch={false}
                  href="/login"
                  className="lp-btn lp-btn--secondary w-full"
                  onClick={() => setAbierto(false)}
                >
                  Ingresar
                </Link>
                <Link
                  prefetch={false}
                  href="/login?tab=register"
                  className="lp-btn lp-btn--primary w-full"
                  onClick={() => setAbierto(false)}
                >
                  Crear cuenta gratis
                </Link>
                <button
                  type="button"
                  className="lp-btn lp-btn--secondary w-full"
                  onClick={() => {
                    setAbierto(false);
                    abrirDemo("nav");
                  }}
                >
                  Agenda una demo
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

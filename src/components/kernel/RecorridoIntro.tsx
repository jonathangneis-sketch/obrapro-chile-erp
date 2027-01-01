"use client";

/**
 * Recorrido de introducción del panel.
 *
 * - Arranca solo en la primera visita de cada usuario (por versión del
 *   recorrido); no arranca solo en navegadores automatizados.
 * - Se puede repetir desde el menú de la cuenta (`BotonRecorridoIntro`) o
 *   con `lanzarRecorridoIntro()` desde cualquier parte.
 * - Resalta elementos reales del shell marcados con `data-recorrido`; si un
 *   elemento no está visible (por ejemplo en el celular), el paso se omite o
 *   se muestra centrado, según `PASOS_RECORRIDO`.
 * - Accesible: diálogo modal, foco atrapado, Esc omite, flechas navegan y
 *   respeta «reducir movimiento».
 *
 * La lógica (cuándo arrancar, dónde dibujar la tarjeta) está en
 * `src/lib/recorrido/logica.ts`, con pruebas; aquí solo se mide el DOM y se
 * dibuja.
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Compass } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  PASOS_RECORRIDO,
  VERSION_RECORRIDO,
  type PasoRecorrido,
} from "@/lib/recorrido/pasos";
import {
  calcularPosicion,
  conHolgura,
  recortarAVista,
  SELECTOR_BLOQUEA_RECORRIDO,
  debeIniciarAutomaticamente,
  siguienteDisponible,
  type Rect,
  type ResultadoRecorrido,
  type Tamano,
} from "@/lib/recorrido/logica";
import {
  recorridoService,
  type RecorridoService,
} from "@/lib/recorrido/recorridoService";

export const EVENTO_RECORRIDO_INTRO = "obrapro:recorrido-intro";

/** Abre el recorrido desde cualquier parte de la aplicación. */
export function lanzarRecorridoIntro(): void {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(EVENTO_RECORRIDO_INTRO));
}

/** Espera tras la carga del panel antes de arrancar solo, para que el shell ya esté dibujado. */
const ESPERA_INICIO_MS = 900;
const TARJETA_POR_DEFECTO: Tamano = { ancho: 360, alto: 230 };
const MARGEN = 16;

function elementoVisible(
  selectores: readonly string[] | undefined,
): HTMLElement | null {
  if (!selectores || typeof document === "undefined") return null;
  for (const s of selectores) {
    const el = document.querySelector<HTMLElement>(s);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    const estilo = window.getComputedStyle(el);
    const visible =
      r.width > 0 &&
      r.height > 0 &&
      estilo.visibility !== "hidden" &&
      estilo.display !== "none" &&
      // El menú lateral móvil queda fuera de la pantalla (translate -100 %).
      r.right > 0 &&
      r.left < window.innerWidth &&
      r.bottom > 0 &&
      r.top < window.innerHeight + r.height;
    if (visible) return el;
  }
  return null;
}

function pasoDisponible(paso: PasoRecorrido): boolean {
  if (!paso.objetivo || paso.siNoEsta === "centrar") return true;
  return elementoVisible(paso.objetivo) !== null;
}

const aRect = (r: DOMRect): Rect => ({
  top: r.top,
  left: r.left,
  width: r.width,
  height: r.height,
});

const FOCO =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props {
  /** Inyectable para pruebas. */
  servicio?: RecorridoService;
}

export default function RecorridoIntro({ servicio = recorridoService }: Props) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const reducirMovimiento = useReducedMotion();
  const idTitulo = useId();
  const idTexto = useId();

  const [activo, setActivo] = useState(false);
  const [indice, setIndice] = useState(0);
  const [disponibles, setDisponibles] = useState<number[]>([]);
  const [rect, setRect] = useState<Rect | null>(null);
  const [vista, setVista] = useState<Tamano>({ ancho: 1280, alto: 800 });
  const [tarjeta, setTarjeta] = useState<Tamano>(TARJETA_POR_DEFECTO);

  const [nodoTarjeta, setNodoTarjeta] = useState<HTMLDivElement | null>(null);
  const refPrincipal = useRef<HTMLButtonElement>(null);
  const focoPrevio = useRef<HTMLElement | null>(null);

  const paso = PASOS_RECORRIDO[indice];

  const iniciar = useCallback(() => {
    const visibles = PASOS_RECORRIDO.map((_, i) => i).filter((i) =>
      pasoDisponible(PASOS_RECORRIDO[i]),
    );
    if (visibles.length === 0) return;
    focoPrevio.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setDisponibles(visibles);
    setIndice(visibles[0]);
    setActivo(true);
  }, []);

  const terminar = useCallback(
    (resultado: ResultadoRecorrido) => {
      setActivo(false);
      focoPrevio.current?.focus?.();
      if (uid) {
        void servicio.guardar(uid, {
          version: VERSION_RECORRIDO,
          resultado,
          fecha: new Date().toISOString(),
        });
      }
    },
    [servicio, uid],
  );

  const mover = useCallback(
    (direccion: 1 | -1) => {
      const siguiente = siguienteDisponible(
        indice,
        direccion,
        PASOS_RECORRIDO.length,
        (i) => disponibles.includes(i),
      );
      if (siguiente === null) {
        if (direccion === 1) terminar("completado");
        return;
      }
      setIndice(siguiente);
    },
    [disponibles, indice, terminar],
  );

  // Arranque automático en la primera visita.
  useEffect(() => {
    if (!uid) return;
    let cancelado = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    // Espera a que se cierre lo que tapa el shell (aviso de cookies) antes de arrancar.
    const intentar = () => {
      if (cancelado) return;
      if (document.querySelector(SELECTOR_BLOQUEA_RECORRIDO)) {
        temporizador = setTimeout(intentar, ESPERA_INICIO_MS);
        return;
      }
      iniciar();
    };
    void servicio.cargar(uid).then((estado) => {
      if (cancelado) return;
      const navegadorAutomatizado =
        typeof navigator !== "undefined" && navigator.webdriver === true;
      if (
        debeIniciarAutomaticamente(estado, {
          version: VERSION_RECORRIDO,
          navegadorAutomatizado,
        })
      ) {
        temporizador = setTimeout(intentar, ESPERA_INICIO_MS);
      }
    });
    return () => {
      cancelado = true;
      if (temporizador) clearTimeout(temporizador);
    };
  }, [uid, servicio, iniciar]);

  // Relanzar desde el menú de la cuenta u otra parte.
  useEffect(() => {
    const alLanzar = () => iniciar();
    window.addEventListener(EVENTO_RECORRIDO_INTRO, alLanzar);
    return () => window.removeEventListener(EVENTO_RECORRIDO_INTRO, alLanzar);
  }, [iniciar]);

  // Medir el objetivo del paso y seguirlo si la página se mueve o cambia de tamaño.
  useLayoutEffect(() => {
    if (!activo || !paso) return;
    const el = elementoVisible(paso.objetivo);
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest" });

    let cuadro = 0;
    const medir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const v = { ancho: window.innerWidth, alto: window.innerHeight };
        setVista(v);
        const actual = elementoVisible(paso.objetivo);
        setRect(
          actual
            ? recortarAVista(
                conHolgura(aRect(actual.getBoundingClientRect())),
                v,
              )
            : null,
        );
      });
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    const observador =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(medir)
        : null;
    if (el) observador?.observe(el);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
      observador?.disconnect();
    };
  }, [activo, paso]);

  // Tamaño real de la tarjeta, para ubicarla sin que se salga de la pantalla.
  // ResizeObserver avisa apenas empieza a observar, así que no hace falta medir a mano.
  useEffect(() => {
    if (!nodoTarjeta || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      if (width <= 0 || height <= 0) return;
      setTarjeta((previo) =>
        Math.abs(previo.ancho - width) > 1 || Math.abs(previo.alto - height) > 1
          ? { ancho: width, alto: height }
          : previo,
      );
    });
    observador.observe(nodoTarjeta);
    return () => observador.disconnect();
  }, [nodoTarjeta]);

  // Foco en el botón principal en cada paso.
  useEffect(() => {
    if (activo) refPrincipal.current?.focus();
  }, [activo, indice]);

  // Teclado: Esc omite, flechas navegan.
  useEffect(() => {
    if (!activo) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        terminar("omitido");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        mover(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        mover(-1);
      }
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, [activo, mover, terminar]);

  // Foco atrapado dentro de la tarjeta.
  const atraparFoco = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !nodoTarjeta) return;
    const focos = Array.from(nodoTarjeta.querySelectorAll<HTMLElement>(FOCO));
    if (focos.length === 0) return;
    const primero = focos[0];
    const ultimo = focos[focos.length - 1];
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  };

  if (!activo || !paso || typeof document === "undefined") return null;

  const posicionEnLista = disponibles.indexOf(indice);
  const total = disponibles.length;
  const esUltimo = posicionEnLista === total - 1;
  const posicion = calcularPosicion(rect, vista, tarjeta, MARGEN);

  let estiloTarjeta: React.CSSProperties;
  if (posicion.modo === "hoja") {
    estiloTarjeta =
      posicion.borde === "arriba"
        ? {
            left: MARGEN,
            right: MARGEN,
            top: `calc(${MARGEN}px + env(safe-area-inset-top))`,
          }
        : {
            left: MARGEN,
            right: MARGEN,
            bottom: `calc(${MARGEN}px + env(safe-area-inset-bottom))`,
          };
  } else if (posicion.modo === "flotante") {
    estiloTarjeta = {
      top: posicion.top,
      left: posicion.left,
      width: TARJETA_POR_DEFECTO.ancho,
    };
  } else {
    estiloTarjeta = {
      top: Math.max(MARGEN, (vista.alto - tarjeta.alto) / 2),
      left: Math.max(
        MARGEN,
        (vista.ancho -
          Math.min(TARJETA_POR_DEFECTO.ancho, vista.ancho - 2 * MARGEN)) /
          2,
      ),
      width: Math.min(TARJETA_POR_DEFECTO.ancho, vista.ancho - 2 * MARGEN),
    };
  }

  const velo = "color-mix(in srgb, var(--ink) 55%, transparent)";
  const transicion = { duration: reducirMovimiento ? 0 : 0.175 };
  const desplazamiento = reducirMovimiento ? 0 : 6;

  return createPortal(
    <div className="fixed inset-0 z-[1100]" data-testid="recorrido-intro">
      {/* Capa que bloquea la página mientras dura el recorrido. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={rect ? undefined : { background: velo }}
      />
      {rect && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute"
          initial={false}
          animate={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
          transition={transicion}
          style={{
            boxShadow: `0 0 0 9999px ${velo}`,
            outline: "2px solid var(--primary)",
          }}
        />
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={paso.id}
          ref={setNodoTarjeta}
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitulo}
          aria-describedby={idTexto}
          onKeyDown={atraparFoco}
          initial={{ opacity: 0, y: desplazamiento }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -desplazamiento }}
          transition={transicion}
          className="absolute"
          style={estiloTarjeta}
        >
          <B2BPanel relleno="normal" marcas className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <span className="font-mono text-caption font-bold tracking-widest text-[var(--primary)]">
                {String(posicionEnLista + 1).padStart(2, "0")} /{" "}
                {String(total).padStart(2, "0")}
              </span>
              <button
                type="button"
                onClick={() => terminar("omitido")}
                className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Omitir
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <h2
                id={idTitulo}
                className="font-sora text-cuerpo font-semibold leading-snug text-[var(--text-primary)]"
              >
                {paso.titulo}
              </h2>
              <p
                id={idTexto}
                className="text-caption leading-relaxed text-[var(--text-secondary)]"
              >
                {paso.texto}
              </p>
            </div>

            <div className="flex gap-2" aria-hidden>
              {disponibles.map((i, n) => (
                <span
                  key={i}
                  className="h-[3px] flex-1"
                  style={{
                    background:
                      n <= posicionEnLista
                        ? "var(--primary)"
                        : "var(--border-default)",
                  }}
                />
              ))}
            </div>

            <div className="flex items-center justify-end gap-2">
              {posicionEnLista > 0 && (
                <B2BButton
                  type="button"
                  variant="outline"
                  onClick={() => mover(-1)}
                >
                  Anterior
                </B2BButton>
              )}
              <B2BButton
                ref={refPrincipal}
                type="button"
                onClick={() => mover(1)}
              >
                {esUltimo ? "Empezar" : "Siguiente"}
              </B2BButton>
            </div>
          </B2BPanel>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}

/** Entrada del menú de la cuenta para repetir el recorrido. */
export function BotonRecorridoIntro({ onAbrir }: { onAbrir?: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        onAbrir?.();
        // Deja cerrar el menú antes de medir el shell.
        setTimeout(lanzarRecorridoIntro, 150);
      }}
      className="flex w-full items-center gap-2 px-4 py-2 text-left text-caption text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
    >
      <Compass size={14} />
      <span>Recorrido de introducción</span>
    </button>
  );
}

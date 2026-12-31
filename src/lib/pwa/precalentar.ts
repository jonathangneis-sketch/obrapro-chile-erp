/**
 * Pide al service worker que guarde de antemano las pantallas de uso diario
 * en obra, para que abran aunque se corte la señal antes de visitarlas.
 *
 * Ver «v3» al inicio de `public/sw.js`. Reglas para no molestar:
 *   · Solo con señal, sin «ahorro de datos» y no en 2G.
 *   · Una vez por sesión del navegador y por lista de rutas.
 *   · Espera a que la pantalla actual termine de cargar (idle) para no
 *     competir con ella.
 */

import { getActiveProject } from "@/lib/utils/storage";
import { versionDelCliente } from "@/lib/pwa/versionApp";

interface ConexionNavegador {
  saveData?: boolean;
  effectiveType?: string;
}

/** Pantallas del panel que se usan todos los días en obra. */
export function rutasDeUsoDiario(proyectoId?: string | null): string[] {
  const rutas = ["/dashboard", "/dashboard/proyectos"];
  if (proyectoId && /^[A-Za-z0-9_-]{1,128}$/.test(proyectoId)) {
    const base = `/dashboard/proyectos/${proyectoId}`;
    rutas.push(`${base}/resumen`, `${base}/ejecucion/parte-diario`, `${base}/calidad`, `${base}/sso`);
  }
  return rutas;
}

/** ¿Conviene gastar datos ahora? */
export function conexionPermitePrecalentar(nav: Navigator | undefined = globalThis.navigator): boolean {
  if (!nav || nav.onLine === false) return false;
  const conexion = (nav as Navigator & { connection?: ConexionNavegador }).connection;
  if (conexion?.saveData) return false;
  if (conexion?.effectiveType && /(^|-)2g$/.test(conexion.effectiveType)) return false;
  return true;
}

const PREFIJO_MARCA = "obrapro:precalentado:";

export async function precalentarPantallas(rutas: string[]): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
  if (!conexionPermitePrecalentar()) return false;
  // Con la versión en la marca, tras publicar otra se vuelven a guardar las
  // pantallas (el service worker nuevo borró las de la versión anterior).
  const marca = PREFIJO_MARCA + (versionDelCliente() ?? "") + ":" + rutas.join("|");
  try {
    if (sessionStorage.getItem(marca)) return false;
  } catch {
    /* sin sessionStorage: se intenta igual */
  }
  try {
    const registro = await navigator.serviceWorker.ready;
    const sw = registro.active;
    if (!sw) return false;
    sw.postMessage({ type: "OBRAPRO_PRECALENTAR", rutas });
    try {
      sessionStorage.setItem(marca, "1");
    } catch {
      /* no importa */
    }
    return true;
  } catch {
    return false;
  }
}

/** Programa el precalentado para cuando el navegador esté desocupado. */
export function programarPrecalentado(): () => void {
  if (typeof window === "undefined") return () => undefined;
  const correr = () => {
    void precalentarPantallas(rutasDeUsoDiario(getActiveProject()?.id));
  };
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  // Primero se deja terminar la carga de la pantalla actual.
  const plazo = window.setTimeout(() => {
    if (w.requestIdleCallback) w.requestIdleCallback(correr, { timeout: 10_000 });
    else correr();
  }, 4000);
  return () => window.clearTimeout(plazo);
}

// @vitest-environment jsdom
/**
 * Que la pestaña cargue sola la versión publicada sin cortar lo que el usuario
 * está haciendo (`lib/pwa/versionApp.ts`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CADA_MS,
  GRACIA_APERTURA_MS,
  crearVigilante,
  esVersionNueva,
  hrefParaCargaCompleta,
  leerVersionPublicada,
  type EntornoVigilante,
} from "@/lib/pwa/versionApp";

const VIEJA = "aaaaaaa1111111";
const NUEVA = "bbbbbbb2222222";
const ORIGEN = "https://app.obrapro.cl";

function ventanaFalsa(onLine = true) {
  return {
    navigator: { onLine },
    location: { origin: ORIGEN, assign: vi.fn(), reload: vi.fn() },
  } as unknown as Window & { location: { assign: ReturnType<typeof vi.fn>; reload: ReturnType<typeof vi.fn> } };
}

function entorno(parcial: Partial<EntornoVigilante> & { ventana?: Window }): EntornoVigilante {
  let t = 0;
  return {
    versionPropia: VIEJA,
    leer: async () => NUEVA,
    renovarServiceWorker: vi.fn(),
    ahora: () => t++,
    documento: document,
    ventana: ventanaFalsa(),
    hayCambiosSinEnviar: () => false,
    ...parcial,
  };
}

function clicEn(href: string, extra: Partial<MouseEventInit> = {}, atributos: Record<string, string> = {}) {
  const a = document.createElement("a");
  a.setAttribute("href", href);
  for (const [k, v] of Object.entries(atributos)) a.setAttribute(k, v);
  const span = document.createElement("span");
  a.appendChild(span);
  document.body.appendChild(a);
  const evento = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...extra });
  span.dispatchEvent(evento);
  a.remove();
  return evento;
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  // Que ningún clic de prueba intente navegar de verdad en jsdom.
  document.addEventListener("click", (e) => e.preventDefault());
});
afterEach(() => {
  vi.useRealTimers();
  (document.activeElement as HTMLElement | null)?.blur?.();
});

describe("esVersionNueva", () => {
  it("solo con dos commits válidos y distintos", () => {
    expect(esVersionNueva(VIEJA, NUEVA)).toBe(true);
    expect(esVersionNueva(VIEJA, VIEJA)).toBe(false);
    expect(esVersionNueva(null, NUEVA)).toBe(false);
    expect(esVersionNueva(VIEJA, "<script>")).toBe(false);
  });
});

describe("leerVersionPublicada", () => {
  it("lee la versión sin caché", async () => {
    const pedir = vi.fn(async () => new Response(JSON.stringify({ version: NUEVA })));
    expect(await leerVersionPublicada(pedir as unknown as typeof fetch)).toBe(NUEVA);
    expect(pedir).toHaveBeenCalledWith("/api/version", expect.objectContaining({ cache: "no-store" }));
  });

  it("sin red, con error o con un valor raro responde null", async () => {
    const caida = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await leerVersionPublicada(caida as unknown as typeof fetch)).toBeNull();
    const error = vi.fn(async () => new Response("x", { status: 500 }));
    expect(await leerVersionPublicada(error as unknown as typeof fetch)).toBeNull();
    const rara = vi.fn(async () => new Response(JSON.stringify({ version: "../../x" })));
    expect(await leerVersionPublicada(rara as unknown as typeof fetch)).toBeNull();
  });
});

describe("hrefParaCargaCompleta", () => {
  const ev = (target: Element, extra: Partial<MouseEvent> = {}) =>
    ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false, target, ...extra }) as MouseEvent;
  const enlace = (href: string, attrs: Record<string, string> = {}) => {
    const a = document.createElement("a");
    a.setAttribute("href", href);
    for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
    return a;
  };

  it("enlace interno: sí", () => {
    expect(hrefParaCargaCompleta(ev(enlace("/dashboard/rrhh")), ORIGEN)).toBe(`${ORIGEN}/dashboard/rrhh`);
  });

  it("otro sitio, pestaña nueva, descarga, ancla, API o con tecla: no", () => {
    expect(hrefParaCargaCompleta(ev(enlace("https://otro.cl/x")), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("/a", { target: "_blank" })), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("/a", { download: "" })), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("#seccion")), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("/api/x")), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("javascript:alert(1)")), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("/a"), { ctrlKey: true }), ORIGEN)).toBeNull();
    expect(hrefParaCargaCompleta(ev(enlace("/a"), { button: 1 }), ORIGEN)).toBeNull();
  });
});

describe("crearVigilante", () => {
  it("recién abierta y sin campo con foco: recarga al tiro", async () => {
    const ventana = ventanaFalsa();
    const v = crearVigilante(entorno({ ventana }));
    await v.revisar();
    expect(ventana.location.reload).toHaveBeenCalledTimes(1);
    v.detener();
  });

  it("siempre deja el service worker en la versión publicada", async () => {
    const renovar = vi.fn();
    const v = crearVigilante(entorno({ renovarServiceWorker: renovar, leer: async () => VIEJA }));
    await v.revisar();
    expect(renovar).toHaveBeenCalledWith(VIEJA);
    v.detener();
  });

  it("misma versión: no hace nada más", async () => {
    const ventana = ventanaFalsa();
    const v = crearVigilante(entorno({ ventana, leer: async () => VIEJA }));
    await v.revisar();
    expect(v.hayVersionNueva()).toBe(false);
    expect(ventana.location.reload).not.toHaveBeenCalled();
    v.detener();
  });

  it("con alguien escribiendo: no recarga, y el siguiente enlace hace carga completa", async () => {
    const ventana = ventanaFalsa();
    const campo = document.createElement("input");
    document.body.appendChild(campo);
    campo.focus();
    const v = crearVigilante(entorno({ ventana }));
    await v.revisar();
    expect(ventana.location.reload).not.toHaveBeenCalled();
    expect(v.hayVersionNueva()).toBe(true);

    clicEn("/dashboard/proyectos");
    expect(ventana.location.assign).toHaveBeenCalledWith(`${ORIGEN}/dashboard/proyectos`);
    campo.remove();
    v.detener();
  });

  it("pasada la gracia de apertura: espera el siguiente clic, no recarga", async () => {
    const ventana = ventanaFalsa();
    let t = 0;
    const v = crearVigilante(entorno({ ventana, ahora: () => t }));
    t = GRACIA_APERTURA_MS + 1;
    await v.revisar();
    expect(ventana.location.reload).not.toHaveBeenCalled();
    clicEn("/dashboard");
    expect(ventana.location.assign).toHaveBeenCalledTimes(1);
    v.detener();
  });

  it("con cambios sin enviar o sin señal: ni recarga ni carga completa", async () => {
    for (const parcial of [
      { hayCambiosSinEnviar: () => true, ventana: ventanaFalsa() },
      { ventana: ventanaFalsa(false) },
    ]) {
      const v = crearVigilante(entorno(parcial));
      await v.revisar();
      clicEn("/dashboard");
      const w = parcial.ventana;
      expect(w.location.reload).not.toHaveBeenCalled();
      expect(w.location.assign).not.toHaveBeenCalled();
      v.detener();
    }
  });

  it("sin versión propia: la primera respuesta es la referencia y detecta el despliegue siguiente", async () => {
    const ventana = ventanaFalsa();
    let publicada = VIEJA;
    let t = 0;
    const v = crearVigilante(entorno({ ventana, versionPropia: null, leer: async () => publicada, ahora: () => t }));
    await v.revisar();
    expect(v.hayVersionNueva()).toBe(false);
    publicada = NUEVA;
    t = GRACIA_APERTURA_MS + 1;
    await v.revisar();
    expect(v.hayVersionNueva()).toBe(true);
    v.detener();
  });

  it("pregunta cada CADA_MS y no pregunta con la pestaña oculta", async () => {
    const leer = vi.fn(async () => VIEJA);
    const v = crearVigilante(entorno({ leer }));
    await vi.advanceTimersByTimeAsync(CADA_MS);
    expect(leer).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await vi.advanceTimersByTimeAsync(CADA_MS);
    expect(leer).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
    expect(leer).toHaveBeenCalledTimes(2);
    v.detener();
  });

  it("detener quita la intercepción de enlaces", async () => {
    const ventana = ventanaFalsa();
    let t = 0;
    const v = crearVigilante(entorno({ ventana, ahora: () => t }));
    t = GRACIA_APERTURA_MS + 1;
    await v.revisar();
    v.detener();
    clicEn("/dashboard");
    expect(ventana.location.assign).not.toHaveBeenCalled();
  });
});

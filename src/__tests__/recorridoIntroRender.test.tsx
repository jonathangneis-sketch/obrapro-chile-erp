// @vitest-environment jsdom
/**
 * Recorrido de introducción en el navegador (jsdom): arranque en la primera
 * visita, navegación, Esc, cierre, relanzar y uso con un elemento real.
 */
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EstadoRecorrido } from "@/lib/recorrido/logica";
import type { RecorridoService } from "@/lib/recorrido/recorridoService";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { uid: "u1" } }),
}));

import RecorridoIntro, {
  BotonRecorridoIntro,
  lanzarRecorridoIntro,
} from "@/components/kernel/RecorridoIntro";
import { VERSION_RECORRIDO } from "@/lib/recorrido/pasos";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function servicioFalso(inicial: EstadoRecorrido | null = null) {
  const guardar = vi.fn<(a: string, b: EstadoRecorrido) => Promise<void>>(
    async () => {},
  );
  const servicio: RecorridoService = {
    cargar: vi.fn<(a: string) => Promise<EstadoRecorrido | null>>(
      async () => inicial,
    ),
    guardar,
  };
  return { servicio, guardar };
}

async function esperar(cond: () => boolean, ms = 3000) {
  const fin = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > fin) throw new Error("tiempo de espera agotado");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 25));
    });
  }
}

const dialogo = () => document.querySelector<HTMLElement>('[role="dialog"]');
const textoDialogo = () => dialogo()?.textContent ?? "";
const boton = (texto: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (b) => b.textContent?.trim() === texto,
  );
const clic = async (texto: string) => {
  const b = boton(texto);
  if (!b) throw new Error(`no hay botón «${texto}»`);
  await act(async () => b.click());
};

let raiz: Root;
let contenedor: HTMLDivElement;

beforeEach(() => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce"),
    media: q,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(navigator, "webdriver", {
    configurable: true,
    get: () => false,
  });
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  document.body.innerHTML = "";
});

describe("RecorridoIntro", () => {
  it("arranca solo en la primera visita y se recorre hasta «Empezar»", async () => {
    const { servicio, guardar } = servicioFalso(null);
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await esperar(() => dialogo() !== null);

    // En jsdom nada tiene tamaño: solo quedan los pasos que se muestran centrados.
    expect(textoDialogo()).toContain("Bienvenido a ObraPro");
    expect(textoDialogo()).toContain("01 / 03");
    expect(dialogo()?.getAttribute("aria-modal")).toBe("true");
    expect(boton("Anterior")).toBeUndefined();

    await clic("Siguiente");
    await esperar(() => textoDialogo().includes("Todo vive en un proyecto"));
    await clic("Anterior");
    await esperar(() => textoDialogo().includes("Bienvenido a ObraPro"));
    await clic("Siguiente");
    await esperar(() => textoDialogo().includes("Todo vive en un proyecto"));
    await clic("Siguiente");
    await esperar(() => textoDialogo().includes("Listo para empezar"));

    await clic("Empezar");
    await esperar(() => dialogo() === null);
    expect(guardar).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({
        version: VERSION_RECORRIDO,
        resultado: "completado",
      }),
    );
  });

  it("Esc lo omite y lo deja guardado como omitido", async () => {
    const { servicio, guardar } = servicioFalso(null);
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await esperar(() => dialogo() !== null);
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    await esperar(() => dialogo() === null);
    expect(guardar).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ resultado: "omitido" }),
    );
  });

  it("no arranca solo si ya lo vio en esta versión, pero se puede relanzar", async () => {
    const { servicio } = servicioFalso({
      version: VERSION_RECORRIDO,
      resultado: "completado",
      fecha: "2026-10-24",
    });
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(dialogo()).toBeNull();

    await act(async () => lanzarRecorridoIntro());
    await esperar(() => dialogo() !== null);
    expect(textoDialogo()).toContain("Bienvenido a ObraPro");
  });

  it("espera a que se cierre el aviso de cookies antes de arrancar solo", async () => {
    const aviso = document.createElement("div");
    aviso.setAttribute("data-bloquea-recorrido", "");
    document.body.appendChild(aviso);
    const { servicio } = servicioFalso(null);
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1300));
    });
    expect(dialogo()).toBeNull();
    aviso.remove();
    await esperar(() => dialogo() !== null, 4000);
  });

  it("no arranca solo en un navegador automatizado", async () => {
    Object.defineProperty(navigator, "webdriver", {
      configurable: true,
      get: () => true,
    });
    const { servicio } = servicioFalso(null);
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(dialogo()).toBeNull();
  });

  it("resalta un elemento real del shell cuando está visible", async () => {
    const buscador = document.createElement("button");
    buscador.setAttribute("data-recorrido", "buscador");
    buscador.getBoundingClientRect = () =>
      ({
        top: 10,
        left: 400,
        width: 300,
        height: 40,
        right: 700,
        bottom: 50,
        x: 400,
        y: 10,
        toJSON: () => ({}),
      }) as DOMRect;
    buscador.scrollIntoView = () => {};
    document.body.appendChild(buscador);

    const { servicio } = servicioFalso(null);
    await act(async () => raiz.render(<RecorridoIntro servicio={servicio} />));
    await esperar(() => dialogo() !== null);
    expect(textoDialogo()).toContain("01 / 04");

    await clic("Siguiente");
    await clic("Siguiente");
    await esperar(() => textoDialogo().includes("Buscador"));
    // Se dibuja el marco de resalte (además de la tarjeta).
    await esperar(
      () =>
        document.querySelector(
          '[data-testid="recorrido-intro"] .pointer-events-none',
        ) !== null,
    );
  });

  it("la entrada del menú de la cuenta lo relanza", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const escucha = vi.fn();
    window.addEventListener("obrapro:recorrido-intro", escucha);
    const alAbrir = vi.fn();
    await act(async () =>
      raiz.render(<BotonRecorridoIntro onAbrir={alAbrir} />),
    );
    await clic("Recorrido de introducción");
    expect(alAbrir).toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(escucha).toHaveBeenCalledTimes(1);
    window.removeEventListener("obrapro:recorrido-intro", escucha);
    vi.useRealTimers();
  });
});

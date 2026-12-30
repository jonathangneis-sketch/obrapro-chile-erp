// @vitest-environment jsdom
/**
 * Aviso de conexión (30-dic-2026): sin señal se informa sin alarma y sin mover
 * la pantalla; con señal y nada pendiente no aparece nada; lo que el servidor
 * rechaza queda a la vista hasta cerrarlo.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/pwa/precalentar", () => ({ programarPrecalentado: () => () => undefined }));

import { AvisoConexion } from "@/components/kernel/AvisoConexion";
import { __reiniciarCambios, guardarSinColgarse } from "@/lib/offline/cambiosPendientes";

let contenedor: HTMLDivElement;
let raiz: Root;

function pintar(props: { enLinea: boolean; enCola: number; sincronizados: number | null }) {
  act(() => raiz.render(createElement(AvisoConexion, props)));
}

describe("AvisoConexion", () => {
  beforeEach(() => {
    __reiniciarCambios();
    contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    contenedor.remove();
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
  });

  it("con señal y sin pendientes no muestra nada", () => {
    pintar({ enLinea: true, enCola: 0, sincronizados: null });
    expect(contenedor.textContent).toBe("");
  });

  it("sin señal dice que lo guardado queda en el equipo, con la cuenta de pendientes", () => {
    pintar({ enLinea: false, enCola: 0, sincronizados: null });
    expect(contenedor.textContent).toContain("Sin conexión · lo que guardes queda en este equipo");
    pintar({ enLinea: false, enCola: 3, sincronizados: null });
    expect(contenedor.textContent).toContain("Sin conexión · 3 cambios guardados en este equipo");
  });

  it("suma las escrituras de Firestore que siguen sin confirmar", async () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    await act(async () => {
      await guardarSinColgarse(new Promise(() => undefined), "Checklist");
    });
    pintar({ enLinea: false, enCola: 1, sincronizados: null });
    expect(contenedor.textContent).toContain("2 cambios guardados");
  });

  it("al volver la señal informa lo enviado", () => {
    pintar({ enLinea: true, enCola: 0, sincronizados: 1 });
    expect(contenedor.textContent).toContain("1 cambio enviado");
  });

  it("un rechazo del servidor queda a la vista hasta cerrarlo", async () => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    let rechazar!: (e: unknown) => void;
    const escritura = new Promise<void>((_, rej) => (rechazar = rej));
    await act(async () => {
      await guardarSinColgarse(escritura, "El checklist", () => "Sin permiso para esta obra.");
    });
    pintar({ enLinea: true, enCola: 0, sincronizados: null });
    await act(async () => {
      rechazar(new Error("permission-denied"));
      await escritura.catch(() => undefined);
    });
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toContain(
      "El checklist no se envió. Sin permiso para esta obra.",
    );
    const cerrar = contenedor.querySelector('button[aria-label="Cerrar aviso"]') as HTMLButtonElement;
    act(() => cerrar.click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toBe("");
  });
});

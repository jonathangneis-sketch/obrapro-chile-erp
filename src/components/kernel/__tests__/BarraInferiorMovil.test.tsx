// @vitest-environment jsdom
/**
 * Regresión (auditoría de inconsistencias, 24-dic-2026): bajo 1024 px el botón
 * de la campana y el del buscador de la barra superior están ocultos, y la
 * barra inferior móvil solo traía Inicio, Proyectos y Menú. En celular y
 * tablet no había forma de abrir los avisos ni de buscar. La barra inferior
 * ahora emite los eventos que CommandCenter escucha.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  EVENTO_ABRIR_AVISOS,
  EVENTO_ABRIR_BUSQUEDA,
} from "@/components/kernel/eventosShell";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({ sinLeer: 0, puedeProyectos: true }));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: unknown; href: string }) =>
    createElement("a", { href }, children as never),
}));
vi.mock("@/contexts/NotificationContext", () => ({
  useNotifications: () => ({ unreadCount: h.sinLeer }),
}));

vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({
    canAccess: (modulo: string) => modulo !== "proyectos" || h.puedeProyectos,
  }),
}));

import BarraInferiorMovil from "@/components/kernel/BarraInferiorMovil";

let contenedor: HTMLDivElement;
let raiz: Root;

function montar(onAbrirMenu: () => void = () => {}) {
  act(() => {
    raiz.render(createElement(BarraInferiorMovil, { onAbrirMenu }));
  });
}
const q = (id: string) =>
  contenedor.querySelector<HTMLElement>(`[data-testid="${id}"]`);

beforeEach(() => {
  h.sinLeer = 0;
  h.puedeProyectos = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});
afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe("BarraInferiorMovil", () => {
  it("el botón Avisos emite el evento que abre el panel de avisos", () => {
    const oyente = vi.fn();
    window.addEventListener(EVENTO_ABRIR_AVISOS, oyente);
    montar();
    act(() => q("nav-movil-avisos")!.click());
    window.removeEventListener(EVENTO_ABRIR_AVISOS, oyente);
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it("el botón Buscar emite el evento que abre el buscador", () => {
    const oyente = vi.fn();
    window.addEventListener(EVENTO_ABRIR_BUSQUEDA, oyente);
    montar();
    act(() => q("nav-movil-buscar")!.click());
    window.removeEventListener(EVENTO_ABRIR_BUSQUEDA, oyente);
    expect(oyente).toHaveBeenCalledTimes(1);
  });

  it("muestra el número de avisos sin leer y lo anuncia a lectores de pantalla", () => {
    h.sinLeer = 3;
    montar();
    expect(q("nav-movil-avisos-contador")?.textContent).toBe("3");
    expect(q("nav-movil-avisos")?.getAttribute("aria-label")).toBe(
      "Avisos, 3 sin leer",
    );
  });

  it("sin avisos pendientes no muestra contador; con más de 9 muestra 9+", () => {
    montar();
    expect(q("nav-movil-avisos-contador")).toBeNull();
    expect(q("nav-movil-avisos")?.getAttribute("aria-label")).toBe("Avisos");
    h.sinLeer = 25;
    montar();
    expect(q("nav-movil-avisos-contador")?.textContent).toBe("9+");
  });

  it("conserva Inicio, Proyectos y el botón Menú", () => {
    const abrir = vi.fn();
    montar(abrir);
    const hrefs = [...contenedor.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toEqual(["/dashboard", "/dashboard/proyectos"]);
    const menu = [...contenedor.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Menú"),
    )!;
    act(() => menu.click());
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("un rol sin acceso a Proyectos no ve ese botón (el guardián de rutas lo expulsaría)", () => {
    h.puedeProyectos = false;
    montar();
    const hrefs = [...contenedor.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toEqual(["/dashboard"]);
  });
});

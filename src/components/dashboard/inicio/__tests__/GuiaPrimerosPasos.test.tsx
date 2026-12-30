// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const permisos = vi.hoisted(() => ({
  puedeIrA: ((): boolean => true) as (href: string) => boolean,
}));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({ puedeIrA: (h: string) => permisos.puedeIrA(h) }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...r}>{children}</a>
  ),
}));

import { GuiaPrimerosPasos } from "../GuiaPrimerosPasos";
import type { EstadoPrimerosPasos } from "@/lib/domain/onboarding/primerosPasos";

const NUEVA: EstadoPrimerosPasos = {
  perfilEmpresaCompleto: false,
  tieneCorreoRrhh: false,
  cantidadObras: 0,
  obrasConPresupuesto: 0,
  cantidadTrabajadores: 0,
  cantidadMiembrosEquipo: 1,
};
const TODO_HECHO: EstadoPrimerosPasos = {
  perfilEmpresaCompleto: true,
  tieneCorreoRrhh: true,
  cantidadObras: 1,
  obrasConPresupuesto: 1,
  cantidadTrabajadores: 2,
  cantidadMiembrosEquipo: 3,
};

let raiz: Root | null = null;
let cont: HTMLDivElement;

function montar(estado: EstadoPrimerosPasos | null, org: string) {
  act(() => raiz!.render(<GuiaPrimerosPasos estado={estado} organizationId={org} />));
}
function enlaces(): string[] {
  return Array.from(cont.querySelectorAll("a")).map((a) => a.getAttribute("href") ?? "");
}

beforeEach(() => {
  window.localStorage.clear();
  permisos.puedeIrA = () => true;
  cont = document.createElement("div");
  document.body.appendChild(cont);
  raiz = createRoot(cont);
});
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = "";
});

describe("GuiaPrimerosPasos", () => {
  it("muestra 0 de 5 con enlace a cada paso para una empresa nueva, menos el bloqueado", () => {
    montar(NUEVA, "org-test-1");
    expect(cont.textContent).toContain("0 de 5");
    expect(enlaces()).toContain("/dashboard/proyectos/nuevo");
    // El presupuesto está bloqueado sin obra: no es un enlace.
    expect(enlaces()).not.toContain("/dashboard/proyectos");
    expect(cont.textContent).toContain("Primero crea una obra.");
  });

  it("no dibuja nada sin estado (lectura fallida) ni cuando todo está hecho", () => {
    montar(null, "org-test-2");
    expect(cont.innerHTML).toBe("");
    montar(TODO_HECHO, "org-test-2");
    expect(cont.innerHTML).toBe("");
  });

  it("oculta los pasos que el rol no puede abrir y recalcula el total", () => {
    permisos.puedeIrA = (h) => !h.startsWith("/dashboard/rrhh");
    montar(NUEVA, "org-test-3");
    expect(cont.textContent).toContain("0 de 4");
    expect(cont.textContent).not.toContain("Agrega a tus trabajadores");
  });

  it("«Ocultar guía» la esconde y queda guardado para esa empresa", () => {
    montar(NUEVA, "org-test-4");
    const boton = Array.from(cont.querySelectorAll("button")).find((b) =>
      /Ocultar guía/.test(b.textContent ?? ""),
    );
    expect(boton).toBeTruthy();
    act(() => boton!.click());
    expect(cont.innerHTML).toBe("");
    expect(window.localStorage.getItem("obrapro:guia-primeros-pasos:oculta:org-test-4")).toBe("1");
    // Otra empresa en el mismo navegador sí la ve.
    montar(NUEVA, "org-test-5");
    expect(cont.textContent).toContain("0 de 5");
  });
});

describe("GuiaPrimerosPasos · siguiente paso", () => {
  beforeEach(() => {
    window.localStorage.clear();
    permisos.puedeIrA = () => true;
    cont = document.createElement("div");
    document.body.appendChild(cont);
    raiz = createRoot(cont);
  });

  it("destaca crear la primera obra en una empresa nueva", () => {
    montar(NUEVA, "org-test-6");
    expect(cont.textContent).toContain("Siguiente paso");
    const boton = Array.from(cont.querySelectorAll("a")).find((a) => a.textContent?.includes("Crear obra"));
    expect(boton?.getAttribute("href")).toBe("/dashboard/proyectos/nuevo");
  });

  it("con obra creada, el siguiente paso es el presupuesto", () => {
    montar({ ...NUEVA, cantidadObras: 1 }, "org-test-7");
    const boton = Array.from(cont.querySelectorAll("a")).find((a) => a.textContent?.includes("Ir ahora"));
    expect(boton?.getAttribute("href")).toBe("/dashboard/proyectos");
  });

  it("el título va en su forma natural, sin rótulos en mayúsculas del estilo anterior", () => {
    montar(NUEVA, "org-test-8");
    expect(cont.innerHTML).not.toContain("uppercase");
  });
});

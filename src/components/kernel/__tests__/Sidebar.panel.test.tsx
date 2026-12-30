// @vitest-environment jsdom
/**
 * Panel lateral completo: destinos reales, coherencia con el guardián de rutas
 * para cada rol, y que ningún ícono quede muerto con el panel angosto (dentro
 * de una obra tocar una sección no hacía nada y no se podía cerrar sesión).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PERMISSIONS, ROLES_VALIDOS, rutaPermitida } from "@/lib/domain/rbac/permissions";
import { TODOS_LOS_ITEMS } from "@/config/navegacion";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  ruta: "/dashboard",
  rol: "SUPER_ADMIN",
  plan: "pro",
  escritorio: true,
  salir: vi.fn(),
  obra: null as null | { id: string; nombre: string; estado: string },
}));

vi.mock("next/link", () => ({
  default: ({ children, ...p }: Record<string, unknown>) => createElement("a", p, children as never),
}));
vi.mock("next/navigation", () => ({ usePathname: () => h.ruta }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { email: "a@b.cl" }, signOut: h.salir }),
}));
vi.mock("@/contexts/WorkspaceContext", () => ({
  useWorkspace: () => ({ workspaces: [], workspaceActivo: null, switchWorkspace: vi.fn() }),
}));
vi.mock("@/contexts/SubscriptionContext", () => ({
  usePlanCompartido: () => ({ plan: h.plan, loading: false }),
}));
vi.mock("@/hooks/usePermissions", async () => {
  const { PERMISSIONS: P } = await vi.importActual<typeof import("@/lib/domain/rbac/permissions")>(
    "@/lib/domain/rbac/permissions",
  );
  return { usePermissions: () => ({ canAccess: (m: string) => !!P[m]?.includes(h.rol as never) }) };
});
vi.mock("@/contexts/ProjectContext", () => ({
  useProject: () => ({ activeProject: h.obra }),
}));
vi.mock("@/components/kernel/BarraInferiorMovil", () => ({ default: () => null }));
vi.mock("@/components/kernel/ThemeSelector", () => ({ default: () => null }));
vi.mock("@/components/kernel/RecorridoIntro", () => ({ BotonRecorridoIntro: () => null }));

import Sidebar, { SECCIONES_GLOBALES } from "../Sidebar";
import { NAV_SECTIONS } from "../menuObra";
import { CLASE_COLAPSADO, CLAVE_COLAPSO } from "../sidebarColapso";

const DESTINOS = SECCIONES_GLOBALES.flatMap((s) => s.sub);
let caja: HTMLDivElement;
let raiz: Root;

async function montar() {
  await act(async () => raiz.render(createElement(Sidebar)));
}
const tocar = async (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  await act(async () => {
    (el as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 30));
  });
};
const hrefs = (en: ParentNode) => [...en.querySelectorAll("a")].map((a) => a.getAttribute("href"));

beforeEach(() => {
  Object.assign(h, { ruta: "/dashboard", rol: "SUPER_ADMIN", plan: "pro", escritorio: true, obra: null });
  h.salir.mockClear();
  localStorage.clear();
  window.matchMedia = ((q: string) => ({
    matches: h.escritorio, media: q, addEventListener() {}, removeEventListener() {},
  })) as never;
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  caja.remove();
});

describe("destinos del panel", () => {
  it("cada destino tiene pantalla y no se repite", () => {
    for (const d of DESTINOS) {
      const pagina = join(process.cwd(), "src/app", d.href, "page.tsx");
      expect(existsSync(pagina), d.href).toBe(true);
    }
    expect(new Set(DESTINOS.map((d) => d.href)).size).toBe(DESTINOS.length);
  });

  it.each([...ROLES_VALIDOS])("%s ve exactamente lo que el guardián de rutas le deja abrir", (rol) => {
    const puede = (m: string) => !!PERMISSIONS[m]?.includes(rol);
    for (const d of DESTINOS) {
      const visible = !d.permission || puede(d.permission);
      expect(visible, `${rol} → ${d.href}`).toBe(rutaPermitida(d.href, puede));
    }
  });

  it("el buscador llama a cada módulo igual que el panel", () => {
    const enBuscador = new Map(TODOS_LOS_ITEMS.map((i) => [i.href, i.nombre.toLowerCase()]));
    for (const d of DESTINOS) {
      const nombre = enBuscador.get(d.href);
      if (nombre) expect(d.name.toLowerCase(), d.href).toBe(nombre);
    }
  });
});

describe("panel angosto (fuera de una obra)", () => {
  beforeEach(() => {
    h.ruta = "/dashboard/finanzas";
    localStorage.setItem(CLAVE_COLAPSO, "true");
  });

  it("cada sección abre un menú con todos sus destinos", async () => {
    await montar();
    for (const s of SECCIONES_GLOBALES) {
      await tocar(caja.querySelector(`button[aria-label="${s.name}"]`));
      const menu = document.querySelector(`[data-testid="menu-flotante-${s.id}"]`);
      expect(menu, s.name).toBeTruthy();
      expect(hrefs(menu!)).toEqual(s.sub.map((d) => d.href));
    }
  });

  it("se puede cerrar sesión desde el menú de la cuenta", async () => {
    await montar();
    await tocar(caja.querySelector('[data-recorrido="cuenta"]'));
    const salir = [...document.querySelectorAll('[data-slot="popover-content"] button')].find((b) =>
      b.textContent?.includes("Cerrar sesión"),
    );
    await tocar(salir);
    expect(h.salir).toHaveBeenCalledTimes(1);
  });
});

describe("dentro de una obra: el mismo panel muestra el menú de la obra", () => {
  beforeEach(() => {
    h.ruta = "/dashboard/proyectos/p1/resumen";
    h.obra = { id: "p1", nombre: "Edificio Norte", estado: "activo" };
  });

  it("reemplaza el menú global: no quedan secciones globales ni un segundo panel", async () => {
    await montar();
    expect(caja.querySelector('[title="Centro de Operaciones"]')).toBeNull();
    expect(caja.querySelector('nav[aria-label="Secciones corporativas"]')).toBeNull();
    expect(caja.querySelectorAll("#main-sidebar-aside").length).toBe(1);
    expect(caja.querySelector('nav[aria-label="Módulos de la obra"]')).toBeTruthy();
    expect(caja.textContent).toContain("Edificio Norte");
    expect(caja.textContent).toContain("En ejecución");
  });

  it("arriba vuelve a Proyectos y abajo cambia de proyecto", async () => {
    await montar();
    expect(caja.querySelector('a[title="Volver a Proyectos"]')?.getAttribute("href")).toBe(
      "/dashboard/proyectos",
    );
    // El directorio de obras, no la portada de Proyectos (que no las lista).
    expect(caja.querySelector('a[title="Cambiar de proyecto"]')?.getAttribute("href")).toBe(
      "/dashboard/proyectos/portafolio",
    );
  });

  it("cada módulo de la obra va a su destino y el actual queda marcado", async () => {
    await montar();
    const enlaces = [...caja.querySelectorAll('nav[aria-label="Módulos de la obra"] a')];
    expect(enlaces.map((a) => a.getAttribute("href"))).toEqual(
      NAV_SECTIONS.flatMap((s) => s.items).map((i) => `/dashboard/proyectos/p1${i.suffix}`),
    );
    expect(caja.querySelector('a[aria-current="page"]')?.getAttribute("href")).toBe(
      "/dashboard/proyectos/p1/resumen",
    );
  });

  it("cada módulo de la obra tiene pantalla", () => {
    for (const item of NAV_SECTIONS.flatMap((s) => s.items)) {
      const pagina = join(process.cwd(), "src/app/dashboard/proyectos/[id]", ...item.suffix.split("/").filter(Boolean), "page.tsx");
      expect(existsSync(pagina), item.suffix).toBe(true);
    }
  });

  it("con el panel angosto no se dibuja el nombre de la obra (solo íconos)", async () => {
    localStorage.setItem(CLAVE_COLAPSO, "true");
    await montar();
    expect(caja.textContent).not.toContain("Edificio Norte");
    expect(caja.querySelector('a[title="Cambiar de proyecto"]')).toBeTruthy();
  });

  it("el botón de ocultar sigue junto al logo", async () => {
    await montar();
    expect(caja.querySelector("#main-sidebar-aside .sb-cabecera .sb-toggle-cabecera")).toBeTruthy();
  });

  it("el panel oculto se mantiene al entrar y salir de la obra", async () => {
    localStorage.setItem(CLAVE_COLAPSO, "true");
    await montar();
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(true);
    h.ruta = "/dashboard/finanzas";
    await montar();
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(true);
  });

  it("sin preferencia guardada, dentro de la obra el panel queda abierto", async () => {
    await montar();
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(false);
  });

  it("al recargar dentro de la obra conserva el panel oculto", async () => {
    localStorage.setItem(CLAVE_COLAPSO, "true");
    await montar();
    await act(async () => raiz.unmount());
    raiz = createRoot(caja);
    await montar();
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(true);
  });

  it("en el celular no hay pestañas aparte: el cajón trae el menú de la obra", async () => {
    h.escritorio = false;
    await montar();
    expect(document.querySelector('nav[aria-label="Secciones de la obra"]')).toBeNull();
    expect(caja.querySelector('#main-sidebar-aside nav[aria-label="Módulos de la obra"]')).toBeTruthy();
  });

  it("se puede cerrar sesión desde la cuenta también dentro de la obra", async () => {
    await montar();
    await tocar(caja.querySelector('[data-recorrido="cuenta"]'));
    const salir = [...document.querySelectorAll('[data-slot="popover-content"] button')].find((b) =>
      b.textContent?.includes("Cerrar sesión"),
    );
    await tocar(salir);
    expect(h.salir).toHaveBeenCalledTimes(1);
  });
});

describe("atajo Ctrl+B / Cmd+B", () => {
  const pulsar = async (init: KeyboardEventInit, en: EventTarget = window) => {
    await act(async () => {
      en.dispatchEvent(new KeyboardEvent("keydown", { key: "b", bubbles: true, cancelable: true, ...init }));
    });
  };

  it("en escritorio oculta y muestra el panel, con Ctrl o con Cmd", async () => {
    await montar();
    await pulsar({ ctrlKey: true });
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(true);
    expect(localStorage.getItem(CLAVE_COLAPSO)).toBe("true");
    await pulsar({ metaKey: true });
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(false);
    expect(localStorage.getItem(CLAVE_COLAPSO)).toBe("false");
  });

  it("dentro de una obra funciona igual", async () => {
    h.ruta = "/dashboard/proyectos/p1/resumen";
    h.obra = { id: "p1", nombre: "Edificio Norte", estado: "activo" };
    await montar();
    await pulsar({ ctrlKey: true });
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(true);
  });

  it("en el celular abre y cierra el cajón", async () => {
    h.escritorio = false;
    await montar();
    const panel = caja.querySelector("#main-sidebar-aside")!;
    await pulsar({ ctrlKey: true });
    expect(panel.hasAttribute("inert")).toBe(false);
    await pulsar({ ctrlKey: true });
    expect(panel.hasAttribute("inert")).toBe(true);
  });

  it("no actúa mientras se escribe en un campo, ni con Ctrl+Shift+B", async () => {
    await montar();
    const campo = caja.appendChild(document.createElement("input"));
    await pulsar({ ctrlKey: true }, campo);
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(false);
    await pulsar({ ctrlKey: true, shiftKey: true });
    expect(document.body.classList.contains(CLASE_COLAPSADO)).toBe(false);
  });
});

describe("panel abierto y cajón del celular", () => {
  it("en el celular el menú de la cuenta se abre sobre el cajón, y navegar cierra ambos", async () => {
    h.escritorio = false;
    await montar();
    await act(async () => void window.dispatchEvent(new CustomEvent("open-mobile-menu")));
    await tocar(caja.querySelector('[data-recorrido="cuenta"]'));
    const menu = document.querySelector('[data-slot="popover-content"]')!;
    expect(menu.parentElement?.className).toContain("z-[90]");
    await tocar(menu.querySelector('a[href="/dashboard/perfil"]'));
    expect(caja.querySelector("#main-sidebar-aside")!.hasAttribute("inert")).toBe(true);
  });

  it("abre y cierra una sección, y marca el destino actual", async () => {
    h.ruta = "/dashboard/finanzas/cxp";
    await montar();
    const activo = caja.querySelector('nav a[aria-current="page"]');
    expect(activo?.getAttribute("href")).toBe("/dashboard/finanzas");
    const seccion = caja.querySelector('button[title="Personas y finanzas"]');
    expect(seccion?.getAttribute("aria-expanded")).toBe("true");
    await tocar(seccion);
    expect(seccion?.getAttribute("aria-expanded")).toBe("false");
  });

  it("PRO aparece solo si el plan no incluye el módulo", async () => {
    h.ruta = "/dashboard/finanzas";
    await montar();
    const pro = '[title="Tu plan actual no incluye este módulo"]';
    expect(caja.querySelectorAll(pro).length).toBe(0);
    h.plan = "free";
    await montar();
    expect(caja.querySelectorAll(pro).length).toBe(2);
  });

  it("en el celular: cerrado no recibe foco; Escape lo cierra", async () => {
    h.escritorio = false;
    await montar();
    const panel = caja.querySelector("#main-sidebar-aside")!;
    expect(panel.hasAttribute("inert")).toBe(true);
    await act(async () => void window.dispatchEvent(new CustomEvent("open-mobile-menu")));
    expect(panel.hasAttribute("inert")).toBe(false);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Cerrar menú");
    await act(async () => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(panel.hasAttribute("inert")).toBe(true);
  });
});

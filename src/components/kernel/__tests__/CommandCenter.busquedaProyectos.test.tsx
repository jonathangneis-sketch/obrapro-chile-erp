// @vitest-environment jsdom
/**
 * Regresión (QA reglas vs cliente, dic-2026, hallazgo M3): la búsqueda global
 * consultaba proyectos `where userId == uid` sin organizationId. Las reglas de
 * Firestore rechazan esa consulta, el error se tragaba y nunca aparecían
 * proyectos. Ahora la consulta lleva la organización de la sesión.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  searchByUserId: vi.fn(),
  sesion: { organizationId: "org1" } as { organizationId?: string } | null,
  puedeProyectos: true,
}));

vi.mock("framer-motion", () => {
  const Plano = ({ children }: { children?: unknown }) => children as never;
  const motion = new Proxy(
    {},
    {
      get: (_t, tag: string) =>
        ({ children, role, className, onClick }: Record<string, unknown>) =>
          createElement(tag, { role, className, onClick } as Record<string, unknown>, children as never),
    },
  );
  return { AnimatePresence: Plano, motion };
});
vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: unknown; href: string }) =>
    createElement("a", { href }, children as never),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/ui/ObraProLogo", () => ({ ObraProLogo: () => null }));
vi.mock("@/components/ui/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { uid: "u1" }, sesion: h.sesion }),
}));
vi.mock("@/hooks/usePermissions", () => ({
  usePermissions: () => ({ canAccess: () => h.puedeProyectos }),
}));
vi.mock("@/contexts/WorkspaceContext", () => ({
  useWorkspace: () => ({ workspaceActivo: { nombre: "Alfa" } }),
}));
vi.mock("@/contexts/NotificationContext", () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    markAllAsRead: vi.fn(),
    markAsRead: vi.fn(),
  }),
}));
vi.mock("@/contexts/SubscriptionContext", () => ({
  usePlanCompartido: () => ({ plan: "pro", loading: false }),
}));
vi.mock("@/lib/services/projectApplicationService", () => ({
  projectApplicationService: { searchByUserId: h.searchByUserId },
}));

import CommandCenter from "../CommandCenter";
import { EVENTO_ABRIR_BUSQUEDA } from "../eventosShell";

let root: Root;
let el: HTMLDivElement;

async function escribir(texto: string) {
  const input = document.querySelector<HTMLInputElement>('input[role="combobox"]');
  if (!input) throw new Error("no se abrió el buscador");
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  await act(async () => {
    setter?.call(input, texto);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400);
  });
}

async function montarYAbrir() {
  el = document.createElement("div");
  document.body.appendChild(el);
  await act(async () => {
    root = createRoot(el);
    root.render(createElement(CommandCenter));
  });
  await act(async () => {
    window.dispatchEvent(new Event(EVENTO_ABRIR_BUSQUEDA));
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  h.searchByUserId.mockReset();
  h.searchByUserId.mockResolvedValue([
    { id: "p1", nombre: "Edificio Alameda", organizationId: "org1", tipo: "Edificio" },
  ]);
  h.sesion = { organizationId: "org1" };
  h.puedeProyectos = true;
});
afterEach(() => {
  act(() => root.unmount());
  el.remove();
  vi.useRealTimers();
});

describe("CommandCenter — búsqueda de proyectos", () => {
  it("consulta los proyectos del usuario acotando por la organización de la sesión y muestra el resultado", async () => {
    await montarYAbrir();
    await escribir("alameda");
    expect(h.searchByUserId).toHaveBeenCalledTimes(1);
    expect(h.searchByUserId).toHaveBeenCalledWith("u1", 10, "org1");
    expect(document.body.textContent).toContain("Edificio Alameda");
  });

  it("sin organización en la sesión no consulta proyectos (las reglas lo rechazarían)", async () => {
    h.sesion = { organizationId: undefined };
    await montarYAbrir();
    await escribir("alameda");
    expect(h.searchByUserId).not.toHaveBeenCalled();
  });

  it("sin permiso para ver proyectos tampoco consulta", async () => {
    h.puedeProyectos = false;
    await montarYAbrir();
    await escribir("alameda");
    expect(h.searchByUserId).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
/**
 * Campana de avisos: un error de carga no se confunde con «sin avisos» (ofrece
 * Reintentar) y cada aviso muestra su fecha y hora en horario de Chile.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Aviso {
  id: string;
  title: string;
  message: string;
  type: "info";
  read: boolean;
  createdAt: Date;
}
const h = vi.hoisted(() => ({
  avisos: [] as unknown[],
  errorCarga: false,
  recargar: vi.fn(async () => undefined),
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
  useAuth: () => ({ user: { uid: "u1" }, sesion: { organizationId: "org1" } }),
}));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ canAccess: () => true }) }));
vi.mock("@/contexts/WorkspaceContext", () => ({
  useWorkspace: () => ({ workspaceActivo: { nombre: "Alfa" } }),
}));
vi.mock("@/contexts/NotificationContext", () => ({
  useNotifications: () => ({
    notifications: h.avisos,
    unreadCount: 0,
    markAllAsRead: vi.fn(),
    markAsRead: vi.fn(),
    errorCarga: h.errorCarga,
    recargar: h.recargar,
  }),
}));
vi.mock("@/contexts/SubscriptionContext", () => ({
  usePlanCompartido: () => ({ plan: "pro", loading: false }),
}));
vi.mock("@/lib/services/projectApplicationService", () => ({
  projectApplicationService: { searchByUserId: vi.fn() },
}));

import CommandCenter from "../CommandCenter";
import { EVENTO_ABRIR_AVISOS } from "../eventosShell";

let root: Root;
let el: HTMLDivElement;

async function montarYAbrirAvisos() {
  el = document.createElement("div");
  document.body.appendChild(el);
  await act(async () => {
    root = createRoot(el);
    root.render(createElement(CommandCenter));
  });
  await act(async () => {
    window.dispatchEvent(new Event(EVENTO_ABRIR_AVISOS));
  });
}

const aviso = (over: Partial<Aviso> = {}): Aviso => ({
  id: "srv:a",
  title: "Vencimientos",
  message: "2 vencidos",
  type: "info",
  read: false,
  // 15:30 UTC de diciembre = 12:30 en Santiago (UTC-3, horario de verano).
  createdAt: new Date("2026-12-10T15:30:00.000Z"),
  ...over,
});

beforeEach(() => {
  h.avisos = [];
  h.errorCarga = false;
  h.recargar.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  el.remove();
});

describe("CommandCenter — campana de avisos", () => {
  it("sin avisos y sin error dice que no hay avisos pendientes", async () => {
    await montarYAbrirAvisos();
    expect(document.body.textContent).toContain("No tienes avisos pendientes");
    expect(document.body.textContent).not.toContain("Reintentar");
  });

  it("con error de carga no dice «sin avisos»: avisa y ofrece Reintentar", async () => {
    h.errorCarga = true;
    await montarYAbrirAvisos();
    expect(document.body.textContent).toContain("No pudimos cargar tus avisos");
    expect(document.body.textContent).not.toContain("No tienes avisos pendientes");
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent === "Reintentar");
    expect(boton).toBeTruthy();
    await act(async () => boton?.click());
    expect(h.recargar).toHaveBeenCalledTimes(1);
  });

  it("con error pero con avisos ya cargados los sigue mostrando junto al mensaje", async () => {
    h.errorCarga = true;
    h.avisos = [aviso()];
    await montarYAbrirAvisos();
    expect(document.body.textContent).toContain("No pudimos cargar tus avisos");
    expect(document.body.textContent).toContain("Vencimientos");
  });

  it("cada aviso muestra su fecha y hora en horario de Chile", async () => {
    h.avisos = [aviso()];
    await montarYAbrirAvisos();
    const hora = document.querySelector("time");
    expect(hora).toBeTruthy();
    expect(hora?.textContent).toMatch(/12:30/);
    expect(hora?.textContent).toMatch(/2026|26/);
  });

  it("un aviso sin fecha válida no muestra una fecha inventada", async () => {
    h.avisos = [aviso({ createdAt: new Date("") })];
    await montarYAbrirAvisos();
    expect(document.querySelector("time")).toBeNull();
    expect(document.body.textContent).toContain("Vencimientos");
  });
});

// @vitest-environment jsdom
/** Aceptar una invitación teniendo ya cuenta: no se pierden registros de terreno. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  enCola: vi.fn(),
  limpiarProyecto: vi.fn(),
  error: vi.fn(),
  exito: vi.fn(),
  auth: { user: null as unknown, signOut: vi.fn(), sincronizarSesionServidor: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("token=t1") }));
vi.mock("firebase/auth", () => ({ sendEmailVerification: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: h.error, success: h.exito } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/components/auth/AccesoInvitacion", () => ({ AccesoInvitacion: () => createElement("p", null, "FORMULARIO") }));
vi.mock("@/lib/services/offlineQueueService", () => ({ getQueueLength: h.enCola, getAbandonedActions: async () => [] }));
vi.mock("@/lib/utils/storage", () => ({ clearActiveProject: h.limpiarProyecto }));
vi.mock("@/lib/pwa/registrarServiceWorker", () => ({ limpiarPaginasGuardadas: async () => {} }));

import UnirsePage from "../page";

const pedir = vi.fn();
let caja: HTMLDivElement;
let raiz: Root;
const boton = (t: string) => [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes(t));
const montar = async () => {
  await act(async () => raiz.render(createElement(UnirsePage)));
  await act(async () => {});
};
const pulsar = (t: string) => act(async () => boton(t)!.click());
const uniones = () => pedir.mock.calls.filter(([u]) => u === "/api/org/join");

beforeEach(() => {
  vi.clearAllMocks();
  h.enCola.mockResolvedValue(0);
  h.auth.signOut.mockResolvedValue(undefined);
  h.auth.sincronizarSesionServidor.mockResolvedValue(true);
  h.auth.user = {
    email: "ana@obra.cl", emailVerified: true, isAnonymous: false,
    reload: async () => {}, getIdToken: async () => "tok",
  };
  pedir.mockImplementation(async (url: string) =>
    url.startsWith("/api/org/invite/preview")
      ? { ok: true, status: 200, json: async () => ({ organizacionNombre: "Obra SpA", rol: "BODEGUERO", email: "ana@obra.cl" }) }
      : { ok: true, status: 200, json: async () => ({ ok: true }) },
  );
  vi.stubGlobal("fetch", pedir);
  vi.spyOn(console, "error").mockImplementation(() => {}); // jsdom no navega
  caja = document.createElement("div");
  document.body.append(caja);
  raiz = createRoot(caja);
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  caja.remove();
  vi.unstubAllGlobals();
});

describe("/unirse", () => {
  it("se une, renueva la sesión del servidor y limpia la obra de la empresa anterior", async () => {
    await montar();
    await pulsar("Unirme como");
    expect(uniones()).toHaveLength(1);
    expect(h.auth.sincronizarSesionServidor).toHaveBeenCalled();
    expect(h.limpiarProyecto).toHaveBeenCalled();
  });

  it("con registros de terreno sin enviar, ni se une ni cierra la sesión", async () => {
    h.enCola.mockResolvedValue(3);
    await montar();
    await pulsar("Unirme como");
    await pulsar("Usar otra cuenta");
    expect(uniones()).toHaveLength(0);
    expect(h.auth.signOut).not.toHaveBeenCalled();
    expect(h.error).toHaveBeenCalledTimes(2);
  });

  it("sin pendientes sí puede usar otra cuenta", async () => {
    await montar();
    await pulsar("Usar otra cuenta");
    expect(h.auth.signOut).toHaveBeenCalled();
  });

  it("sin sesión, o como invitado anónimo, ofrece entrar o crear cuenta", async () => {
    h.auth.user = { isAnonymous: true, email: null };
    await montar();
    expect(caja.textContent).toContain("FORMULARIO");
    expect(boton("Unirme como")).toBeUndefined();
  });

  it("correo sin confirmar: lo explica y permite pedir otro", async () => {
    h.auth.user = { ...(h.auth.user as object), emailVerified: false };
    await montar();
    expect(caja.querySelector('[role="status"]')?.textContent).toContain("confirmar tu dirección");
    expect(boton("pide otro")).toBeDefined();
  });
});

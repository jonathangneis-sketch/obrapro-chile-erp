// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Objetos estables: si cambian en cada render, los efectos de la pantalla se repiten sin fin.
const m = vi.hoisted(() => ({
  asignar: vi.fn(),
  usuario: { getIdToken: async () => "token-de-prueba" },
  auth: { user: null as unknown },
  params: new URLSearchParams(),
  router: { replace: () => {} },
}));
m.auth.user = m.usuario;

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => m.auth,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => m.params,
  useRouter: () => m.router,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import BillingPage from "../page";

const enDias = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

let raiz: Root | null = null;
let llamadasCheckout: Array<Record<string, unknown>> = [];

function estado(over: Record<string, unknown>) {
  return {
    plan: "pro",
    planEfectivo: "pro",
    estado: "active",
    fase: "vigente",
    venceEn: enDias(20),
    diasParaVencer: 20,
    ...over,
  };
}

async function montar(status: Record<string, unknown>, respuestaCheckout?: { status: number; body: unknown }) {
  llamadasCheckout = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("/api/billing/checkout")) {
        llamadasCheckout.push(JSON.parse(String(init?.body)));
        const r = respuestaCheckout ?? { status: 200, body: { redirectUrl: "https://flow.test/pago" } };
        return { ok: r.status < 400, status: r.status, json: async () => r.body };
      }
      return { ok: true, status: 200, json: async () => status };
    }),
  );
  const c = document.createElement("div");
  document.body.appendChild(c);
  raiz = createRoot(c);
  await act(async () => {
    raiz!.render(<BillingPage />);
  });
  await act(async () => {});
  return c;
}

const botones = () => Array.from(document.querySelectorAll("button"));
const botonPorTexto = (t: string) => botones().find((b) => b.textContent?.includes(t));

beforeEach(() => {
  Object.defineProperty(window, "location", {
    value: { ...window.location, assign: m.asignar },
    writable: true,
  });
});

afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Facturación: bajar a un plan más barato con el actual vigente", () => {
  it("el plan más barato dice 'Cambiar a este plan' y no 'Suscribirse ahora'", async () => {
    await montar(estado({}));
    expect(botonPorTexto("Cambiar a este plan")).toBeTruthy();
  });

  it("tocarlo abre la confirmación y NO llama al checkout todavía", async () => {
    await montar(estado({}));
    await act(async () => botonPorTexto("Cambiar a este plan")!.click());
    expect(document.body.textContent).toContain("Tu plan actual sigue vigente hasta");
    expect(document.body.textContent).toContain("no se devuelve lo ya pagado");
    expect(llamadasCheckout).toHaveLength(0);
  });

  it("'Mantener mi plan' cierra sin llamar al checkout", async () => {
    await montar(estado({}));
    await act(async () => botonPorTexto("Cambiar a este plan")!.click());
    await act(async () => botonPorTexto("Mantener mi plan")!.click());
    expect(llamadasCheckout).toHaveLength(0);
  });

  it("al confirmar llama al checkout con confirmarBajaDePlan true y el plan pedido", async () => {
    await montar(estado({}));
    await act(async () => botonPorTexto("Cambiar a este plan")!.click());
    await act(async () => botonPorTexto("Cambiar de plan")!.click());
    expect(llamadasCheckout).toEqual([{ idToken: "token-de-prueba", plan: "estudio", confirmarBajaDePlan: true }]);
    expect(m.asignar).toHaveBeenCalledWith("https://flow.test/pago");
  });

  it("una mejora de plan sigue diciendo 'Suscribirse ahora' y paga sin confirmar", async () => {
    await montar(estado({ plan: "estudio", planEfectivo: "estudio" }));
    expect(botonPorTexto("Cambiar a este plan")).toBeFalsy();
    await act(async () => botonPorTexto("Suscribirse ahora")!.click());
    expect(llamadasCheckout).toEqual([{ idToken: "token-de-prueba", plan: "pro" }]);
  });

  it("con el plan vencido no hay aviso de baja: 'Suscribirse ahora' directo", async () => {
    await montar(estado({ planEfectivo: "free", fase: "vencida", estado: "past_due", venceEn: enDias(-30) }));
    expect(botonPorTexto("Cambiar a este plan")).toBeFalsy();
    expect(botonPorTexto("Suscribirse ahora")).toBeTruthy();
  });

  it("si el servidor responde 409 de baja de plan (datos viejos en pantalla), abre la confirmación", async () => {
    await montar(estado({ plan: "estudio", planEfectivo: "estudio" }), {
      status: 409,
      body: { error: "x", codigo: "baja_de_plan_requiere_confirmacion" },
    });
    await act(async () => botonPorTexto("Suscribirse ahora")!.click());
    expect(document.body.textContent).toContain("no se devuelve lo ya pagado");
    expect(m.asignar).not.toHaveBeenCalled();
  });
});

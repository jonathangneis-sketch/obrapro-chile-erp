// @vitest-environment jsdom
/**
 * Equipo → invitaciones pendientes: «Reenviar correo» y «Copiar enlace»
 * llaman a `/api/org/invitations/[id]/reenviar`; si el portapapeles falla, el
 * enlace se muestra para copiarlo a mano.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  auth: {} as Record<string, unknown>,
}));
vi.mock("sonner", () => ({
  toast: Object.assign(h.toast, { error: h.error, success: h.success, warning: h.warning }),
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: unknown; href: string }) =>
    createElement("a", { href }, children as never),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/contexts/SubscriptionContext", () => ({
  usePlanCompartido: () => ({ plan: "pro", loading: false }),
}));

import EquipoPage from "@/app/dashboard/configuracion/equipo/page";

const ENLACE = "https://obrapro.test/unirse?token=abc123";

let caja: HTMLDivElement;
let raiz: Root;
function respuesta(data: unknown, ok = true) {
  return { ok, status: ok ? 200 : 400, json: async () => data };
}

function crearFetch() {
  return vi.fn(async (url: string, init?: { body?: string }) => {
    if (url === "/api/org/members") {
      return respuesta({
        organizacion: { nombre: "Obra Ficticia" },
        puedeGestionar: true,
        yo: { rolTenancy: "owner" },
        miembros: [{ uid: "u1", rolTenancy: "owner", rolAplicacion: "SUPER_ADMIN", displayName: "Ana", email: "ana@obra.cl" }],
      });
    }
    if (url === "/api/org/invitations") {
      return respuesta({
        invitaciones: [
          { id: "inv-1", email: "beto@obra.cl", rolAplicacion: "JEFE_TERRENO", expiresAt: "2020-01-01T00:00:00.000Z", vencida: true },
          { id: "inv-2", email: "", rolAplicacion: "ITO", expiresAt: "2099-01-01T00:00:00.000Z", vencida: false },
        ],
      });
    }
    if (url === "/api/org/invitations/inv-1/reenviar") {
      const { accion } = JSON.parse(init?.body ?? "{}") as { accion: string };
      return respuesta(
        accion === "enlace"
          ? { ok: true, expiresAt: "2099-02-01T00:00:00.000Z", inviteUrl: ENLACE }
          : { ok: true, expiresAt: "2099-02-01T00:00:00.000Z", emailEnviado: true },
      );
    }
    return respuesta({}, false);
  });
}

let fetchMock: ReturnType<typeof crearFetch>;

beforeEach(() => {
  vi.clearAllMocks();
  h.auth = { user: { uid: "u1", getIdToken: async () => "tok" }, sesion: { organizationId: "o1" } };
  fetchMock = crearFetch();
  vi.stubGlobal("fetch", fetchMock);
  caja = document.createElement("div");
  document.body.append(caja);
  raiz = createRoot(caja);
});

afterEach(async () => {
  await act(async () => raiz.unmount());
  caja.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

async function montar() {
  await act(async () => raiz.render(createElement(EquipoPage)));
  await act(async () => {});
}

const botones = (texto: string) =>
  [...caja.querySelectorAll("button")].filter((b) => b.textContent?.includes(texto));

async function pulsar(boton: HTMLButtonElement) {
  await act(async () => boton.click());
  await act(async () => {});
}

describe("Equipo — acciones sobre invitaciones pendientes", () => {
  it("solo la invitación con correo ofrece «Reenviar correo» y «Copiar enlace»", async () => {
    await montar();
    expect(botones("Reenviar correo")).toHaveLength(1);
    expect(botones("Copiar enlace")).toHaveLength(1);
    // La que no tiene correo conserva su acción propia.
    expect(botones("Reenviar con correo")).toHaveLength(1);
  });

  it("Copiar enlace: pide el enlace a la ruta, lo copia y avisa", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    await montar();
    await pulsar(botones("Copiar enlace")[0]);

    const llamada = fetchMock.mock.calls.find(([u]) => u === "/api/org/invitations/inv-1/reenviar");
    expect(llamada).toBeTruthy();
    const init = llamada![1] as { method: string; headers: Record<string, string>; body: string };
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(JSON.parse(init.body)).toEqual({ accion: "enlace" });
    expect(writeText).toHaveBeenCalledWith(ENLACE);
    expect(h.success).toHaveBeenCalled();
    // La fila deja de mostrarse como vencida (la ruta la renovó).
    expect(caja.textContent).not.toContain("Vencida el");
  });

  it("si el portapapeles falla, muestra el enlace para copiarlo a mano", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn(async () => { throw new Error("NotAllowedError"); }) },
    });
    await montar();
    await pulsar(botones("Copiar enlace")[0]);
    await act(async () => {});
    const campo = document.body.querySelector<HTMLInputElement>('input[aria-label="Enlace de invitación"]');
    expect(campo?.value).toBe(ENLACE);
    expect(h.error).not.toHaveBeenCalled();
  });

  it("Reenviar correo: llama a la ruta con accion «reenviar» y confirma el envío", async () => {
    await montar();
    await pulsar(botones("Reenviar correo")[0]);
    const llamada = fetchMock.mock.calls.find(([u]) => u === "/api/org/invitations/inv-1/reenviar");
    expect(JSON.parse((llamada![1] as { body: string }).body)).toEqual({ accion: "reenviar" });
    expect(h.success).toHaveBeenCalledWith(expect.stringContaining("beto@obra.cl"));
  });
});

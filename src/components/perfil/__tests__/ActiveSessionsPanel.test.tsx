// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signOutMock = vi.fn<() => Promise<void>>();
const getIdTokenMock = vi.fn<() => Promise<string>>();

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { uid: "u-1", getIdToken: getIdTokenMock },
    signOut: signOutMock,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { ActiveSessionsPanel } from "@/components/perfil/ActiveSessionsPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function botonPorTexto(texto: string): HTMLButtonElement {
  const encontrado = Array.from(document.querySelectorAll("button")).find((b) =>
    b.textContent?.includes(texto),
  );
  if (!encontrado) throw new Error(`Botón no encontrado: ${texto}`);
  return encontrado;
}

async function esperar(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error("Tiempo agotado esperando actualización DOM");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

describe("ActiveSessionsPanel — confirmación en DOM", () => {
  let raiz: Root | null = null;
  let confirmSpy: { mockRestore: () => void } | null = null;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    signOutMock.mockReset().mockResolvedValue(undefined);
    getIdTokenMock.mockReset().mockResolvedValue("token-prueba");
    fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const c = document.createElement("div");
    document.body.appendChild(c);
    raiz = createRoot(c);
  });

  afterEach(() => {
    act(() => raiz?.unmount());
    raiz = null;
    document.body.innerHTML = "";
    confirmSpy?.mockRestore();
    confirmSpy = null;
    vi.unstubAllGlobals();
  });

  it("abre B2BConfirmModal sin llamar a window.confirm, cancelar no revoca y confirmar sí revoca", async () => {
    const spy = vi.spyOn(window, "confirm").mockImplementation(() => true);
    confirmSpy = spy;
    await act(async () => {
      raiz!.render(<ActiveSessionsPanel />);
    });

    await act(async () => {
      botonPorTexto("Cerrar sesión en todos los dispositivos").click();
    });

    expect(spy).not.toHaveBeenCalled();
    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(dialogo!.textContent).toContain("Cerrar sesión en todos los dispositivos");
    expect(dialogo!.textContent).toContain("incluido este");

    await act(async () => {
      botonPorTexto("Cancelar").click();
    });
    await esperar(() => document.querySelector('[role="dialog"]') === null);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(signOutMock).not.toHaveBeenCalled();

    await act(async () => {
      botonPorTexto("Cerrar sesión en todos los dispositivos").click();
    });
    await esperar(() => document.querySelector('[role="dialog"]') !== null);

    await act(async () => {
      botonPorTexto("Cerrar sesiones").click();
    });

    await esperar(() => signOutMock.mock.calls.length === 1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/revocar-sesiones",
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer token-prueba" },
      }),
    );
    expect(spy).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** renderHook mínimo (no está instalado @testing-library/dom). */
function renderHook<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  const el = document.createElement("div");
  let root: Root;
  function Probe() {
    result.current = hook();
    return null;
  }
  act(() => {
    root = createRoot(el);
    root.render(createElement(Probe));
  });
  return { result, unmount: () => act(() => root.unmount()) };
}

async function waitFor(cond: () => void, intentos = 50) {
  for (let i = 0; ; i++) {
    try {
      cond();
      return;
    } catch (e) {
      if (i >= intentos) throw e;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
    }
  }
}

/**
 * COB-12 / COB-11: ante una falla de carga el plan queda DESCONOCIDO (no "free"),
 * se reintenta solo y se expone `error`; y se usa `planEfectivo` del servidor.
 */
const getIdToken = vi.fn(async () => "tok");
const usuario = { isAnonymous: false, getIdToken };
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: usuario }) }));

import { useSubscription } from "../useSubscription";
import { useProGate } from "../useProGate";

const { push, toast } = vi.hoisted(() => ({ push: vi.fn(), toast: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("sonner", () => ({ toast }));

const fetchMock = vi.fn();
const ok = (json: unknown) => ({ ok: true, status: 200, json: async () => json });
const falla = () => ({ ok: false, status: 503, json: async () => ({}) });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  getIdToken.mockClear();
  push.mockClear();
  toast.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useSubscription", () => {
  it("usa planEfectivo (lo que aplica el servidor) y no el plan contratado", async () => {
    fetchMock.mockResolvedValue(ok({ plan: "pro", planEfectivo: "free" }));
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ plan: "free", planConocido: true, error: false, isPro: false });
  });

  it("plan pagado conocido: isPro y gates habilitados", async () => {
    fetchMock.mockResolvedValue(ok({ plan: "pro", planEfectivo: "pro" }));
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.planConocido).toBe(true));
    expect(result.current).toMatchObject({ isPro: true, canUseIA: true, error: false });
  });

  it("si la carga falla NO degrada en silencio a free: error=true y plan desconocido (tras reintentar)", async () => {
    fetchMock.mockResolvedValue(falla());
    const { result } = renderHook(() => useSubscription());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(true);
    expect(result.current.planConocido).toBe(false);
    expect(result.current.isPro).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3); // intento + 2 reintentos
  });

  it("un reintento automático que funciona deja el plan conocido sin error", async () => {
    fetchMock.mockResolvedValueOnce(falla()).mockResolvedValue(ok({ plan: "pro", planEfectivo: "pro" }));
    const { result } = renderHook(() => useSubscription());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    await waitFor(() => expect(result.current.planConocido).toBe(true));
    expect(result.current).toMatchObject({ error: false, isPro: true });
  });

  it("falla de red (fetch rechaza): mismo tratamiento", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useSubscription());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.planConocido).toBe(false);
  });
});

describe("useProGate con el plan desconocido", () => {
  it("no bloquea ni propone pagar: ejecuta la acción (el servidor aplica el plan real)", async () => {
    fetchMock.mockResolvedValue(falla());
    const { result } = renderHook(() => useProGate());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    await waitFor(() => expect(result.current.error).toBe(true));
    const accion = vi.fn();
    result.current.requirePro(accion, "ia");
    expect(accion).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it("con plan gratuito conocido sí frena y ofrece ver los planes", async () => {
    fetchMock.mockResolvedValue(ok({ plan: "free", planEfectivo: "free" }));
    const { result } = renderHook(() => useProGate());
    await waitFor(() => expect(result.current.planConocido).toBe(true));
    const accion = vi.fn();
    result.current.requirePro(accion, "ia");
    expect(accion).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledTimes(1);
    const [mensaje, opciones] = toast.mock.calls[0] as [
      string,
      { action: { label: string; onClick: () => void } },
    ];
    expect(mensaje).toContain("plan Constructora");
    expect(opciones.action.label).toBe("Ver planes");
    expect(push).not.toHaveBeenCalled();
    opciones.action.onClick();
    expect(push).toHaveBeenCalledWith("/dashboard/billing");
  });
});

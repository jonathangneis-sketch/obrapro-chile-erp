import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ABIERTO_MS,
  ErrorCircuitoAbierto,
  ErrorTimeoutExterno,
  UMBRAL_FALLAS,
  estadoInterruptor,
  fetchConTimeout,
  reiniciarInterruptores,
} from "../fetchConTimeout";

/** fetch falso que respeta la señal de aborto, como el real. */
function fetchColgado() {
  return vi.fn((_url: unknown, init?: RequestInit) =>
    new Promise<Response>((_res, rej) => {
      init?.signal?.addEventListener("abort", () => {
        const e = new Error("aborted");
        e.name = (init.signal?.reason as Error | undefined)?.name ?? "AbortError";
        rej(e);
      });
    }),
  );
}

describe("fetchConTimeout", () => {
  beforeEach(() => reiniciarInterruptores());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("devuelve la respuesta cuando el servicio contesta a tiempo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok", { status: 200 })));
    const res = await fetchConTimeout("https://ejemplo.test", {}, { timeoutMs: 500 });
    expect(await res.text()).toBe("ok");
  });

  it("lanza ErrorTimeoutExterno cuando el servicio se cuelga", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    await expect(
      fetchConTimeout("https://ejemplo.test", {}, { timeoutMs: 20, nombreServicio: "demo" }),
    ).rejects.toBeInstanceOf(ErrorTimeoutExterno);
  });

  it("con soloCabeceras el tope se corta al recibir las cabeceras (streaming)", async () => {
    vi.useFakeTimers();
    let senal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: unknown, init?: RequestInit) => {
        senal = init?.signal as AbortSignal;
        return new Response("x");
      }),
    );
    const p = fetchConTimeout("https://ejemplo.test", {}, { timeoutMs: 1000, soloCabeceras: true });
    await p;
    await vi.advanceTimersByTimeAsync(5000);
    // El tiempo siguió corriendo y la señal NO se abortó: el cuerpo puede seguir llegando.
    expect(senal?.aborted).toBe(false);
  });

  it("respeta la cancelación del que llama (no la confunde con timeout)", async () => {
    vi.stubGlobal("fetch", fetchColgado());
    const c = new AbortController();
    const p = fetchConTimeout("https://ejemplo.test", { signal: c.signal }, { timeoutMs: 5000 });
    c.abort();
    await expect(p).rejects.not.toBeInstanceOf(ErrorTimeoutExterno);
  });

  it("propaga errores de red tal cual", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    await expect(fetchConTimeout("https://ejemplo.test")).rejects.toThrow("fetch failed");
  });

  describe("interruptor por servicio", () => {
    const opciones = { nombreServicio: "proveedor", conInterruptor: true, timeoutMs: 100 };

    it("se abre tras varias fallas seguidas y corta al instante", async () => {
      const f = vi.fn().mockResolvedValue(new Response("", { status: 503 }));
      vi.stubGlobal("fetch", f);
      for (let i = 0; i < UMBRAL_FALLAS; i++) await fetchConTimeout("https://e.test", {}, opciones);
      expect(estadoInterruptor("proveedor").abierto).toBe(true);
      await expect(fetchConTimeout("https://e.test", {}, opciones)).rejects.toBeInstanceOf(
        ErrorCircuitoAbierto,
      );
      expect(f).toHaveBeenCalledTimes(UMBRAL_FALLAS); // la llamada cortada no salió
    });

    it("la cancelación del que llama NO cuenta como falla del proveedor", async () => {
      vi.stubGlobal("fetch", fetchColgado());
      for (let i = 0; i < UMBRAL_FALLAS + 2; i++) {
        const c = new AbortController();
        const p = fetchConTimeout("https://e.test", { signal: c.signal }, opciones);
        c.abort();
        await p.catch(() => undefined);
      }
      expect(estadoInterruptor("proveedor")).toEqual({ abierto: false, fallasSeguidas: 0 });
    });

    it("un 4xx no cuenta como falla del proveedor", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 400 })));
      for (let i = 0; i < UMBRAL_FALLAS + 2; i++) await fetchConTimeout("https://e.test", {}, opciones);
      expect(estadoInterruptor("proveedor").abierto).toBe(false);
    });

    it("un éxito reinicia la cuenta de fallas", async () => {
      const f = vi.fn();
      vi.stubGlobal("fetch", f);
      f.mockResolvedValue(new Response("", { status: 500 }));
      for (let i = 0; i < UMBRAL_FALLAS - 1; i++) await fetchConTimeout("https://e.test", {}, opciones);
      f.mockResolvedValue(new Response("", { status: 200 }));
      await fetchConTimeout("https://e.test", {}, opciones);
      expect(estadoInterruptor("proveedor").fallasSeguidas).toBe(0);
    });

    it("pasada la pausa deja pasar UNA llamada de prueba y se cierra si sale bien", async () => {
      vi.useFakeTimers();
      const f = vi.fn().mockResolvedValue(new Response("", { status: 500 }));
      vi.stubGlobal("fetch", f);
      for (let i = 0; i < UMBRAL_FALLAS; i++) await fetchConTimeout("https://e.test", {}, opciones);
      vi.advanceTimersByTime(ABIERTO_MS + 1);
      f.mockResolvedValue(new Response("ok", { status: 200 }));
      const res = await fetchConTimeout("https://e.test", {}, opciones);
      expect(res.status).toBe(200);
      expect(estadoInterruptor("proveedor").abierto).toBe(false);
    });

    it("sin interruptor activado nunca corta, aunque falle muchas veces", async () => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 500 })));
      for (let i = 0; i < UMBRAL_FALLAS + 3; i++) {
        await fetchConTimeout("https://e.test", {}, { nombreServicio: "otro" });
      }
      expect(estadoInterruptor("otro").abierto).toBe(false);
    });
  });
});

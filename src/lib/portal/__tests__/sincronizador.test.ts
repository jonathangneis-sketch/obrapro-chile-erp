// @vitest-environment jsdom
/** Cola sin señal: lo que el servidor rechaza no se pierde ni se reintenta en bucle. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { useSincronizadorOffline } from "@/hooks/useSincronizadorOffline";
import {
  guardarMarcaOffline,
  limpiarColaOffline,
  obtenerMarcasOffline,
  obtenerMarcasRechazadas,
} from "../colaOffline";

const marca = () =>
  guardarMarcaOffline({
    trabajadorId: "t1",
    tipo: "entrada",
    timestampOfflineMs: Date.UTC(2026, 11, 29, 11, 0),
    geolocalizacion: null,
  });
const respuesta = (status: number, error = "No se aceptó.") =>
  new Response(JSON.stringify({ error }), { status });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function montarHook<T>(hook: () => T): { result: { current: T } } {
  const result = {} as { current: T };
  const Sonda = () => {
    result.current = hook();
    return null;
  };
  act(() => createRoot(document.createElement("div")).render(createElement(Sonda)));
  return { result };
}

// Sin `act` durante la espera: agruparía los renders y escondería un bucle de reenvíos.
async function esperar() {
  const global = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  global.IS_REACT_ACT_ENVIRONMENT = false;
  await new Promise<void>((r) => setTimeout(r, 150));
  global.IS_REACT_ACT_ENVIRONMENT = true;
}

beforeEach(async () => {
  await limpiarColaOffline();
});

describe("useSincronizadorOffline", () => {
  it("un 422 deja la marca como no registrada, con motivo, hasta descartarla", async () => {
    const { id } = await marca();
    const authFetch = vi.fn(async () => respuesta(422, "Sin obra asignada."));
    const { result } = montarHook(() => useSincronizadorOffline({ authFetch, trabajadorId: "t1" }));

    await esperar();
    expect(result.current.marcasRechazadas).toHaveLength(1);
    expect(result.current.marcasRechazadas[0].rechazo?.motivo).toBe("Sin obra asignada.");
    expect(result.current.pendientes).toBe(0);
    expect(authFetch).toHaveBeenCalledTimes(1);
    expect(await obtenerMarcasRechazadas("t1")).toHaveLength(1);

    await act(() => result.current.descartarRechazada(id));
    expect(result.current.marcasRechazadas).toHaveLength(0);
    expect(await obtenerMarcasRechazadas("t1")).toHaveLength(0);
  });

  it("un 429 conserva la marca pendiente y no la reenvía en bucle", async () => {
    await marca();
    // Con la demora de una red real: sin ella React junta los renders.
    const authFetch = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 10));
      return respuesta(429);
    });
    const { result } = montarHook(() => useSincronizadorOffline({ authFetch, trabajadorId: "t1" }));

    await esperar();
    expect(authFetch).toHaveBeenCalledTimes(1);
    expect(result.current.pendientes).toBe(1);
    expect(await obtenerMarcasOffline("t1")).toHaveLength(1);
  });

  it("dos montajes a la vez no envían la misma marca dos veces", async () => {
    await marca();
    const authFetch = vi.fn(async () => new Response("{}", { status: 200 }));
    montarHook(() => {
      useSincronizadorOffline({ authFetch, trabajadorId: "t1" });
      useSincronizadorOffline({ authFetch, trabajadorId: "t1" });
    });

    await esperar();
    expect(await obtenerMarcasOffline("t1")).toHaveLength(0);
    expect(authFetch).toHaveBeenCalledTimes(1);
  });
});

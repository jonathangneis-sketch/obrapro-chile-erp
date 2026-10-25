// @vitest-environment jsdom
/**
 * useEstadoHerramienta — la pantalla nunca debe quedar «cargando» para siempre.
 *
 * Deuda del piloto de ingeniería (Oleada 3, punto 0): sin Firebase el hook
 * dejaba `cargando` en `true`. Estas pruebas fijan el contrato:
 *  - sin proyecto devuelve el valor inicial y termina de cargar;
 *  - si el servicio falla, igual termina de cargar y mantiene el valor inicial;
 *  - si el servicio responde, adopta el estado remoto y termina de cargar.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));

const cargar = vi.fn();
vi.mock("@/lib/services/estadoHerramientaService", () => ({
  HerramientaId: {},
  estadoHerramientaService: {
    cargar: (...args: unknown[]) => cargar(...args),
    guardar: vi.fn(async () => ({ version: 1 })),
  },
}));

import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Resultado = ReturnType<typeof useEstadoHerramienta<{ n: number }>>;

function montar(proyectoId: string | null) {
  const contenedor = document.createElement("div");
  const raiz: Root = createRoot(contenedor);
  let resultado: Resultado | null = null;

  function Sonda() {
    resultado = useEstadoHerramienta<{ n: number }>(
      proyectoId,
      "flujo-electrico",
      { n: 0 },
    );
    return null;
  }

  act(() => {
    raiz.render(createElement(Sonda));
  });

  return {
    get actual() {
      return resultado as Resultado;
    },
    desmontar: () => act(() => raiz.unmount()),
  };
}

async function dejarCorrer() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
}

describe("useEstadoHerramienta", () => {
  beforeEach(() => {
    cargar.mockReset();
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it("sin proyecto termina de cargar con el valor inicial", async () => {
    const vista = montar(null);
    await dejarCorrer();
    expect(vista.actual.cargando).toBe(false);
    expect(vista.actual.estado).toEqual({ n: 0 });
    vista.desmontar();
  });

  it("si la carga falla, termina de cargar y conserva el valor inicial", async () => {
    cargar.mockRejectedValueOnce(new Error("sin conexión"));
    const vista = montar("proy-1");
    await dejarCorrer();
    expect(vista.actual.cargando).toBe(false);
    expect(vista.actual.estado).toEqual({ n: 0 });
    vista.desmontar();
  });

  it("adopta el estado remoto cuando la carga responde", async () => {
    cargar.mockResolvedValueOnce({
      estado: {
        data: { n: 7 },
        version: 3,
        versionMotor: "1.0",
        actualizadoEn: "2026-10-25T00:00:00.000Z",
        actualizadoPor: "u1",
      },
      origen: "remoto",
    });
    const vista = montar("proy-1");
    await dejarCorrer();
    expect(vista.actual.cargando).toBe(false);
    expect(vista.actual.estado).toEqual({ n: 7 });
    expect(vista.actual.version).toBe(3);
    vista.desmontar();
  });
});

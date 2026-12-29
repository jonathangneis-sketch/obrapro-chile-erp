// @vitest-environment jsdom
/** Lo que el trabajador ve de su cola: pendiente al fallar el envío y «no registrada». */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  guardarMarcaOffline,
  limpiarColaOffline,
  marcarRechazoOffline,
} from "@/lib/portal/colaOffline";
import { MarcarAsistencia } from "../MarcarAsistencia";

const global = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };

async function esperar() {
  global.IS_REACT_ACT_ENVIRONMENT = false;
  await new Promise<void>((r) => setTimeout(r, 100));
  global.IS_REACT_ACT_ENVIRONMENT = true;
}

function montar(props: Partial<React.ComponentProps<typeof MarcarAsistencia>>) {
  const raiz = document.createElement("div");
  act(() =>
    createRoot(raiz).render(
      <MarcarAsistencia
        opciones={["entrada"]}
        authFetch={async () => new Response("{}")}
        trabajadorId="t1"
        onMarcada={() => {}}
        {...props}
      />,
    ),
  );
  const tocar = async (texto: RegExp) => {
    const boton = [...raiz.querySelectorAll("button")].find((b) => texto.test(b.textContent ?? ""));
    act(() => boton!.click());
    await esperar();
  };
  return { raiz, tocar };
}

beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  await limpiarColaOffline();
});

describe("MarcarAsistencia: cola sin señal", () => {
  it("si el envío falla por la red, la marca se ve como pendiente", async () => {
    const authFetch = vi.fn(async (): Promise<Response> => {
      throw new TypeError("Failed to fetch");
    });
    const { raiz, tocar } = montar({ authFetch });
    await tocar(/^Marcar entrada/);
    await tocar(/Sí, marcar/);
    expect(raiz.textContent).toContain("1 marca pendiente");
  });

  it("muestra la marca no registrada aunque ya no haya nada que marcar", async () => {
    const { id } = await guardarMarcaOffline({
      trabajadorId: "t1",
      tipo: "salida",
      timestampOfflineMs: Date.UTC(2026, 11, 29, 21, 0),
      geolocalizacion: null,
    });
    await marcarRechazoOffline(id, "Sin obra asignada.");
    const { raiz } = montar({ opciones: [] });
    await esperar();
    expect(raiz.textContent).toContain("No registrada: salida, 29-12-2026");
    expect(raiz.textContent).toContain("Sin obra asignada.");
    expect(raiz.querySelector('a[href^="mailto:"]')).not.toBeNull();
  });
});

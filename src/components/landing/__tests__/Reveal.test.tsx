// @vitest-environment node
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ reducir: null as boolean | null }));

vi.mock("framer-motion", async (importOriginal) => {
  const real = await importOriginal<typeof import("framer-motion")>();
  return { ...real, useReducedMotion: () => h.reducir };
});

import { Reveal } from "../Reveal";

describe("Reveal", () => {
  beforeEach(() => {
    h.reducir = null;
  });

  it("el HTML inicial es el mismo con o sin preferencia de menos movimiento (sin diferencia de hidratacion)", () => {
    h.reducir = null; // servidor: aun no conoce la preferencia
    const servidor = renderToString(<Reveal>hola</Reveal>);
    h.reducir = true; // cliente de quien pidio menos movimiento
    const clienteReducido = renderToString(<Reveal>hola</Reveal>);
    h.reducir = false;
    const clienteNormal = renderToString(<Reveal>hola</Reveal>);
    expect(clienteReducido).toBe(servidor);
    expect(clienteNormal).toBe(servidor);
  });

  it("parte oculto y desplazado 12 px, sin importar la preferencia", () => {
    h.reducir = true;
    const html = renderToString(<Reveal>hola</Reveal>);
    expect(html).toContain("opacity:0");
    expect(html).toContain("translateY(12px)");
  });
});

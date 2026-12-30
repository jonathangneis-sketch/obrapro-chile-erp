// @vitest-environment jsdom
/**
 * B2BButton ya no se deja repintar en línea: un `style` con fondo naranja,
 * esquinas redondeadas o sombra hacía que el mismo botón se viera distinto en
 * cada pantalla. Solo se respeta lo que no cambia su identidad (ancho, margen).
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { B2BButton } from "@/components/b2b/B2BButton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
function render(el: React.ReactElement) {
  const c = document.createElement("div");
  document.body.appendChild(c);
  raiz = createRoot(c);
  act(() => raiz!.render(el));
  return c.querySelector("button") as HTMLButtonElement;
}
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = "";
});

describe("B2BButton: identidad única", () => {
  it("descarta fondo, borde, radio, sombra y tipografía en línea; conserva el ancho", () => {
    const b = render(
      createElement(
        B2BButton,
        {
          style: {
            background: "var(--primary)",
            borderRadius: 12,
            boxShadow: "0 4px 16px red",
            fontSize: 13,
            width: 200,
          },
        },
        "Guardar",
      ),
    );
    expect(b.style.background).toBe("");
    expect(b.style.borderRadius).toBe("");
    expect(b.style.boxShadow).toBe("");
    expect(b.style.fontSize).toBe("");
    expect(b.style.width).toBe("200px");
    expect(b.className).toContain("bg-[var(--text-primary)]");
  });

  it("un fondo transparente en línea se traduce a la variante ghost, no a un botón de tinta", () => {
    const b = render(
      createElement(B2BButton, { style: { background: "transparent", border: "none" } }, "x"),
    );
    expect(b.className).toContain("bg-transparent");
  });

  it("un fondo claro con borde se traduce a outline", () => {
    const b = render(
      createElement(
        B2BButton,
        { style: { background: "var(--bg-surface)", border: "1px solid var(--border-default)" } },
        "x",
      ),
    );
    // Outline del estilo sereno: relleno gris suave, no tinta.
    expect(b.className).toContain("bg-[var(--bg-relleno)]");
    expect(b.className).not.toContain("bg-[var(--text-primary)] text-");
  });

  it("la variante explícita manda sobre la inferida", () => {
    const b = render(
      createElement(B2BButton, { variant: "peligro", style: { background: "transparent" } }, "x"),
    );
    expect(b.className).toContain("bg-[var(--status-error)]");
  });
});

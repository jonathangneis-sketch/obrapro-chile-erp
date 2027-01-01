// @vitest-environment jsdom
/**
 * Kit canónico: B2BModal (accesible y con un solo espaciado) y B2BButton
 * (tamaños fijos, estado «cargando» que bloquea el doble envío).
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { B2BButton, TAMANOS_BOTON } from "@/components/b2b/B2BButton";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BPanel, RELLENO_PANEL } from "@/components/b2b/B2BPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
function render(el: React.ReactElement) {
  const c = document.createElement("div");
  document.body.appendChild(c);
  raiz = createRoot(c);
  act(() => raiz!.render(el));
  return c;
}
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = "";
});

describe("B2BModal", () => {
  it("abierto: diálogo con título, descripción, cuerpo y pie con el espaciado canónico", async () => {
    render(
      createElement(B2BModal, {
        abierto: true,
        onCerrar: () => {},
        titulo: "Carta de aviso",
        descripcion: "Art. 162 CT",
        pie: createElement(B2BButton, null, "Emitir"),
      }, createElement("p", null, "contenido")),
    );
    await act(async () => {});
    const dialogo = document.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(dialogo!.textContent).toContain("Carta de aviso");
    expect(dialogo!.textContent).toContain("Art. 162 CT");
    // Cuadrícula de 8 puntos (1-ene-2027): cabecera y pie 24/16 px, cuerpo 24 px.
    expect(dialogo!.innerHTML).toContain("px-6 py-4");
    expect(dialogo!.innerHTML).toContain("p-6");
    expect(dialogo!.className).toMatch(/rounded-3xl/);
    expect(dialogo!.className).toMatch(/shadow-modal/);
  });

  it("cerrar con el botón llama a onCerrar", async () => {
    const onCerrar = vi.fn();
    render(createElement(B2BModal, { abierto: true, onCerrar, titulo: "X" }));
    await act(async () => {});
    const cerrar = document.querySelector('[aria-label="Cerrar"]') as HTMLButtonElement;
    await act(async () => cerrar.click());
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it("cerrado: no dibuja nada", () => {
    render(createElement(B2BModal, { abierto: false, onCerrar: () => {}, titulo: "X" }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe("B2BButton y B2BPanel", () => {
  it("tamaño md por defecto (40 px) y cargando bloquea el clic", () => {
    const onClick = vi.fn();
    const c = render(createElement(B2BButton, { cargando: true, onClick }, "Guardar"));
    const b = c.querySelector("button")!;
    expect(b.className).toContain(TAMANOS_BOTON.md);
    expect(b.disabled).toBe(true);
    expect(b.getAttribute("aria-busy")).toBe("true");
    b.click();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("variante peligro usa el token de error, no un color fijo", () => {
    const c = render(createElement(B2BButton, { variant: "peligro" }, "Eliminar"));
    expect(c.querySelector("button")!.className).toContain("var(--status-error)");
  });

  it("relleno del panel sale de la escala canónica", () => {
    const c = render(createElement(B2BPanel, { relleno: "normal" }, "x"));
    expect(c.firstElementChild!.className).toContain(RELLENO_PANEL.normal);
  });
});

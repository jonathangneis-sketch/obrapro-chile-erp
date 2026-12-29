/**
 * Apoyo mínimo para probar pantallas con react-dom: @testing-library/dom no está
 * instalado en el proyecto y no se agregan dependencias por una prueba.
 */
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raices: { root: Root; el: HTMLElement }[] = [];

export async function montarPantalla(ui: ReactElement): Promise<HTMLElement> {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  raices.push({ root, el });
  await act(async () => root.render(ui));
  return el;
}

export function desmontarTodo() {
  for (const { root, el } of raices) {
    act(() => root.unmount());
    el.remove();
  }
  raices = [];
}

export const texto = () => document.body.textContent ?? "";

export const boton = (nombre: string): HTMLButtonElement | null =>
  [...document.querySelectorAll("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === nombre,
  ) ?? null;

/** Control por aria-label o por el inicio del texto de su etiqueta. */
export function campo(rotulo: string): HTMLInputElement {
  const directo = document.querySelector<HTMLInputElement>(`[aria-label="${rotulo}"]`);
  if (directo) return directo;
  const label = [...document.querySelectorAll("label")].find((l) => l.textContent?.trim().startsWith(rotulo));
  const control = label?.control ?? (label?.htmlFor ? document.getElementById(label.htmlFor) : null);
  if (!control) throw new Error(`No hay un campo «${rotulo}»`);
  return control as HTMLInputElement;
}

export async function tocar(elemento: HTMLElement | string) {
  const el = typeof elemento === "string" ? boton(elemento) : elemento;
  if (!el) throw new Error(`No hay un botón «${String(elemento)}»`);
  await act(async () => el.click());
}

export async function escribir(rotulo: string, valor: string) {
  const el = campo(rotulo);
  await act(async () => {
    // Setter nativo: React ignora el cambio si se asigna `value` directamente.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

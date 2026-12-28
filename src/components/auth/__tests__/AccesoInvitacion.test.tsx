// @vitest-environment jsdom
/** Aceptar una invitación sin cuenta de Google (hallazgo H11: antes no se podía). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  signInWithGoogle: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  resetPassword: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h }));
vi.mock("sonner", () => ({ toast: { error: h.error, success: vi.fn() } }));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: unknown; href: string }) => createElement("a", { href }, children as never),
}));

import { AccesoInvitacion } from "../AccesoInvitacion";

let caja: HTMLDivElement;
let raiz: Root;
const campo = (id: string) => caja.querySelector<HTMLInputElement>(`#${id}`);
const boton = (texto: string) =>
  [...caja.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto)!;
const escribir = (id: string, valor: string) =>
  act(() => {
    const el = campo(id)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const enviar = () =>
  act(async () => {
    caja.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

beforeEach(async () => {
  vi.clearAllMocks();
  h.signUpWithEmail.mockResolvedValue(undefined);
  h.signInWithEmail.mockResolvedValue({});
  caja = document.createElement("div");
  document.body.append(caja);
  raiz = createRoot(caja);
  await act(async () => raiz.render(createElement(AccesoInvitacion, { correoInvitado: "ana@obra.cl" })));
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  caja.remove();
});

describe("AccesoInvitacion", () => {
  it("crea la cuenta con el correo invitado, que no se puede cambiar", async () => {
    expect(campo("inv-correo")!.readOnly).toBe(true);
    escribir("inv-nombre", " Ana Rojas ");
    escribir("inv-clave", "Hormigon-2026-H30");
    await enviar();
    expect(h.signUpWithEmail).toHaveBeenCalledWith("ana@obra.cl", "Hormigon-2026-H30", "Ana Rojas");
    expect(h.error).not.toHaveBeenCalled();
  });

  it("clave débil: avisa y no crea la cuenta", async () => {
    escribir("inv-clave", "123");
    await enviar();
    expect(h.signUpWithEmail).not.toHaveBeenCalled();
    expect(h.error).toHaveBeenCalled();
  });

  it("quien ya tiene cuenta entra con su contraseña, sin exigirle el formato nuevo", async () => {
    await act(async () => boton("Ya tengo cuenta").click());
    expect(campo("inv-nombre")).toBeNull();
    escribir("inv-clave", "antigua");
    await enviar();
    expect(h.signInWithEmail).toHaveBeenCalledWith("ana@obra.cl", "antigua");
  });

  it("si el servidor rechaza, muestra el motivo y se puede reintentar", async () => {
    h.signUpWithEmail.mockRejectedValue(new Error("El correo ya está en uso."));
    escribir("inv-clave", "Hormigon-2026-H30");
    await enviar();
    expect(h.error).toHaveBeenCalled();
    expect(boton("Crear mi cuenta").disabled).toBe(false);
  });

  it("Google sigue disponible y cada campo tiene su etiqueta", async () => {
    await act(async () => boton("Continuar con Google").click());
    expect(h.signInWithGoogle).toHaveBeenCalled();
    for (const id of ["inv-nombre", "inv-correo", "inv-clave"]) {
      expect(caja.querySelector(`label[for="${id}"]`)).not.toBeNull();
    }
  });
});

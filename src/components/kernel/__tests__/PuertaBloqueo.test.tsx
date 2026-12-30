// @vitest-environment jsdom
/** El bloqueo tapa todo el panel: menú, buscador y avisos incluidos. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const AHORA = Math.floor(Date.now() / 1000);
let authTime = AHORA;
const usuario = {
  uid: "u1",
  email: "persona@empresa.test",
  providerData: [{ providerId: "password" }],
  getIdTokenResult: vi.fn(async () => ({ claims: { auth_time: authTime } })),
};
const reautenticar = vi.fn();
const subirCola = vi.fn(async () => ({ synced: 0 }));
vi.mock("firebase/auth", () => ({
  EmailAuthProvider: { credential: (correo: string, clave: string) => ({ correo, clave }) },
  reauthenticateWithCredential: (...a: unknown[]) => reautenticar(...a),
  sendPasswordResetEmail: vi.fn(),
}));
vi.mock("@/lib/firebase", () => ({ get auth() { return { currentUser: usuario }; } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: usuario, sincronizarSesionServidor: vi.fn() }) }));
vi.mock("@/lib/services/offlineQueueService", () => ({ processOfflineQueue: () => subirCola() }));
vi.mock("../DashboardShell", () => ({ LoadingScreen: () => <p>Cargando…</p>, getClientCookie: () => undefined }));

import { PuertaBloqueo } from "../PuertaBloqueo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let raiz: Root;
const montar = async (tactil = false) => {
  vi.stubGlobal("matchMedia", () => ({ matches: tactil }));
  raiz = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => {
    raiz.render(<PuertaBloqueo><nav>Menú de Edificio Norte</nav></PuertaBloqueo>);
  });
};
const texto = () => document.body.textContent ?? "";

beforeEach(() => { localStorage.clear(); authTime = AHORA; reautenticar.mockReset(); subirCola.mockClear(); });
afterEach(() => { act(() => raiz.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); });

describe("PuertaBloqueo", () => {
  it("con uso reciente muestra el panel", async () => {
    await montar();
    expect(texto()).toBe("Menú de Edificio Norte");
  });

  it("sin uso por 31 minutos no monta nada del panel, tampoco el menú", async () => {
    authTime = AHORA - 31 * 60;
    await montar();
    expect(texto()).toContain("Sesión bloqueada");
    expect(texto()).not.toContain("Edificio Norte");
  });

  it("con la contraseña correcta vuelve el panel y se sube lo que quedó en cola", async () => {
    authTime = AHORA - 31 * 60;
    await montar();
    reautenticar.mockImplementation(async () => { authTime = Math.floor(Date.now() / 1000); });
    await act(async () => {
      const campo = document.querySelector("input")!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, "clave");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { document.querySelector<HTMLButtonElement>("button[type=submit]")!.click(); });
    expect(texto()).toBe("Menú de Edificio Norte");
    expect(subirCola).toHaveBeenCalledTimes(1);
  });

  it("con la contraseña mala sigue bloqueado y lo explica", async () => {
    authTime = AHORA - 31 * 60;
    await montar();
    reautenticar.mockRejectedValue(Object.assign(new Error(), { code: "auth/wrong-password" }));
    await act(async () => {
      const campo = document.querySelector("input")!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, "mala");
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => { document.querySelector<HTMLButtonElement>("button[type=submit]")!.click(); });
    expect(texto()).toContain("La contraseña no es correcta.");
    expect(texto()).not.toContain("Edificio Norte");
  });

  it("en celular o tablet no bloquea", async () => {
    authTime = AHORA - 24 * 60 * 60;
    await montar(true);
    expect(texto()).toBe("Menú de Edificio Norte");
  });
});

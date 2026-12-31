// @vitest-environment jsdom
/** La sesión del portal vence; sin señal o con marcas por enviar no se pierde la asistencia. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ salir: vi.fn(async () => {}), replace: vi.fn(), pendientes: vi.fn(), ruta: "/portal/remuneraciones" }));
const usuario = { uid: "w1", toJSON: () => ({}), getIdTokenResult: async () => ({ claims: { auth_time: Math.floor(Date.now() / 1000) } }) };
vi.mock("next/navigation", () => ({ usePathname: () => m.ruta, useRouter: () => router }));
const router = { replace: m.replace };
vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));
vi.mock("@/hooks/usePortalSession", () => ({
  usePortalSession: () => ({ user: usuario, cargando: false, debeCambiarClave: false, salir: m.salir }),
}));
vi.mock("@/lib/portal/colaOffline", () => ({ contarPendientesOffline: (...a: unknown[]) => m.pendientes(...a) }));
vi.mock("@/components/portal/ui", () => ({ CargandoPagina: () => <p>Cargando…</p> }));

import { PortalGuard } from "../PortalGuard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let raiz: Root;
const MIN = 60 * 1000;
const sesion = (inactivoMin: number, ingresoMin = inactivoMin) => {
  localStorage.setItem("portal:ultimaActividad", String(Date.now() - inactivoMin * MIN));
  localStorage.setItem("portal:ingreso", String(Date.now() - ingresoMin * MIN));
};
const montar = async () => {
  raiz = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => { raiz.render(<PortalGuard><p>Sueldo líquido</p></PortalGuard>); });
  await act(async () => {});
};
const texto = () => document.body.textContent ?? "";
const senal = (hay: boolean) => Object.defineProperty(navigator, "onLine", { value: hay, configurable: true });

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  m.ruta = "/portal/remuneraciones";
  m.pendientes.mockResolvedValue(0);
  senal(true);
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
});
afterEach(() => { act(() => raiz.unmount()); document.body.innerHTML = ""; vi.unstubAllGlobals(); });

describe("caducidad de la sesión del portal", () => {
  it("con uso reciente muestra la página", async () => {
    sesion(1);
    await montar();
    expect(texto()).toBe("Sueldo líquido");
    expect(m.salir).not.toHaveBeenCalled();
  });

  it("tras 15 minutos sin uso cierra la sesión y no muestra la liquidación", async () => {
    sesion(16);
    await montar();
    expect(texto()).not.toContain("Sueldo");
    expect(m.salir).toHaveBeenCalled();
  });

  it("a las 12 horas cierra aunque se haya usado recién y queden marcas", async () => {
    sesion(1, 12 * 60 + 1);
    m.pendientes.mockResolvedValue(2);
    await montar();
    expect(m.salir).toHaveBeenCalled();
  });

  it("sin señal no cierra: solo deja Asistencia", async () => {
    sesion(60);
    senal(false);
    await montar();
    expect(m.salir).not.toHaveBeenCalled();
    expect(texto()).not.toContain("Sueldo");
    expect(m.replace).toHaveBeenCalledWith("/portal/asistencia");
  });

  it("con señal aparente pero sin llegar al servidor tampoco cierra", async () => {
    sesion(60);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await montar();
    expect(m.salir).not.toHaveBeenCalled();
  });

  it("con marcas por enviar no cierra y Asistencia queda montada para enviarlas", async () => {
    sesion(20);
    m.pendientes.mockResolvedValue(1);
    m.ruta = "/portal/asistencia";
    await montar();
    expect(m.salir).not.toHaveBeenCalled();
    expect(texto()).toBe("Sueldo líquido");
  });

  it("tocar la pantalla después de vencida no revive la sesión", async () => {
    sesion(1);
    await montar();
    const reloj = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 16 * MIN);
    await act(async () => { window.dispatchEvent(new Event("pointerdown")); });
    await act(async () => {});
    expect(m.salir).toHaveBeenCalled();
    reloj.mockRestore();
  });
});

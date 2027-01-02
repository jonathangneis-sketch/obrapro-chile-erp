// @vitest-environment jsdom
/**
 * Auditoría etapa 2 (prevención): el guardado del módulo SSO fallaba en
 * silencio (solo console.error). Un error que no es de red —p. ej. permiso
 * denegado— ahora se muestra; la falta de señal sigue sin aviso (hay respaldo).
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));
const toastWarning = vi.fn();
vi.mock("sonner", () => ({ toast: { warning: (...a: unknown[]) => toastWarning(...a) } }));

const cargar = vi.fn();
const guardar = vi.fn();
vi.mock("@/lib/services/estadoHerramientaService", () => ({
  HerramientaId: {},
  estadoHerramientaService: {
    cargar: (...a: unknown[]) => cargar(...a),
    guardar: (...a: unknown[]) => guardar(...a),
  },
}));

import {
  MENSAJE_NO_CARGADO,
  MENSAJE_NO_GUARDADO,
  esFallaDeRed,
  useEstadoHerramienta,
} from "@/hooks/useEstadoHerramienta";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type R = ReturnType<typeof useEstadoHerramienta<{ n: number }>>;

function montar() {
  const raiz: Root = createRoot(document.createElement("div"));
  let r: R | null = null;
  function Sonda() {
    r = useEstadoHerramienta<{ n: number }>("p1", "sso", { n: 0 }, { debounceMs: 5 });
    return null;
  }
  act(() => raiz.render(createElement(Sonda)));
  return { get h() { return r as R; }, desmontar: () => act(() => raiz.unmount()) };
}

const esperar = (ms = 20) => act(async () => { await new Promise((res) => setTimeout(res, ms)); });

describe("useEstadoHerramienta — avisos de guardado y carga", () => {
  beforeEach(() => {
    toastWarning.mockReset();
    cargar.mockReset();
    guardar.mockReset();
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("permiso denegado al guardar: avisa que no se guardó", async () => {
    cargar.mockResolvedValueOnce({ estado: null, origen: "remoto" });
    guardar.mockRejectedValueOnce(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));
    const vista = montar();
    await esperar();
    act(() => vista.h.setEstado({ n: 1 }));
    await esperar();
    expect(toastWarning).toHaveBeenCalledWith(MENSAJE_NO_GUARDADO, expect.anything());
    vista.desmontar();
  });

  it("falla de carga que no es de red: avisa", async () => {
    cargar.mockRejectedValueOnce(Object.assign(new Error("denegado"), { code: "permission-denied" }));
    const vista = montar();
    await esperar();
    expect(toastWarning).toHaveBeenCalledWith(MENSAJE_NO_CARGADO, expect.anything());
    vista.desmontar();
  });

  it("sin señal no se avisa (queda en el respaldo)", () => {
    expect(esFallaDeRed(Object.assign(new Error("x"), { code: "unavailable" }))).toBe(true);
    expect(esFallaDeRed(new TypeError("Failed to fetch"))).toBe(true);
    expect(esFallaDeRed(Object.assign(new Error("x"), { code: "permission-denied" }))).toBe(false);
  });
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** renderHook mínimo (no está instalado @testing-library/dom). */
async function montar<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  function Sonda() {
    result.current = hook();
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(createElement(Sonda)));
  await act(async () => new Promise((r) => setTimeout(r, 20)));
  return { result, desmontar: () => act(async () => root.unmount()) };
}

const estado = vi.hoisted(() => ({ rol: "BODEGUERO" }));
const listarDotacion = vi.hoisted(() => vi.fn(async () => [{ id: "t1" }]));
const usuario = vi.hoisted(() => ({ uid: "u1", isAnonymous: false }));
const sesiones = vi.hoisted(() => new Map<string, unknown>());

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => {
    // Misma referencia por rol: el hook depende de `sesion`.
    if (!sesiones.has(estado.rol)) {
      sesiones.set(estado.rol, { organizationId: "org1", rolAplicacion: estado.rol });
    }
    return { user: usuario, sesion: sesiones.get(estado.rol), loading: false };
  },
}));
vi.mock("@/lib/services/dotacionClient", () => ({ listarDotacion }));
vi.mock("@/lib/repositories/AsistenciaRepository", () => ({
  asistenciaRepository: { getMarcajesPorFecha: vi.fn(async () => []) },
}));

import { useAsistenciaHoy } from "../useAsistenciaHoy";

describe("useAsistenciaHoy según el rol", () => {
  beforeEach(() => listarDotacion.mockClear());

  it("bodega no ve la dotación: no pregunta al servidor y el panel queda oculto", async () => {
    estado.rol = "BODEGUERO";
    const { result, desmontar } = await montar(() => useAsistenciaHoy());
    expect(result.current.loading).toBe(false);
    expect(result.current.disponible).toBe(false);
    expect(listarDotacion).not.toHaveBeenCalled();
    await desmontar();
  });

  it("jefe de terreno sí la ve", async () => {
    estado.rol = "JEFE_TERRENO";
    const { result, desmontar } = await montar(() => useAsistenciaHoy());
    expect(result.current.dotacionEsperada).toBe(1);
    expect(listarDotacion).toHaveBeenCalled();
    await desmontar();
  });
});

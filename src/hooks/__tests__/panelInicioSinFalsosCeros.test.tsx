// @vitest-environment jsdom
/**
 * Auditoría de coherencia (27-dic-2026), hallazgos A-03 y A-04.
 *
 * - A-04: ante una falla de carga, el inicio mostraba $0 y "0 facturas vencidas",
 *   que se leen como "no hay deuda". Ahora el hook expone `error` y la pantalla
 *   muestra "—".
 * - A-03: el contador de "Riesgos y calidad" sumaba RDI, una colección que nada
 *   escribe (siempre 0). Ahora solo cuenta no conformidades, y si la carga falla
 *   lo marca como conteo parcial en vez de mostrar 0.
 *
 * Datos falsos; sin Firestore real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderHook<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  const el = document.createElement("div");
  let root: Root;
  function Probe() {
    result.current = hook();
    return null;
  }
  act(() => {
    root = createRoot(el);
    root.render(createElement(Probe));
  });
  return { result, unmount: () => act(() => root.unmount()) };
}

async function esperar(cond: () => boolean, intentos = 60) {
  for (let i = 0; i < intentos; i++) {
    if (cond()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
  throw new Error("La condición no se cumplió a tiempo");
}

const h = vi.hoisted(() => ({
  facturas: vi.fn(),
  ncs: vi.fn(),
  cuentas: vi.fn(),
  sesion: { organizationId: "org-1", rolAplicacion: "CONTADOR" },
  // Referencia estable: los hooks dependen de `user` en sus efectos.
  user: { uid: "u-1", isAnonymous: false },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: h.user,
    sesion: h.sesion,
    loading: false,
  }),
}));
vi.mock("@/lib/repositories/DashboardRepository", () => ({
  DashboardRepository: {
    getFinanzasFacturacion: (...a: unknown[]) => h.facturas(...a),
    getCuentasPorCobrarPendientes: (...a: unknown[]) => h.cuentas(...a),
    leerNoConformidades: (...a: unknown[]) => h.ncs(...a),
    getRdis: vi.fn(async () => {
      throw new Error("getRdis no debe llamarse: nada escribe esa colección");
    }),
  },
}));

import { useFinanzasDashboard } from "../useFinanzasDashboard";
import { useRiesgosKPIs } from "../useRiesgosKPIs";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.cuentas.mockResolvedValue([]);
  h.sesion = { organizationId: "org-1", rolAplicacion: "CONTADOR" };
});
afterEach(() => vi.restoreAllMocks());

describe("useFinanzasDashboard: una falla de carga no se disfraza de cero", () => {
  it("si la lectura de facturas falla, expone error en vez de ceros silenciosos", async () => {
    h.facturas.mockRejectedValue(new Error("network down"));
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.error).toBe(true);
    unmount();
  });

  it("también cuando las reglas niegan la lectura (permission-denied)", async () => {
    h.facturas.mockRejectedValue(new Error("Missing or insufficient permissions"));
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.error).toBe(true);
    unmount();
  });

  it("con datos correctos no hay error y suma lo pendiente", async () => {
    h.facturas.mockResolvedValue([
      { tipo: "Emitida", estado: "Pendiente", monto: 10_000_000 },
      { tipo: "Emitida", estado: "Pendiente", monto: 5_000_000 },
    ]);
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.error).toBe(false);
    expect(result.current.pendienteCobro).toBe(15_000_000);
    unmount();
  });

  it("cuenta facturas y EDP en mora, sin duplicar el EDP ya facturado", async () => {
    h.facturas.mockResolvedValue([
      { id: "f1", tipo: "Emitida", estado: "Pendiente", monto: 1, fechaVencimiento: "2020-01-31", edpId: "e1" },
      { id: "f2", tipo: "Recibida", estado: "Pendiente", monto: 1, fechaVencimiento: "2020-01-31" },
    ]);
    h.cuentas.mockResolvedValue([
      { id: "c1", edpId: "e1", estadoCobranza: "pendiente", fechaEmisionCxC: "2020-01-01" },
      { id: "c2", edpId: "e2", estadoCobranza: "pendiente", fechaEmisionCxC: "2020-01-01" },
    ]);
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.cobrosVencidos).toBe(2);
    unmount();
  });

  it("si no se leen las cuentas de EDP, los cobros vencidos quedan sin cifra (no 0)", async () => {
    h.facturas.mockResolvedValue([{ id: "f1", tipo: "Emitida", estado: "Pendiente", monto: 7 }]);
    h.cuentas.mockRejectedValue(new Error("permission-denied"));
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.cobrosVencidos).toBeNull();
    expect(result.current.pendienteCobro).toBe(7);
    unmount();
  });

  it("un rol sin Finanzas no es un error: simplemente no hay cifras que mostrar", async () => {
    h.sesion = { organizationId: "org-1", rolAplicacion: "BODEGUERO" };
    const { result, unmount } = renderHook(() => useFinanzasDashboard());
    await esperar(() => !result.current.loading);
    expect(result.current.error).toBe(false);
    expect(h.facturas).not.toHaveBeenCalled();
    unmount();
  });
});

describe("useRiesgosKPIs: solo no conformidades, y sin 0 falsos", () => {
  it("cuenta las abiertas y en revisión, y no consulta RDI", async () => {
    h.ncs.mockResolvedValue({
      items: [
        { estado: "Abierta", proyectoId: "p1" },
        { estado: "En revisión", proyectoId: "p1" },
        { estado: "Cerrada", proyectoId: "p2" },
      ],
      fuentesConError: [],
    });
    const { result, unmount } = renderHook(() => useRiesgosKPIs());
    await esperar(() => !result.current.loading);
    expect(result.current.ncrPendientes).toBe(2);
    expect(result.current.obraPrincipal).toEqual({ proyectoId: "p1", cantidad: 2 });
    expect(result.current.obrasConNcr).toBe(1);
    expect(result.current.incompleto).toBe(false);
    expect(result.current).not.toHaveProperty("rdiAbiertas");
    unmount();
  });

  it("si la carga falla se marca como conteo parcial, no como 0 limpio", async () => {
    h.ncs.mockRejectedValue(new Error("permission-denied"));
    const { result, unmount } = renderHook(() => useRiesgosKPIs());
    await esperar(() => !result.current.loading);
    expect(result.current.incompleto).toBe(true);
    unmount();
  });
});

// @vitest-environment jsdom
/**
 * «Por resolver hoy»: rol, plan, fallas de lectura, destino y costo.
 * Datos inventados; sin Firestore real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { calcularAlertas } from "@/lib/services/bodegaService";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  rol: "ADMIN",
  plan: { plan: "pro", loading: false, error: false } as { plan: string; loading: boolean; error: boolean },
  venc: { loading: false, error: null as string | null, alertas: [] as { nivel: string }[], pendientes: 0 },
  vencHabilitado: vi.fn(),
  ocs: vi.fn(),
  bodega: vi.fn(),
  calidad: vi.fn(),
  obra: { id: "p1", nombre: "Edificio Norte" } as { id: string; nombre: string } | null,
  user: { uid: "u1" },
}));

vi.mock("@/lib/firebase", () => ({ db: {}, auth: {} }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: h.user, loading: false, sesion: { organizationId: "org-1", rolAplicacion: h.rol } }),
}));
vi.mock("@/contexts/SubscriptionContext", () => ({ usePlanCompartido: () => h.plan }));
vi.mock("@/contexts/ProjectContext", () => ({ useProject: () => ({ activeProject: h.obra }) }));
vi.mock("@/hooks/useVencimientosRRHH", () => ({
  useVencimientosRRHH: (habilitado: boolean) => {
    h.vencHabilitado(habilitado);
    return h.venc;
  },
}));
vi.mock("@/lib/repositories/abastecimientoRepository", () => ({
  getOrdenesCompra: (...a: unknown[]) => h.ocs(...a),
}));
vi.mock("@/lib/repositories/bodegaRepository", () => ({
  getItemsBodega: (...a: unknown[]) => h.bodega(...a),
  subscribeItemsBodega: vi.fn(),
  subscribeMovimientos: vi.fn(),
}));

vi.mock("@/lib/repositories/CalidadTerrenoRepository", () => ({
  listarPendientesCalidad: (...a: unknown[]) => h.calidad(...a),
}));

import { FilaAccion } from "../AccionesInicio";
import { useFilasPorResolver } from "../useFilasPorResolver";

const items = [
  { id: "a", stockActual: 2, stockCritico: 5 },
  { id: "b", stockActual: 9, stockCritico: 5 },
  { id: "c", stockActual: 5, stockCritico: 5 },
];
const base = {
  tablero: {
    alertasPlazos: [],
    plazosDisponibles: true,
    partesDiariosPendientes: 0,
    partesDiariosDisponibles: true,
    primerPartePendiente: null,
    idsTodasLasObras: ["p1", "p2"],
  },
  finanzas: { error: false, cobrosVencidos: 4 as number | null },
  riesgos: { ncrPendientes: 0, obraPrincipal: null, obrasConNcr: 0, loading: false, incompleto: false },
  asistencia: { loading: false, disponible: true, sinMarca: 0 },
};
type Datos = typeof base;

let el: HTMLElement;
let root: Root;
function Prueba({ datos }: { datos: Datos }) {
  const r = useFilasPorResolver(datos as unknown as Parameters<typeof useFilasPorResolver>[0]);
  return [
    <p key="linea">{r.lineaOperativa}</p>,
    ...r.filas.map((f) => (
    <div key={f.id} data-id={f.id}>
      <FilaAccion icono={f.icono} etiqueta={f.etiqueta} detalle={f.detalle} lectura={f.lectura} href={f.href} />
    </div>
  )),
  ];
}
const linea = () => el.querySelector("p")?.textContent ?? "";
async function dibujar(cambios: Partial<Datos> = {}) {
  el = document.createElement("div");
  await act(async () => {
    root = createRoot(el);
    root.render(<Prueba datos={{ ...base, ...cambios }} />);
  });
}
const fila = (id: string) => el.querySelector(`[data-id="${id}"]`);
const ids = () => [...el.querySelectorAll("[data-id]")].map((x) => x.getAttribute("data-id"));

beforeEach(() => {
  h.rol = "ADMIN";
  h.plan = { plan: "pro", loading: false, error: false };
  h.venc = { loading: false, error: null, alertas: [], pendientes: 0 };
  h.obra = { id: "p1", nombre: "Edificio Norte" };
  h.vencHabilitado.mockReset();
  h.ocs.mockReset().mockResolvedValue([{ estado: "PENDIENTE_APROBACION" }, { estado: "PENDIENTE_APROBACION" }]);
  h.bodega.mockReset().mockResolvedValue(items);
  h.calidad.mockReset().mockResolvedValue({ probetasPorEnsayar: 2, probetasVencidas: 1, protocolosObservados: 0, desdeCache: false });
});
afterEach(() => act(() => root.unmount()));

describe("cifras y destinos", () => {
  it("compras y stock salen de las funciones de su pantalla y abren esa pantalla", async () => {
    await dibujar();
    expect(fila("cobros")?.textContent).toContain("4");
    expect(fila("cobros")?.querySelector("a")?.getAttribute("href")).toBe("/dashboard/finanzas/cxc");
    expect(fila("compras")?.textContent).toMatch(/2$/);
    expect(fila("compras")?.querySelector("a")?.getAttribute("href")).toContain("ordenes-compra?tab=pendientes");
    expect(fila("stock")?.textContent).toMatch(new RegExp(`Edificio Norte${calcularAlertas(items as never).length}$`));
    expect(fila("stock")?.querySelector("a")?.getAttribute("href")).toBe("/dashboard/abastecimiento/bodega-central");
    expect(linea()).toContain("4 cobros vencidos");
  });

  it("probetas suma por ensayar y vencidas de la obra activa, y no muestra un conteo sin señal", async () => {
    await dibujar();
    expect(h.calidad).toHaveBeenCalledWith("p1");
    expect(fila("probetas")?.textContent).toMatch(/Edificio Norte3$/);
    expect(fila("probetas")?.querySelector("a")?.getAttribute("href")).toBe("/dashboard/proyectos/p1/calidad?tab=hormigones");
    act(() => root.unmount());
    h.calidad.mockResolvedValue({ probetasPorEnsayar: 0, probetasVencidas: 0, protocolosObservados: 0, desdeCache: true });
    await dibujar();
    expect(fila("probetas")?.textContent).not.toMatch(/0$/);
  });

  it("vencimientos muestra el mismo desglose que los indicadores de su pantalla", async () => {
    h.venc = {
      loading: false,
      error: null,
      alertas: [{ nivel: "vencido" }, { nivel: "vencido" }, { nivel: "urgente" }, { nivel: "proximo" }],
      pendientes: 3,
    };
    await dibujar();
    expect(fila("vencimientos")?.textContent).toContain("2 vencidos · 1 urgente3");
  });

  it("no conformidades abre el control de calidad de la obra con más", async () => {
    await dibujar({
      riesgos: { ...base.riesgos, ncrPendientes: 5, obrasConNcr: 2, obraPrincipal: { proyectoId: "p2", cantidad: 3 } as never },
    });
    expect(fila("ncr")?.querySelector("a")?.getAttribute("href")).toBe("/dashboard/proyectos/p2/calidad");
    expect(fila("ncr")?.textContent).toContain("En 2 obras");
  });
});

describe("lecturas que fallan: nunca un cero", () => {
  it("dice que no se pudo leer y el encabezado no afirma que no hay pendientes", async () => {
    h.ocs.mockRejectedValue(new Error("permission-denied"));
    h.bodega.mockRejectedValue(new Error("red"));
    h.venc = { ...h.venc, error: "falló" };
    await dibujar({
      finanzas: { error: false, cobrosVencidos: null },
      riesgos: { ...base.riesgos, incompleto: true },
    });
    for (const id of ["cobros", "compras", "stock", "vencimientos", "ncr"]) {
      expect(fila(id)?.textContent, id).toContain("No se pudo leer");
      expect(fila(id)?.textContent, id).not.toMatch(/0$/);
    }
    expect(linea()).not.toContain("Sin pendientes");
  });
});

describe("rol y plan", () => {
  it("un jefe de terreno no ve finanzas, compras, bodega ni RR.HH., y no se consultan", async () => {
    h.rol = "JEFE_TERRENO";
    await dibujar();
    expect(ids()).toEqual(["dom", "partes", "ncr", "probetas"]);
    expect(h.ocs).not.toHaveBeenCalled();
    expect(h.bodega).not.toHaveBeenCalled();
    expect(h.vencHabilitado).toHaveBeenLastCalledWith(false);
  });

  it("con el plan gratis no aparecen ni se leen los módulos que no incluye", async () => {
    h.plan = { plan: "free", loading: false, error: false };
    await dibujar();
    expect(ids()).toEqual(["dom", "partes", "ncr", "probetas"]);
    expect(h.ocs).not.toHaveBeenCalled();
    expect(h.vencHabilitado).toHaveBeenLastCalledWith(false);
  });

  it("si no se pudo leer el plan, no afirma que no hay pendientes", async () => {
    h.plan = { plan: "free", loading: true, error: true };
    h.obra = null;
    await dibujar();
    expect(linea()).toMatch(/No se pudieron revisar/);
  });
});

describe("costo de lectura", () => {
  it("pide solo las OC pendientes y solo la bodega de la obra activa", async () => {
    await dibujar();
    expect(h.ocs).toHaveBeenCalledTimes(1);
    expect(h.ocs).toHaveBeenCalledWith("org-1", { estado: "PENDIENTE_APROBACION" });
    expect(h.bodega.mock.calls).toEqual([["p1"]]);
  });

  it("no lee la bodega de una obra que no es de esta empresa", async () => {
    h.obra = { id: "ajena", nombre: "Otra" };
    await dibujar();
    expect(fila("stock")).toBeNull();
    expect(h.bodega).not.toHaveBeenCalled();
  });
});

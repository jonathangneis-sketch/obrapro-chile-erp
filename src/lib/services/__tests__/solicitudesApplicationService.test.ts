import { describe, it, expect, vi, beforeEach } from "vitest";

const repo = vi.hoisted(() => ({
  getSolicitud: vi.fn(),
  createSolicitud: vi.fn(),
  updateSolicitud: vi.fn(),
  getCotizacion: vi.fn(),
  createCotizacion: vi.fn(),
  updateCotizacion: vi.fn(),
  adjudicarAtomico: vi.fn(),
  declararDesiertaAtomico: vi.fn(),
}));
vi.mock("@/lib/repositories/solicitudesRepository", () => repo);

import { SolicitudesApplicationService } from "../solicitudesApplicationService";
import type { Cotizacion, SolicitudMaterial } from "@/types/abastecimiento";

const svc = new SolicitudesApplicationService();

const solicitud = (over: Record<string, unknown> = {}) =>
  ({
    id: "s1", numero: "SOL-1", organizationId: "org", proyectoId: "p1", estado: "APROBADA", prioridad: "alta",
    justificacion: "Falta fierro", fechaNecesidad: new Date("2026-12-01"),
    items: [
      { id: "i1", descripcion: "Fierro 10mm", unidad: "kg", cantidad: 100, partidaId: "pa1", recursoId: "r1", recursoCodigo: "R-1" },
      { id: "i2", descripcion: "Clavos", unidad: "kg", cantidad: 10 },
    ],
    ...over,
  }) as unknown as SolicitudMaterial;

const oferta = (proveedorId: string, precio1: number, precio2: number, over: Record<string, unknown> = {}) => ({
  proveedorId, proveedorNombre: `Prov ${proveedorId}`, plazoEntregaDias: 5, condicionesPago: "30 días",
  items: [
    { itemSolicitudId: "i1", descripcion: "Fierro 10mm", unidad: "kg", cantidadOfertada: 100, precioUnitario: precio1 },
    { itemSolicitudId: "i2", descripcion: "Clavos", unidad: "kg", cantidadOfertada: 10, precioUnitario: precio2 },
  ],
  total: 100 * precio1 + 10 * precio2,
  ...over,
});

const cotizacion = (over: Record<string, unknown> = {}) =>
  ({
    id: "c1", numero: "COT-1", organizationId: "org", proyectoId: "p1", solicitudId: "s1", estado: "ABIERTA",
    ofertas: [oferta("A", 1000, 500), oferta("B", 1200, 500)], ...over,
  }) as unknown as Cotizacion;

beforeEach(() => {
  vi.clearAllMocks();
  repo.createSolicitud.mockResolvedValue("s-nueva");
  repo.createCotizacion.mockResolvedValue("c-nueva");
  repo.adjudicarAtomico.mockResolvedValue("oc-1");
});

describe("crearSolicitudValidada", () => {
  const input = (over: Record<string, unknown> = {}) =>
    ({ proyectoId: "p1", justificacion: "Para losa", items: [{ descripcion: "Cemento", cantidad: 5 }], ...over }) as never;

  it("exige al menos un material", async () => {
    await expect(svc.crearSolicitudValidada(input({ items: [] }), "org", "u", "Ana")).rejects.toThrow(/al menos un material/);
  });
  it("exige descripción y cantidad positiva en cada ítem", async () => {
    await expect(svc.crearSolicitudValidada(input({ items: [{ descripcion: " ", cantidad: 1 }] }), "org", "u", "Ana")).rejects.toThrow(/Ítem 1: falta la descripción/);
    await expect(svc.crearSolicitudValidada(input({ items: [{ descripcion: "A", cantidad: 1 }, { descripcion: "B", cantidad: 0 }] }), "org", "u", "Ana")).rejects.toThrow(/Ítem 2 \("B"\)/);
    await expect(svc.crearSolicitudValidada(input({ items: [{ descripcion: "A", cantidad: Number.NaN }] }), "org", "u", "Ana")).rejects.toThrow(/mayor a 0/);
  });
  it("exige justificación", async () => {
    await expect(svc.crearSolicitudValidada(input({ justificacion: "  " }), "org", "u", "Ana")).rejects.toThrow(/sin justificación/);
    expect(repo.createSolicitud).not.toHaveBeenCalled();
  });
  it("crea la solicitud válida", async () => {
    expect(await svc.crearSolicitudValidada(input(), "org", "u", "Ana")).toBe("s-nueva");
    expect(repo.createSolicitud).toHaveBeenCalledWith("org", "u", "Ana", expect.anything());
  });
});

describe("transicionarSolicitud", () => {
  it("rechaza transiciones fuera de la máquina de estados y dice cuáles eran posibles", async () => {
    await expect(svc.transicionarSolicitud(solicitud({ estado: "BORRADOR" }), "APROBADA", "u")).rejects.toThrow(/Permitidas desde "BORRADOR": PENDIENTE_APROBACION, RECHAZADA/);
    await expect(svc.transicionarSolicitud(solicitud({ estado: "ADJUDICADA" }), "APROBADA", "u")).rejects.toThrow(/ninguna \(estado terminal\)/);
    expect(repo.updateSolicitud).not.toHaveBeenCalled();
  });
  it("rechazar exige motivo y lo guarda", async () => {
    await expect(svc.transicionarSolicitud(solicitud({ estado: "PENDIENTE_APROBACION" }), "RECHAZADA", "u")).rejects.toThrow(/motivo del rechazo/);
    await svc.transicionarSolicitud(solicitud({ estado: "PENDIENTE_APROBACION" }), "RECHAZADA", "u", { motivoRechazo: "Ya hay stock" });
    expect(repo.updateSolicitud).toHaveBeenCalledWith("s1", { estado: "RECHAZADA", motivoRechazo: "Ya hay stock" });
  });
  it("aprobar deja registrado quién aprobó", async () => {
    await svc.transicionarSolicitud(solicitud({ estado: "PENDIENTE_APROBACION" }), "APROBADA", "jefe-1");
    expect(repo.updateSolicitud).toHaveBeenCalledWith("s1", { estado: "APROBADA", aprobadoPor: "jefe-1" });
  });
});

describe("abrirCotizacion", () => {
  it("solo desde una solicitud aprobada y con proveedores invitados", async () => {
    await expect(svc.abrirCotizacion(solicitud({ estado: "BORRADOR" }), ["A"], null, "org", "u")).rejects.toThrow(/solicitud aprobada/);
    await expect(svc.abrirCotizacion(solicitud(), [], null, "org", "u")).rejects.toThrow(/al menos un proveedor/);
    expect(repo.createCotizacion).not.toHaveBeenCalled();
  });
  it("crea la cotización y enlaza la solicitud, que pasa a EN_COTIZACION", async () => {
    expect(await svc.abrirCotizacion(solicitud(), ["A", "B"], null, "org", "u")).toBe("c-nueva");
    expect(repo.createCotizacion).toHaveBeenCalledWith("org", "u", expect.objectContaining({ solicitudId: "s1", estado: "ABIERTA", ofertas: [] }));
    expect(repo.updateSolicitud).toHaveBeenCalledWith("s1", { estado: "EN_COTIZACION", cotizacionId: "c-nueva" });
  });
});

describe("registrarOferta", () => {
  it("solo con la cotización abierta o en evaluación", async () => {
    await expect(svc.registrarOferta(cotizacion({ estado: "ADJUDICADA" }), oferta("C", 1, 1) as never)).rejects.toThrow(/"ADJUDICADA"/);
  });
  it("recalcula el total desde las líneas, sin confiar en el del formulario", async () => {
    await svc.registrarOferta(cotizacion({ ofertas: [] }), { ...oferta("C", 900, 400), total: 1 } as never);
    const guardadas = repo.updateCotizacion.mock.calls[0][1].ofertas;
    expect(guardadas[0].total).toBe(100 * 900 + 10 * 400);
  });
  it("la oferta nueva de un proveedor reemplaza a la anterior (no compite consigo mismo)", async () => {
    const c = cotizacion();
    await svc.registrarOferta(c, oferta("A", 800, 500) as never);
    const guardadas = repo.updateCotizacion.mock.calls[0][1].ofertas as { proveedorId: string; total: number }[];
    expect(guardadas.map((o) => o.proveedorId).sort()).toEqual(["A", "B"]);
    expect(guardadas.find((o) => o.proveedorId === "A")?.total).toBe(100 * 800 + 10 * 500);
  });
});

describe("transicionarCotizacion y desierta", () => {
  it("valida la máquina de estados", async () => {
    await expect(svc.transicionarCotizacion(cotizacion({ estado: "DESIERTA" }), "ABIERTA")).rejects.toThrow(/estado terminal/);
    await svc.transicionarCotizacion(cotizacion(), "EN_EVALUACION");
    expect(repo.updateCotizacion).toHaveBeenCalledWith("c1", { estado: "EN_EVALUACION" });
  });
  it("declarar desierta es atómico y no se puede sobre una adjudicada", async () => {
    await expect(svc.declararDesierta(cotizacion({ estado: "ADJUDICADA" }), "s1")).rejects.toThrow(/inválida/);
    await svc.declararDesierta(cotizacion(), "s1");
    expect(repo.declararDesiertaAtomico).toHaveBeenCalledWith("c1", "s1");
  });
});

describe("adjudicarYGenerarOC", () => {
  it("no adjudica dos veces ni una desierta", async () => {
    await expect(svc.adjudicarYGenerarOC(cotizacion({ estado: "ADJUDICADA", ocGeneradaId: "oc-9" }), solicitud(), "A", "menor_precio", "u")).rejects.toThrow(/ya fue adjudicada \(OC oc-9\)/);
    await expect(svc.adjudicarYGenerarOC(cotizacion({ estado: "DESIERTA" }), solicitud(), "A", "menor_precio", "u")).rejects.toThrow(/desierta/);
  });
  it("el proveedor adjudicado debe haber ofertado", async () => {
    await expect(svc.adjudicarYGenerarOC(cotizacion(), solicitud(), "Z", "menor_precio", "u")).rejects.toThrow(/no presentó oferta/);
  });
  it("apartarse de la oferta recomendada exige justificación escrita", async () => {
    await expect(svc.adjudicarYGenerarOC(cotizacion(), solicitud(), "B", "menor_precio", "u")).rejects.toThrow(/no es la oferta recomendada/);
    await expect(svc.adjudicarYGenerarOC(cotizacion(), solicitud(), "B", "menor_precio", "u", "  ")).rejects.toThrow(/Escribe el motivo/);
    expect(repo.adjudicarAtomico).not.toHaveBeenCalled();
  });
  it("adjudicar a la recomendada genera la OC en BORRADOR con los ítems de la oferta ganadora", async () => {
    expect(await svc.adjudicarYGenerarOC(cotizacion(), solicitud(), "A", "menor_precio", "u")).toBe("oc-1");
    const arg = repo.adjudicarAtomico.mock.calls[0][0];
    expect(arg.ocInput.estado).toBe("BORRADOR");
    expect(arg.ocInput.proveedorId).toBe("A");
    expect(arg.ocInput.items).toHaveLength(2);
    expect(arg.ocInput.items[0]).toMatchObject({ partidaId: "pa1", recursoId: "r1", cantidad: 100, precioUnitario: 1000, total: 100_000 });
    expect(arg.estadosCotizacionPermitidos).toEqual(["ABIERTA", "EN_EVALUACION"]);
    expect(arg.patchCotizacion).toMatchObject({ proveedorAdjudicadoId: "A", adjudicadoPor: "u" });
    expect(arg.patchCotizacion.justificacionAdjudicacion).toBeTruthy();
  });
  it("con justificación sí se puede adjudicar a otra oferta y queda registrada", async () => {
    await svc.adjudicarYGenerarOC(cotizacion(), solicitud(), "B", "menor_precio", "u", "Entrega inmediata");
    const arg = repo.adjudicarAtomico.mock.calls[0][0];
    expect(arg.patchCotizacion.justificacionAdjudicacion).toBe("Entrega inmediata");
    expect(arg.ocInput.observaciones).toContain("Justificación: Entrega inmediata");
  });
  it("excluye los ítems que el proveedor declaró no disponibles", async () => {
    const o = oferta("A", 1000, 500);
    o.items[1] = { ...o.items[1], noDisponible: true } as never;
    await svc.adjudicarYGenerarOC(cotizacion({ ofertas: [o] }), solicitud(), "A", "menor_precio", "u");
    expect(repo.adjudicarAtomico.mock.calls[0][0].ocInput.items).toHaveLength(1);
  });
  it("no genera una OC sin ítems disponibles ni con precio 0", async () => {
    const todoNo = oferta("A", 1000, 500);
    todoNo.items = todoNo.items.map((i) => ({ ...i, noDisponible: true })) as never;
    await expect(svc.adjudicarYGenerarOC(cotizacion({ ofertas: [todoNo] }), solicitud(), "A", "menor_precio", "u")).rejects.toThrow(/no hay qué comprar/);
    const sinPrecio = oferta("A", 1000, 0);
    await expect(svc.adjudicarYGenerarOC(cotizacion({ ofertas: [sinPrecio] }), solicitud(), "A", "menor_precio", "u")).rejects.toThrow(/sin precio o sin cantidad/);
  });
});

describe("comprarDirectoDesdeSolicitud", () => {
  const precios = { i1: 1000, i2: 500 };
  it("solo desde una solicitud aprobada y con proveedor", async () => {
    await expect(svc.comprarDirectoDesdeSolicitud(solicitud({ estado: "EN_COTIZACION" }), "A", "Prov A", precios, "30 días", "u")).rejects.toThrow(/solicitud aprobada/);
    await expect(svc.comprarDirectoDesdeSolicitud(solicitud(), "", "", precios, "30 días", "u")).rejects.toThrow(/Selecciona el proveedor/);
  });
  it("exige precio en todos los ítems: una OC a precio 0 no compromete presupuesto", async () => {
    await expect(svc.comprarDirectoDesdeSolicitud(solicitud(), "A", "Prov A", { i1: 1000 }, "30 días", "u")).rejects.toThrow(/precio unitario de "Clavos"/);
    expect(repo.adjudicarAtomico).not.toHaveBeenCalled();
  });
  it("genera la OC en BORRADOR dejando rastro de que no hubo cotización", async () => {
    expect(await svc.comprarDirectoDesdeSolicitud(solicitud(), "A", "Prov A", precios, "30 días", "u")).toBe("oc-1");
    const arg = repo.adjudicarAtomico.mock.calls[0][0];
    expect(arg.ocInput.estado).toBe("BORRADOR");
    expect(arg.ocInput.observaciones).toContain("sin proceso de cotización");
    expect(arg.estadosSolicitudPermitidos).toEqual(["APROBADA"]);
    expect(arg.totales).toBeDefined();
  });
});

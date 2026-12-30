import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  obtenerToken: vi.fn(),
  registrarIntento: vi.fn(),
  marcarRespondida: vi.fn(),
  cotizacion: vi.fn(),
  solicitud: vi.fn(),
  registrar: vi.fn(),
}));

vi.mock("@/lib/repositories/tokenCotizacionRepository", () => ({
  tokenCotizacionRepository: {
    obtenerToken: m.obtenerToken,
    registrarIntento: m.registrarIntento,
    marcarRespondida: m.marcarRespondida,
  },
}));
vi.mock("@/lib/repositories/cotizacionPublicaAdminRepository", () => ({
  obtenerCotizacionParaProveedor: m.cotizacion,
  obtenerSolicitudParaProveedor: m.solicitud,
  registrarOfertaProveedor: m.registrar,
}));
// El SDK de cliente no debe usarse en esta ruta pública: si alguien lo importa, el test falla.
vi.mock("@/lib/repositories/solicitudesRepository", () => {
  throw new Error("La ruta pública no debe usar el SDK de cliente");
});

import { GET, POST } from "../route";
import { calcularTotalOferta, compararOfertas } from "@/lib/domain/abastecimiento/comparacionOfertas";

const TOKEN = "b".repeat(64);
const manana = new Date(Date.now() + 86_400_000).toISOString();

const tokenValido = {
  id: TOKEN,
  token: TOKEN,
  organizationId: "org1",
  cotizacionId: "c1",
  proveedorId: "prov1",
  proveedorNombre: "Ferretería Sur",
  fechaCreacion: new Date().toISOString(),
  fechaExpiracion: manana,
  intentos: 0,
  maxIntentos: 5,
  respondida: false,
};
const cotizacionAbierta = {
  id: "c1",
  organizationId: "org1",
  solicitudId: "s1",
  solicitudNumero: "SM-2026-0001",
  numero: "COT-2026-0001",
  estado: "ABIERTA",
  cierraEn: null,
};
const solicitud = {
  id: "s1",
  organizationId: "org1",
  justificacion: "Cemento para radier",
  items: [{ id: "i1", descripcion: "Cemento", unidad: "saco", cantidad: 100 }],
};

const post = (b: unknown) =>
  POST(new Request("http://x/api/cotizaciones/responder", { method: "POST", body: JSON.stringify(b) }) as never);
const get = (token: string) =>
  GET(new Request(`http://x/api/cotizaciones/responder?token=${encodeURIComponent(token)}`) as never);
const cuerpo = { token: TOKEN, items: [{ itemSolicitudId: "i1", precioUnitario: 5000 }] };

beforeEach(() => {
  vi.clearAllMocks();
  m.obtenerToken.mockResolvedValue(tokenValido);
  m.cotizacion.mockResolvedValue(cotizacionAbierta);
  m.solicitud.mockResolvedValue(solicitud);
  m.registrar.mockResolvedValue("ok");
});

describe("/api/cotizaciones/responder — Admin SDK y token", () => {
  it("POST registra la oferta con la organización y el proveedor del TOKEN", async () => {
    const res = await post({ ...cuerpo, proveedorId: "otro", organizationId: "org-ajena" });
    expect(res.status).toBe(200);
    const [cotId, orgId, oferta] = m.registrar.mock.calls[0];
    expect(cotId).toBe("c1");
    expect(orgId).toBe("org1");
    expect(oferta.proveedorId).toBe("prov1");
    expect(oferta.items[0].precioUnitario).toBe(5000);
    expect(m.marcarRespondida).toHaveBeenCalledWith(TOKEN);
  });

  it("token con '/' o formato raro: 404 y no consulta Firestore", async () => {
    expect((await post({ ...cuerpo, token: "../../usuarios/x" })).status).toBe(404);
    expect((await get("a/b")).status).toBe(404);
    expect(m.obtenerToken).not.toHaveBeenCalled();
  });

  it("cotización de otra organización que el token: 404 y no escribe", async () => {
    m.cotizacion.mockResolvedValue({ ...cotizacionAbierta, organizationId: "org-ajena" });
    expect((await post(cuerpo)).status).toBe(404);
    expect((await get(TOKEN)).status).toBe(404);
    expect(m.registrar).not.toHaveBeenCalled();
  });

  it("si la transacción detecta cotización cerrada: 410 y no marca respondida", async () => {
    m.registrar.mockResolvedValue("cerrada");
    expect((await post(cuerpo)).status).toBe(410);
    expect(m.marcarRespondida).not.toHaveBeenCalled();
  });

  it("ítems nulos en el body no provocan 500", async () => {
    const res = await post({ token: TOKEN, items: [null, { itemSolicitudId: "i1", precioUnitario: 10 }] });
    expect(res.status).toBe(200);
  });

  it("una línea en $0 queda como no disponible (no cuenta como ítem cotizado)", async () => {
    m.solicitud.mockResolvedValue({
      ...solicitud,
      items: [
        { id: "i1", descripcion: "Cemento", unidad: "saco", cantidad: 100 },
        { id: "i2", descripcion: "Fierro 12 mm", unidad: "barra", cantidad: 50 },
      ],
    });
    const res = await post({
      token: TOKEN,
      items: [
        { itemSolicitudId: "i1", precioUnitario: 5000 },
        { itemSolicitudId: "i2", precioUnitario: 0 },
      ],
    });
    expect(res.status).toBe(200);
    const oferta = m.registrar.mock.calls[0][2];
    expect(oferta.items).toHaveLength(2);
    expect(oferta.items[0]).toMatchObject({ itemSolicitudId: "i1", noDisponible: false });
    expect(oferta.items[1]).toMatchObject({
      itemSolicitudId: "i2",
      noDisponible: true,
      cantidadOfertada: 0,
      precioUnitario: 0,
    });
    // La comparación la ve como oferta incompleta (no gana por ser "más barata").
    const evaluada = compararOfertas([{ ...oferta, total: calcularTotalOferta(oferta.items) }])
      .recomendada;
    expect(evaluada?.completa).toBe(false);
    expect(evaluada?.itemsNoDisponibles).toBe(1);
  });

  it("un ítem pedido que el proveedor no envió también queda como no disponible", async () => {
    m.solicitud.mockResolvedValue({
      ...solicitud,
      items: [
        { id: "i1", descripcion: "Cemento", unidad: "saco", cantidad: 100 },
        { id: "i2", descripcion: "Fierro 12 mm", unidad: "barra", cantidad: 50 },
      ],
    });
    expect((await post(cuerpo)).status).toBe(200);
    const oferta = m.registrar.mock.calls[0][2];
    expect(oferta.items.find((i: { itemSolicitudId: string }) => i.itemSolicitudId === "i2")).toMatchObject({
      noDisponible: true,
    });
  });

  it("todas las líneas en $0: 400 y no escribe", async () => {
    const res = await post({ token: TOKEN, items: [{ itemSolicitudId: "i1", precioUnitario: 0 }] });
    expect(res.status).toBe(400);
    expect(m.registrar).not.toHaveBeenCalled();
  });

  it("la cantidad ofertada se topa en la cantidad pedida", async () => {
    const res = await post({
      token: TOKEN,
      items: [{ itemSolicitudId: "i1", precioUnitario: 5000, cantidadDisponible: 1000 }],
    });
    expect(res.status).toBe(200);
    expect(m.registrar.mock.calls[0][2].items[0].cantidadOfertada).toBe(100);
  });

  it("GET entrega la vista pública sin datos internos", async () => {
    const res = await get(TOKEN);
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.ok).toBe(true);
    expect(j.proveedor.nombre).toBe("Ferretería Sur");
    expect(JSON.stringify(j)).not.toContain("org1");
  });
});

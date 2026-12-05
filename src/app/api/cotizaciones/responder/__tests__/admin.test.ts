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

  it("GET entrega la vista pública sin datos internos", async () => {
    const res = await get(TOKEN);
    expect(res.status).toBe(200);
    const j = await res.json();
    expect(j.ok).toBe(true);
    expect(j.proveedor.nombre).toBe("Ferretería Sur");
    expect(JSON.stringify(j)).not.toContain("org1");
  });
});

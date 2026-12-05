import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ doc: () => ({ id: "c1" }) }),
    runTransaction: async (fn: (tx: unknown) => unknown) => fn({ get: m.get, update: m.update }),
  }),
}));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));

import { registrarOfertaProveedor } from "../cotizacionPublicaAdminRepository";

const oferta = {
  proveedorId: "A",
  proveedorNombre: "A",
  recibidaEn: new Date(),
  plazoEntregaDias: 5,
  condicionesPago: "30 días",
  observaciones: undefined,
  items: [
    { itemSolicitudId: "i1", descripcion: "x", unidad: "un", cantidadOfertada: 10, precioUnitario: 100, noDisponible: false },
  ],
};
const doc = (d: Record<string, unknown> | null) => ({ exists: d !== null, data: () => d });

beforeEach(() => vi.clearAllMocks());

describe("registrarOfertaProveedor (Admin SDK, transaccional)", () => {
  it("conserva las ofertas de otros proveedores y recalcula el total", async () => {
    m.get.mockResolvedValue(
      doc({ organizationId: "org1", estado: "ABIERTA", ofertas: [{ proveedorId: "B", total: 5 }, { proveedorId: "A", total: 1 }] }),
    );
    expect(await registrarOfertaProveedor("c1", "org1", oferta)).toBe("ok");
    const escrito = m.update.mock.calls[0][1] as { ofertas: { proveedorId: string; total: number }[] };
    expect(escrito.ofertas.map((o) => o.proveedorId)).toEqual(["B", "A"]);
    expect(escrito.ofertas[1].total).toBe(1000);
    expect(Object.keys(escrito).sort()).toEqual(["actualizadoEn", "ofertas"]);
  });

  it("otra organización, cerrada o inexistente: no escribe", async () => {
    m.get.mockResolvedValue(doc({ organizationId: "org-ajena", estado: "ABIERTA" }));
    expect(await registrarOfertaProveedor("c1", "org1", oferta)).toBe("otra_organizacion");
    m.get.mockResolvedValue(doc({ organizationId: "org1", estado: "ADJUDICADA" }));
    expect(await registrarOfertaProveedor("c1", "org1", oferta)).toBe("cerrada");
    m.get.mockResolvedValue(doc(null));
    expect(await registrarOfertaProveedor("c1", "org1", oferta)).toBe("no_encontrada");
    expect(m.update).not.toHaveBeenCalled();
  });
});

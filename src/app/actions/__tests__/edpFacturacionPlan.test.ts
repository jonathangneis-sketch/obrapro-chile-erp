/** Facturar un estado de pago es del módulo Finanzas: sin él en el plan no se crea el borrador. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({ db: null as DbMemoria | null, modulo: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db!.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({
  assertAccesoProyecto: async () => ({ uid: "u1", organizationId: "orgA", role: "owner", rolAplicacion: "SUPER_ADMIN" }),
}));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: h.modulo }));

import { generarFacturaDesdeEdpAction } from "../edpFacturacionActions";

const receptor = {
  rut: "76.123.456-0", razonSocial: "Mandante SpA", giro: "Inmobiliaria", direccion: "Calle 1", comuna: "Santiago", ciudad: "Santiago",
};
const facturar = () => generarFacturaDesdeEdpAction("tok", "p1", "e1", receptor, true);
const facturas = () => [...h.db!.docs.keys()].filter((k) => k.startsWith("finanzas_facturacion/"));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.modulo.mockReset().mockResolvedValue({ ok: true });
  h.db = crearDbMemoria({
    "proyectos/p1": { organizationId: "orgA" },
    "proyectos/p1/estados_de_pago/e1": {
      organizationId: "orgA", numeroEdp: 1, nombreCorto: "EDP N° 1", flujoEstado: "aprobado_mandante", facturado: false,
      montoNetoCobrado: 1_000_000, montoIvaCobrado: 190_000, montoTotalCobrado: 1_190_000, porcentajeRetencionGarantia: 0, montoRetencionGarantia: 0,
    },
  });
});

describe("borrador de factura desde un estado de pago", () => {
  it("sin Finanzas en el plan no crea la factura ni marca el estado de pago", async () => {
    h.modulo.mockResolvedValue({ ok: false, status: 402, error: "Finanzas no está incluido en el plan actual." });
    expect(await facturar()).toMatchObject({ ok: false, error: expect.stringContaining("Finanzas") });
    expect(h.modulo).toHaveBeenCalledWith("orgA", "finanzas");
    expect(facturas()).toEqual([]);
    expect(h.db!.docs.get("proyectos/p1/estados_de_pago/e1")).toMatchObject({ facturado: false });
  });

  it("con el módulo contratado la crea", async () => {
    expect(await facturar()).toMatchObject({ ok: true });
    expect(facturas()).toHaveLength(1);
  });
});

/**
 * Factura desde un EDP: el tipo de documento (afecta/exenta) llega del
 * navegador y debe calzar con el IVA que cobró el EDP. Antes un EDP de neto
 * 10.000.000 con IVA 19 % y retención 5 %, facturado como exento, dejaba una
 * factura de 10.000.000 con un líquido a cobrar de 11.400.000.
 *
 * Firestore Admin falso y en memoria; la sesión de proyecto se simula.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store = new Map<string, Doc>();
  const snap = (path: string) => ({
    exists: store.has(path),
    id: path.split("/").pop() as string,
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });
  const docRef = (path: string): Record<string, unknown> => ({
    path,
    id: path.split("/").pop() as string,
    collection: (c: string) => colRef(`${path}/${c}`),
  });
  const colRef = (path: string) => ({ doc: (id: string) => docRef(`${path}/${id}`) });
  const fakeDb = {
    collection: (c: string) => colRef(c),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const pendientes: Array<() => void> = [];
      const tx = {
        get: async (ref: { path: string }) => snap(ref.path),
        set: (ref: { path: string }, d: Doc) => {
          pendientes.push(() => store.set(ref.path, { ...d }));
        },
        update: (ref: { path: string }, d: Doc) => {
          pendientes.push(() => store.set(ref.path, { ...(store.get(ref.path) ?? {}), ...d }));
        },
      };
      const r = await fn(tx);
      pendientes.forEach((p) => p());
      return r;
    },
  };
  return { store, fakeDb, assertAccesoProyecto: vi.fn() };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.fakeDb,
  adminAuth: () => ({ verifyIdToken: vi.fn() }),
}));
vi.mock("@/lib/auth/assertAccesoProyecto", () => ({
  assertAccesoProyecto: h.assertAccesoProyecto,
}));
// Empresa con Finanzas en el plan; el candado de plan se prueba en edpFacturacionPlan.test.ts.
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: async () => ({ ok: true }),
}));

import { generarFacturaDesdeEdpAction } from "../edpFacturacionActions";

const EDP = "proyectos/p1/estados_de_pago/e1";
const FACT = "finanzas_facturacion/dte_edp_p1_e1";
const MANDANTE = {
  rut: "12.345.678-5",
  razonSocial: "Mandante SpA",
  giro: "Construcción",
  direccion: "Av. 1",
  comuna: "Santiago",
};

const edpBase = {
  organizationId: "org1",
  numeroEdp: 3,
  nombreCorto: "Obra gruesa",
  porcentajeAvanceAcumulado: 45,
  montoNetoCobrado: 10_000_000,
  montoIvaCobrado: 1_900_000,
  montoTotalCobrado: 11_900_000,
  porcentajeRetencionGarantia: 5,
  montoRetencionGarantia: 500_000,
  montoLiquidoAPagar: 11_400_000,
  facturado: false,
  estadoPago: "pendiente",
  flujoEstado: "aprobado_mandante",
};

beforeEach(() => {
  h.store.clear();
  h.assertAccesoProyecto.mockReset().mockResolvedValue({
    uid: "u-conta",
    organizationId: "org1",
    rolAplicacion: "CONTADOR",
    role: "editor",
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("generarFacturaDesdeEdpAction — tipo de factura según el IVA del EDP", () => {
  it("rechaza facturar como exenta un EDP cobrado con IVA y no escribe nada", async () => {
    h.store.set(EDP, { ...edpBase });
    const r = await generarFacturaDesdeEdpAction("tok", "p1", "e1", MANDANTE, false);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Factura Afecta \(DTE 33\)/);
    expect(h.store.has(FACT)).toBe(false);
    expect(h.store.get(EDP)).toMatchObject({ facturado: false, flujoEstado: "aprobado_mandante" });
  });

  it("rechaza facturar como afecta un EDP cobrado sin IVA", async () => {
    h.store.set(EDP, {
      ...edpBase,
      montoIvaCobrado: 0,
      montoTotalCobrado: 10_000_000,
      montoLiquidoAPagar: 9_500_000,
    });
    const r = await generarFacturaDesdeEdpAction("tok", "p1", "e1", MANDANTE, true);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Factura Exenta \(DTE 34\)/);
    expect(h.store.has(FACT)).toBe(false);
  });

  it("con el mismo IVA del EDP, la factura y su líquido cuadran con el EDP", async () => {
    h.store.set(EDP, { ...edpBase });
    const r = await generarFacturaDesdeEdpAction("tok", "p1", "e1", MANDANTE, true);
    expect(r.ok).toBe(true);
    expect(h.store.get(FACT)).toMatchObject({
      tipoDTE: 33,
      monto: 11_900_000,
      montoIva: 1_900_000,
      montoLiquidoCobro: 11_400_000,
    });
  });
});

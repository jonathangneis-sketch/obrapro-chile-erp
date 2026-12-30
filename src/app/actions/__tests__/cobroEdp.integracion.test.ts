/**
 * Cobro de un EDP desde el servidor (registrarCobroEdpAction) con un Firestore
 * Admin falso y en memoria. La sesión corre con el verificador REAL; solo se
 * falsifican el Auth/Firestore del Admin SDK y la consulta de plan.
 *
 * Invariantes:
 *  - cobrar la factura (o la CxC) deja el EDP pagado en la MISMA transacción;
 *  - si una escritura falla no queda nada a medias (factura y EDP juntos);
 *  - idempotente, y repara una factura ya pagada cuyo EDP quedó pendiente;
 *  - un abono parcial no marca nada como pagado;
 *  - rol, plan y organización se validan antes de escribir.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  type Doc = Record<string, unknown>;
  const store = new Map<string, Doc>();
  const claims: Record<string, Record<string, unknown>> = {};
  const estado = {
    fallaEnEscrituraDe: null as string | null,
    plan: true,
    transacciones: 0,
  };
  const snap = (path: string) => ({
    exists: store.has(path),
    id: path.split("/").pop() as string,
    data: () => (store.has(path) ? structuredClone(store.get(path)) : undefined),
  });
  const docRef = (path: string): Record<string, unknown> => ({
    path,
    collection: (c: string) => colRef(`${path}/${c}`),
  });
  const colRef = (path: string) => ({ doc: (id: string) => docRef(`${path}/${id}`) });
  const fakeDb = {
    collection: (c: string) => colRef(c),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      estado.transacciones++;
      const pendientes: Array<() => void> = [];
      const tx = {
        get: async (ref: { path: string }) => snap(ref.path),
        update: (ref: { path: string }, d: Doc) => {
          pendientes.push(() => {
            if (estado.fallaEnEscrituraDe === ref.path) throw new Error("fallo simulado de escritura");
            store.set(ref.path, { ...(store.get(ref.path) ?? {}), ...d });
          });
        },
      };
      const r = await fn(tx);
      // Confirmación atómica: si una escritura falla se deshace todo.
      const copia = new Map([...store].map(([k, v]) => [k, structuredClone(v)]));
      try {
        pendientes.forEach((p) => p());
      } catch (e) {
        store.clear();
        copia.forEach((v, k) => store.set(k, v));
        throw e;
      }
      return r;
    },
  };
  return { store, claims, estado, fakeDb };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.fakeDb,
  adminAuth: () => ({
    verifyIdToken: async (token: string) => {
      const c = h.claims[token];
      if (!c) throw Object.assign(new Error("Decoding Firebase ID token failed."), { code: "auth/argument-error" });
      return c;
    },
  }),
}));
vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: async () =>
    h.estado.plan
      ? { ok: true }
      : { ok: false, status: 402, error: "Finanzas y Tesorería no está incluido en el plan actual de tu organización." },
}));

import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";
import { registrarCobroEdpAction } from "../cobroEdpActions";

const sesion = (uid: string, rolAplicacion: string, role = "editor", organizationId = "org1") => ({
  uid, organizationId, rolAplicacion, role, email: `${uid}@obra.cl`, email_verified: true,
});

const FACT = "finanzas_facturacion/dte_edp_p1_e1";
const CXC = "cuentas_por_cobrar/edp_p1_e1";
const EDP = "proyectos/p1/estados_de_pago/e1";
const ver = (path: string) => h.store.get(path) as Record<string, unknown>;

beforeEach(() => {
  h.store.clear();
  limpiarCacheRevocacion();
  for (const k of Object.keys(h.claims)) delete h.claims[k];
  Object.assign(h.estado, { fallaEnEscrituraDe: null, plan: true, transacciones: 0 });
  h.claims["tok-admin"] = sesion("u-admin", "ADMIN");
  h.claims["tok-conta"] = sesion("u-conta", "CONTADOR");
  h.claims["tok-jefe"] = sesion("u-jefe", "JEFE_TERRENO");
  h.claims["tok-lector"] = sesion("u-lec", "ADMIN", "lector");
  h.claims["tok-otra"] = sesion("u-otra", "ADMIN", "editor", "org2");
  h.store.set("proyectos/p1", { organizationId: "org1" });
  h.store.set(EDP, {
    organizationId: "org1", flujoEstado: "facturado", facturado: true, facturaId: "dte_edp_p1_e1",
    estadoPago: "pendiente", montoLiquidoAPagar: 950_000, montoRetencionGarantia: 50_000,
  });
  h.store.set(FACT, {
    organizationId: "org1", tipo: "Emitida", origen: "edp", projectId: "p1", edpId: "e1",
    estado: "Pendiente", monto: 1_000_000, montoRetencionGarantia: 50_000, montoLiquidoCobro: 950_000,
  });
  h.store.set(CXC, {
    organizationId: "org1", projectId: "p1", proyectoId: "p1", edpId: "e1",
    estadoCobranza: "pendiente", montoTotal: 1_000_000,
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("cobrar la factura de un EDP", () => {
  it("deja factura y EDP pagados con la misma fecha, y cierra su CxC", async () => {
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", fechaPago: "2026-12-10" });
    expect(r).toMatchObject({ ok: true });
    expect(ver(FACT)).toMatchObject({ estado: "Pagada", fechaPago: "2026-12-10" });
    expect(ver(EDP)).toMatchObject({ estadoPago: "pagado", fechaPago: "2026-12-10" });
    expect(ver(CXC)).toMatchObject({ estadoCobranza: "cobrado" });
  });

  it("es idempotente: repetir no reescribe nada", async () => {
    await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", fechaPago: "2026-12-10" });
    const antes = JSON.stringify([...h.store]);
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", fechaPago: "2026-12-12" });
    expect(r).toMatchObject({ ok: true, yaCobrado: true });
    expect(JSON.stringify([...h.store])).toBe(antes);
  });

  it("repara el caso antiguo: factura ya Pagada con el EDP aún pendiente", async () => {
    h.store.set(FACT, { ...ver(FACT), estado: "Pagada", fechaPago: "2026-11-20" });
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r).toMatchObject({ ok: true, yaCobrado: false });
    expect(ver(EDP)).toMatchObject({ estadoPago: "pagado", fechaPago: "2026-11-20" });
  });

  it("si falla la escritura del EDP, la factura NO queda pagada (nada a medias)", async () => {
    h.estado.fallaEnEscrituraDe = EDP;
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
    expect(ver(FACT).estado).toBe("Pendiente");
    expect(ver(EDP).estadoPago).toBe("pendiente");
    expect(ver(CXC).estadoCobranza).toBe("pendiente");
  });

  it("un abono menor al líquido es parcial: no marca ni la factura ni el EDP", async () => {
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 400_000 });
    expect(r).toMatchObject({ ok: true, parcial: true, saldoPendiente: 550_000 });
    expect(ver(FACT).estado).toBe("Pendiente");
    expect(ver(EDP).estadoPago).toBe("pendiente");
  });

  it("el abono igual al líquido (sin la retención) es un cobro completo", async () => {
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 950_000 });
    expect(r.parcial).toBeUndefined();
    expect(ver(EDP).estadoPago).toBe("pagado");
  });

  it("no cobra una factura anulada", async () => {
    h.store.set(FACT, { ...ver(FACT), estado: "Anulada" });
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
    expect(ver(EDP).estadoPago).toBe("pendiente");
  });
});

describe("abonos parciales por movimiento bancario (conciliación de Tesorería)", () => {
  const MOV1 = "finanzas_movimientos_bancarios/m1";
  const MOV2 = "finanzas_movimientos_bancarios/m2";
  beforeEach(() => {
    // 60 % + 40 % del líquido esperado (950.000).
    h.store.set(MOV1, { organizationId: "org1", tipo: "abono", monto: 570_000 });
    h.store.set(MOV2, { organizationId: "org1", tipo: "abono", monto: 380_000 });
  });

  it("dos abonos parciales (60 % + 40 %) se acumulan y dejan factura, CxC y EDP pagados", async () => {
    const r1 = await registrarCobroEdpAction("tok-admin", {
      origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 570_000, movimientoId: "m1",
    });
    expect(r1).toMatchObject({ ok: true, parcial: true, saldoPendiente: 380_000 });
    expect(ver(FACT).estado).toBe("Pendiente");
    expect(ver(EDP)).toMatchObject({ estadoPago: "pendiente", montoAbonado: 570_000, movimientosAbonados: ["m1"] });

    const r2 = await registrarCobroEdpAction("tok-admin", {
      origen: "factura", id: "dte_edp_p1_e1", fechaPago: "2026-12-15", montoCobrado: 380_000, movimientoId: "m2",
    });
    expect(r2.ok).toBe(true);
    expect(r2.parcial).toBeUndefined();
    expect(ver(FACT)).toMatchObject({ estado: "Pagada", fechaPago: "2026-12-15" });
    expect(ver(CXC)).toMatchObject({ estadoCobranza: "cobrado" });
    expect(ver(EDP)).toMatchObject({
      estadoPago: "pagado",
      fechaPago: "2026-12-15",
      montoAbonado: 950_000,
      movimientosAbonados: ["m1", "m2"],
    });
  });

  it("el mismo movimiento conciliado dos veces se cuenta una sola vez", async () => {
    await registrarCobroEdpAction("tok-admin", {
      origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 570_000, movimientoId: "m1",
    });
    const r = await registrarCobroEdpAction("tok-admin", {
      origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 570_000, movimientoId: "m1",
    });
    expect(r).toMatchObject({ ok: true, parcial: true, saldoPendiente: 380_000 });
    expect(ver(EDP)).toMatchObject({ estadoPago: "pendiente", montoAbonado: 570_000, movimientosAbonados: ["m1"] });
    expect(ver(FACT).estado).toBe("Pendiente");
  });

  it("el abono se lee del movimiento en el servidor, no del monto que manda el navegador", async () => {
    const r = await registrarCobroEdpAction("tok-admin", {
      origen: "factura", id: "dte_edp_p1_e1", montoCobrado: 950_000, movimientoId: "m1",
    });
    expect(r).toMatchObject({ ok: true, parcial: true, saldoPendiente: 380_000 });
    expect(ver(FACT).estado).toBe("Pendiente");
  });

  it("rechaza un movimiento de otra organización o un cargo, sin escribir", async () => {
    h.store.set(MOV1, { organizationId: "org2", tipo: "abono", monto: 950_000 });
    h.store.set(MOV2, { organizationId: "org1", tipo: "cargo", monto: 950_000 });
    const antes = JSON.stringify([...h.store]);
    expect((await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", movimientoId: "m1" })).ok).toBe(false);
    expect((await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", movimientoId: "m2" })).ok).toBe(false);
    expect((await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1", movimientoId: "no-existe" })).ok).toBe(false);
    expect(JSON.stringify([...h.store])).toBe(antes);
  });
});

describe("cobrar la cuenta por cobrar de un EDP", () => {
  it("deja la CxC y el EDP cobrados; si ya hay factura vigente también la cierra", async () => {
    const r = await registrarCobroEdpAction("tok-conta", { origen: "cxc", id: "edp_p1_e1", fechaPago: "2026-12-01" });
    expect(r.ok).toBe(true);
    expect(ver(CXC)).toMatchObject({ estadoCobranza: "cobrado", fechaPago: "2026-12-01" });
    expect(ver(EDP)).toMatchObject({ estadoPago: "pagado" });
    expect(ver(FACT)).toMatchObject({ estado: "Pagada" });
  });

  it("no toca una factura anulada que colgaba del EDP", async () => {
    h.store.set(FACT, { ...ver(FACT), estado: "Anulada" });
    await registrarCobroEdpAction("tok-conta", { origen: "cxc", id: "edp_p1_e1" });
    expect(ver(FACT).estado).toBe("Anulada");
  });
});

describe("autorización", () => {
  const casos: Array<[string, string]> = [
    ["rol sin permiso de finanzas (JEFE_TERRENO)", "tok-jefe"],
    ["tenencia de solo lectura", "tok-lector"],
    ["otra organización", "tok-otra"],
    ["token inválido", "tok-falso"],
    ["sin token", ""],
  ];
  it.each(casos)("rechaza %s y no escribe", async (_n, tok) => {
    const antes = JSON.stringify([...h.store]);
    const r = await registrarCobroEdpAction(tok, { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
    expect(JSON.stringify([...h.store])).toBe(antes);
  });

  it("rechaza si el plan no incluye Finanzas", async () => {
    h.estado.plan = false;
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/plan/i);
    expect(ver(EDP).estadoPago).toBe("pendiente");
  });

  it("un proyecto de otra organización bajo un documento propio no se toca", async () => {
    h.store.set("proyectos/p1", { organizationId: "org2" });
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
    expect(ver(FACT).estado).toBe("Pendiente");
  });

  it("un documento de otra organización se ve como inexistente", async () => {
    h.store.set(FACT, { ...ver(FACT), organizationId: "org2" });
    const r = await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" });
    expect(r.ok).toBe(false);
  });

  it("rechaza ids con barras, fechas futuras o inválidas y montos negativos", async () => {
    for (const entrada of [
      { origen: "factura" as const, id: "../proyectos/p1" },
      { origen: "factura" as const, id: "dte_edp_p1_e1", fechaPago: "2999-01-01" },
      { origen: "factura" as const, id: "dte_edp_p1_e1", fechaPago: "2026-13-45" },
      { origen: "factura" as const, id: "dte_edp_p1_e1", montoCobrado: -5 },
      { origen: "otra" as unknown as "factura", id: "dte_edp_p1_e1" },
    ]) {
      expect((await registrarCobroEdpAction("tok-admin", entrada)).ok).toBe(false);
    }
    expect(h.estado.transacciones).toBe(0);
  });

  it("una factura que no nació de un EDP no se cobra por aquí", async () => {
    h.store.set(FACT, { ...ver(FACT), origen: "manual" });
    expect((await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" })).ok).toBe(false);
  });

  it("un EDP aún no aprobado no puede quedar pagado", async () => {
    h.store.set(EDP, { ...ver(EDP), flujoEstado: "enviado" });
    expect((await registrarCobroEdpAction("tok-admin", { origen: "factura", id: "dte_edp_p1_e1" })).ok).toBe(false);
    expect(ver(FACT).estado).toBe("Pendiente");
  });
});

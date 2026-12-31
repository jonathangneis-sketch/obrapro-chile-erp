/**
 * Un sueldo se paga una vez y solo con la liquidación emitida. Integración con
 * Firestore en memoria: la acción de Finanzas y el pago desde RR.HH. dejan
 * siempre la cuenta por pagar y la liquidación en el mismo estado.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({ db: null as DbMemoria | null, sesion: vi.fn(), modulo: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db!.db }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaffPorIdToken: h.sesion }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: h.modulo }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: vi.fn() }));
vi.mock("firebase-admin/firestore", () => ({ FieldPath: {}, FieldValue: {} }));

import { pagarCuentaNominaAction } from "../pagoNominaActions";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";

const LIQ = "liquidaciones_sueldo/t1_2026-11";
const SUELDO = "finanzas_facturacion/nomina_t1_2026-11_sueldo_liquido";
const PREVIRED = "finanzas_facturacion/nomina_t1_2026-11_previred_liquidacion";
const doc = (r: string) => h.db!.docs.get(r) as Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "CONTADOR" },
  });
  h.modulo.mockResolvedValue({ ok: true });
  const cuenta = { organizationId: "orgA", origen: "nomina", liquidacionId: "t1_2026-11", estado: "Pendiente", liquidacionBorrador: true };
  h.db = crearDbMemoria({
    [LIQ]: { organizationId: "orgA", estado: "borrador" },
    [SUELDO]: { ...cuenta, concepto: "sueldo_liquido" },
    [PREVIRED]: { ...cuenta, concepto: "previred_liquidacion" },
  });
});
const emitir = () =>
  liquidacionAdminRepository.registrarEmision("t1_2026-11", "orgA", {
    pdfStoragePath: "x.pdf", pdfHash: "h", contenidoHash: "c", emitidaEn: "2026-11-30T12:00:00.000Z", estado: "emitida",
  });

describe("pagar un sueldo desde Finanzas", () => {
  it("un borrador no se paga, tampoco si la cuenta es antigua y no trae la marca", async () => {
    delete doc(SUELDO).liquidacionBorrador;
    const r = await pagarCuentaNominaAction("tok", "nomina_t1_2026-11_sueldo_liquido");
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("borrador") });
    expect(doc(SUELDO).estado).toBe("Pendiente");
  });

  it("al emitir deja de ser borrador; pagarla deja pagada la liquidación", async () => {
    await emitir();
    expect(doc(SUELDO).liquidacionBorrador).toBe(false);
    expect(doc(PREVIRED).liquidacionBorrador).toBe(false);

    const r = await pagarCuentaNominaAction("tok", "nomina_t1_2026-11_sueldo_liquido", "2026-12-04");
    expect(r).toEqual({ ok: true, yaPagada: false });
    expect(doc(SUELDO)).toMatchObject({ estado: "Pagada", fechaPago: "2026-12-04" });
    expect(doc(LIQ).estado).toBe("pagada");
    expect(doc(PREVIRED).estado).toBe("Pendiente");
  });

  it("pagar Previred no da por pagado el sueldo", async () => {
    await emitir();
    await pagarCuentaNominaAction("tok", "nomina_t1_2026-11_previred_liquidacion");
    expect(doc(PREVIRED).estado).toBe("Pagada");
    expect(doc(LIQ).estado).toBe("emitida");
  });

  it("no ve cuentas de otra empresa y exige rol y plan", async () => {
    await emitir();
    doc(SUELDO).organizationId = "orgB";
    expect(await pagarCuentaNominaAction("tok", "nomina_t1_2026-11_sueldo_liquido")).toMatchObject({ ok: false });
    expect(doc(SUELDO).estado).toBe("Pendiente");

    h.modulo.mockResolvedValue({ ok: false, status: 402, error: "Plan sin Finanzas" });
    expect(await pagarCuentaNominaAction("tok", "nomina_t1_2026-11_previred_liquidacion")).toMatchObject({ ok: false });
    expect(doc(PREVIRED).estado).toBe("Pendiente");
  });
});

describe("pagar un sueldo desde RR.HH.", () => {
  it("deja pagada también la cuenta del sueldo, no la de Previred", async () => {
    await emitir();
    const r = await liquidacionAdminRepository.marcarPagada("t1_2026-11", "orgA", "2026-12-05T15:00:00.000Z");
    expect(r).toEqual({ ok: true });
    expect(doc(SUELDO)).toMatchObject({ estado: "Pagada", fechaPago: "2026-12-05" });
    expect(doc(PREVIRED).estado).toBe("Pendiente");
  });
});

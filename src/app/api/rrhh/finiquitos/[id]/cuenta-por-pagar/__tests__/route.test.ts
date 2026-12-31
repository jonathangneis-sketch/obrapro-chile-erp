import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({ db: null as DbMemoria | null, sesion: vi.fn(), modulo: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db!.db }));
vi.mock("firebase-admin/firestore", () => ({ FieldValue: { serverTimestamp: () => "TS" } }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: h.sesion, ROLES_NOMINA: ["RRHH"] }));
vi.mock("@/lib/auth/moduloGuard", () => ({ verificarModuloDelPlan: h.modulo }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: async () => ({ allowed: true }) }));

import { POST } from "../route";

const CUENTA = "finanzas_facturacion/nomina_finiquito_f1";
const cuenta = () => h.db!.docs.get(CUENTA);
const finiquito = () => h.db!.docs.get("finiquitos/f1") as Record<string, unknown>;
const pedir = () =>
  POST(new NextRequest("http://localhost/x", { method: "POST" }), { params: Promise.resolve({ id: "f1" }) });

beforeEach(() => {
  h.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "orgA", role: "editor", rolAplicacion: "RRHH" } });
  h.modulo.mockResolvedValue({ ok: true });
  h.db = crearDbMemoria();
  h.db.docs.set("finiquitos/f1", {
    organizationId: "orgA", trabajadorNombre: "Ana Uno", trabajadorRut: "1-9", total: 4_500_000,
    fechaTermino: { seconds: 1 },
  });
});
// `structuredClone` de la base en memoria pierde los métodos del Timestamp: se repone aquí.
vi.mock("@/lib/utils/fechaChile", () => ({ fechaISOChile: () => "2026-11-30" }));

describe("cuenta por pagar de un finiquito", () => {
  beforeEach(() => {
    type Tx = { get: (ref: unknown) => Promise<{ data: () => Record<string, unknown> | undefined }> };
    const db = h.db!.db as unknown as { runTransaction: (fn: (tx: Tx) => Promise<unknown>) => Promise<unknown> };
    const original = db.runTransaction.bind(db);
    db.runTransaction = (fn) =>
      original((tx) =>
        fn({
          ...tx,
          get: async (ref) => {
            const s = await tx.get(ref);
            const d = s.data();
            return { ...s, data: () => (d?.fechaTermino ? { ...d, fechaTermino: { toDate: () => new Date("2026-11-30T15:00:00Z") } } : d) };
          },
        }),
      );
  });

  it("la crea con el total guardado; repetir no duplica y corregir el total la actualiza", async () => {
    expect((await pedir()).status).toBe(200);
    expect(cuenta()).toMatchObject({
      organizationId: "orgA", origen: "nomina", monto: 4_500_000, estado: "Pendiente", fechaVencimiento: "2026-11-30",
    });
    expect(await (await pedir()).json()).toMatchObject({ estado: "sin_cambios" });
    finiquito().total = 5_000_000;
    await pedir();
    expect(cuenta()).toMatchObject({ monto: 5_000_000 });
  });

  it("una cuenta pagada no se vuelve a tocar", async () => {
    await pedir();
    (cuenta() as Record<string, unknown>).estado = "Pagada";
    finiquito().total = 9;
    await pedir();
    expect(cuenta()).toMatchObject({ estado: "Pagada", monto: 4_500_000 });
  });

  it("el finiquito de otra empresa no existe para esta; solo lectura no escribe", async () => {
    finiquito().organizationId = "orgB";
    expect((await pedir()).status).toBe(404);
    finiquito().organizationId = "orgA";
    h.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "orgA", role: "lector", rolAplicacion: "RRHH" } });
    expect((await pedir()).status).toBe(403);
    expect(cuenta()).toBeUndefined();
  });
});

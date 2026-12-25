import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * C-1: una escritura `past_due` con datos leídos antes NO debe pisar un pago
 * confirmado entre la lectura y la escritura. Firestore es falso.
 */
const h = vi.hoisted(() => {
  const store: { sub: Record<string, unknown> | undefined } = { sub: undefined };
  const ref = {
    get: async () => ({ exists: store.sub !== undefined, data: () => store.sub }),
    update: async (v: Record<string, unknown>) => {
      store.sub = { ...(store.sub ?? {}), ...v };
    },
  };
  const runTransaction = async (fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      get: (r: typeof ref) => r.get(),
      update: (r: typeof ref, v: Record<string, unknown>) => r.update(v),
    });
  return { store, ref, db: { runTransaction } };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => h.db }));

import { marcarVencidaSiCorresponde } from "../marcarVencida";

const AHORA = new Date("2026-12-10T15:00:00.000Z");
const enDias = (n: number) => new Date(AHORA.getTime() + n * 86_400_000).toISOString();

beforeEach(() => {
  h.store.sub = { plan: "pro", estado: "active", venceEn: enDias(-1) };
});

describe("marcarVencidaSiCorresponde", () => {
  it("activa y vencida: queda past_due", async () => {
    const r = await marcarVencidaSiCorresponde(h.ref as never, AHORA);
    expect(r.actualizada).toBe(true);
    expect(h.store.sub).toMatchObject({ estado: "past_due" });
  });

  it("vencida y cancelada al vencer: queda cancelled", async () => {
    h.store.sub = { plan: "pro", estado: "active", venceEn: enDias(-1), cancelaAlVencer: true };
    await marcarVencidaSiCorresponde(h.ref as never, AHORA);
    expect(h.store.sub).toMatchObject({ estado: "cancelled" });
  });

  it("CARRERA: el pago se confirma entre la lectura vieja y la escritura: NO se pisa (sigue active, venceEn futuro)", async () => {
    // El llamador leyó la suscripción vencida (foto vieja)…
    const fotoVieja = (await h.ref.get()).data() as { estado: string; venceEn: string };
    expect(fotoVieja.estado).toBe("active");
    expect(Date.parse(fotoVieja.venceEn)).toBeLessThan(AHORA.getTime());
    // …el webhook confirma el pago y renueva…
    h.store.sub = { plan: "pro", estado: "active", venceEn: enDias(30), ultimoPagoOrden: "OP-2" };
    // …y recién entonces el llamador intenta marcarla vencida.
    const r = await marcarVencidaSiCorresponde(h.ref as never, AHORA);
    expect(r.actualizada).toBe(false);
    expect(h.store.sub).toMatchObject({ estado: "active", venceEn: enDias(30) });
    expect(r.sub).toMatchObject({ estado: "active", venceEn: enDias(30) }); // devuelve el documento fresco
  });

  it("ya estaba past_due (otra corrida lo marcó): no vuelve a escribir", async () => {
    h.store.sub = { plan: "pro", estado: "past_due", venceEn: enDias(-1) };
    const r = await marcarVencidaSiCorresponde(h.ref as never, AHORA);
    expect(r.actualizada).toBe(false);
  });

  it("sin documento: nada", async () => {
    h.store.sub = undefined;
    expect(await marcarVencidaSiCorresponde(h.ref as never, AHORA)).toEqual({ sub: null, actualizada: false });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

/** A1: la alerta es una por origen y día, y `claveExtra` separa casos distintos. */
const h = vi.hoisted(() => ({
  existentes: new Set<string>(),
  ids: [] as string[],
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: (id: string) => ({
        get: async () => ({ exists: h.existentes.has(id) }),
        set: async () => {
          h.existentes.add(id);
          h.ids.push(id);
        },
      }),
    }),
  }),
}));

import { crearAlertaSistema } from "../parametrosLegalesAdminService";

const A = { origen: "ley-karin-aviso", gravedad: "critica" as const, titulo: "t", detalle: [] };
const HOY = "2026-12-05T12:00:00.000Z";

beforeEach(() => {
  h.existentes.clear();
  h.ids = [];
});

describe("crearAlertaSistema", () => {
  it("sin claveExtra conserva el comportamiento anterior: una por origen y día", async () => {
    expect(await crearAlertaSistema(A, HOY)).toBe(true);
    expect(await crearAlertaSistema(A, HOY)).toBe(false);
    expect(h.ids).toEqual(["ley-karin-aviso-2026-12-05"]);
  });

  it("con claveExtra distinta, dos casos el mismo día no se tapan entre sí", async () => {
    expect(await crearAlertaSistema(A, HOY, "orgA-KARIN-1")).toBe(true);
    expect(await crearAlertaSistema(A, HOY, "orgB-KARIN-2")).toBe(true);
    expect(await crearAlertaSistema(A, HOY, "orgA-KARIN-1")).toBe(false);
    expect(h.ids).toHaveLength(2);
  });

  it("la clave extra no puede romper el id (sin barras)", async () => {
    await crearAlertaSistema(A, HOY, "org/../x");
    expect(h.ids[0]).not.toContain("/");
  });
});

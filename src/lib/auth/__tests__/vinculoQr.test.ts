import { describe, expect, it } from "vitest";
import type { Firestore } from "firebase-admin/firestore";
import { VIGENCIA_VINCULO_MS, leerVinculo } from "../vinculoQr";

const AHORA = Date.parse("2026-12-27T15:00:00Z");

function dbCon(doc: Record<string, unknown> | null): Firestore {
  return {
    collection: () => ({
      doc: () => ({
        get: async () => ({ exists: doc !== null, data: () => doc }),
      }),
    }),
  } as unknown as Firestore;
}

const base = { trabajadorId: "t1", organizationId: "org1", proyectoId: "p1", metodo: "pin" };

describe("leerVinculo: vigencia del vínculo sesión ↔ trabajador", () => {
  it("vínculo reciente: se devuelve con su trabajador", async () => {
    const v = await leerVinculo(dbCon({ ...base, vinculadoEn: AHORA - 60_000 }), "org1", "u1", AHORA);
    expect(v?.trabajadorId).toBe("t1");
  });

  it("justo en el límite de la vigencia: todavía vale", async () => {
    const v = await leerVinculo(dbCon({ ...base, vinculadoEn: AHORA - VIGENCIA_VINCULO_MS }), "org1", "u1", AHORA);
    expect(v).not.toBeNull();
  });

  it("un milisegundo después del límite: la sesión vuelve a estar libre", async () => {
    const v = await leerVinculo(dbCon({ ...base, vinculadoEn: AHORA - VIGENCIA_VINCULO_MS - 1 }), "org1", "u1", AHORA);
    expect(v).toBeNull();
  });

  it("vínculo del día anterior: vencido", async () => {
    const v = await leerVinculo(dbCon({ ...base, vinculadoEn: AHORA - 24 * 3_600_000 }), "org1", "u1", AHORA);
    expect(v).toBeNull();
  });

  it("documento antiguo sin fecha: se trata como vencido (pide el PIN una vez)", async () => {
    expect(await leerVinculo(dbCon({ ...base }), "org1", "u1", AHORA)).toBeNull();
    expect(await leerVinculo(dbCon({ ...base, vinculadoEn: 0 }), "org1", "u1", AHORA)).toBeNull();
    expect(await leerVinculo(dbCon({ ...base, vinculadoEn: "ayer" }), "org1", "u1", AHORA)).toBeNull();
  });

  it("sin vínculo, o sin trabajador: libre", async () => {
    expect(await leerVinculo(dbCon(null), "org1", "u1", AHORA)).toBeNull();
    expect(await leerVinculo(dbCon({ vinculadoEn: AHORA }), "org1", "u1", AHORA)).toBeNull();
  });

  it("la vigencia es de 16 horas (cubre una jornada larga)", () => {
    expect(VIGENCIA_VINCULO_MS).toBe(16 * 60 * 60 * 1000);
  });
});

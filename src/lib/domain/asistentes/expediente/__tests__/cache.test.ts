import { describe, expect, it } from "vitest";
import { claveCacheExpediente, type InsumosCache } from "../cache";

const base: InsumosCache = {
  modo: "pregunta",
  consulta: "¿Qué espesor tiene el radier?",
  documentos: [
    { id: "doc_a", hash: "ha" },
    { id: "doc_b", hash: "hb" },
  ],
  presupuestoChars: 60_000,
  versionPrompt: "expediente@v1",
};

describe("claveCacheExpediente", () => {
  it("es estable y de 64 hex", () => {
    expect(claveCacheExpediente(base)).toMatch(/^[0-9a-f]{64}$/);
    expect(claveCacheExpediente(base)).toBe(claveCacheExpediente({ ...base }));
  });
  it("no depende del orden de los documentos ni de tildes/mayúsculas de la consulta", () => {
    expect(claveCacheExpediente({ ...base, documentos: [...base.documentos].reverse(), consulta: "que ESPESOR tiene el radier" })).toBe(
      claveCacheExpediente({ ...base, consulta: "Qué espesor tiene el radier" }),
    );
  });
  it.each([
    ["otra consulta", { consulta: "¿Qué resistencia tiene el hormigón?" }],
    ["otro modo", { modo: "comparar" as const }],
    ["otro hash de documento", { documentos: [{ id: "doc_a", hash: "CAMBIO" }, { id: "doc_b", hash: "hb" }] }],
    ["un documento menos", { documentos: [{ id: "doc_a", hash: "ha" }] }],
    ["otro prompt", { versionPrompt: "expediente@v2" }],
    ["otro presupuesto", { presupuestoChars: 30_000 }],
    ["otro extra", { extra: "historial" }],
  ])("cambia con %s", (_n, cambio) => {
    expect(claveCacheExpediente({ ...base, ...cambio })).not.toBe(claveCacheExpediente(base));
  });
});

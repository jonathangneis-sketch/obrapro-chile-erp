import { describe, expect, it } from "vitest";
import { construirRegistroAuditoria } from "../registroAuditoria";

const ctx = { organizationId: "org-1", userId: "u-1" };
const AHORA = "2026-12-27T12:00:00.000Z";

describe("construirRegistroAuditoria", () => {
  it("guarda los nombres de los campos y NUNCA sus valores", () => {
    const payload = {
      montoOferta: 987_654_321,
      margenPct: 18.5,
      cliente: "Cliente Demo",
      updatedAt: AHORA,
    };
    const r = construirRegistroAuditoria(ctx, "UPDATE", "crm_propuestas", "p1", payload, AHORA);
    expect(r.camposModificados).toEqual(["cliente", "margenPct", "montoOferta", "updatedAt"]);
    const texto = JSON.stringify(r);
    expect(texto).not.toContain("987654321");
    expect(texto).not.toContain("18.5");
    expect(texto).not.toContain("Cliente Demo");
    expect(r).not.toHaveProperty("payload");
    expect(r).not.toHaveProperty("previousData");
  });

  it("conserva quién, dónde y cuándo", () => {
    const r = construirRegistroAuditoria(ctx, "CREATE", "crm_oportunidades", "o9", { a: 1 }, AHORA);
    expect(r).toMatchObject({
      organizationId: "org-1",
      userId: "u-1",
      action: "CREATE",
      collection: "crm_oportunidades",
      documentId: "o9",
      timestamp: AHORA,
    });
  });

  it("al borrar no registra campos", () => {
    const r = construirRegistroAuditoria(ctx, "DELETE", "crm_oportunidades", "o9", null, AHORA);
    expect(r.camposModificados).toEqual([]);
  });

  it("un borrado con carga aún así no registra campos", () => {
    const r = construirRegistroAuditoria(ctx, "DELETE", "x", "1", { secreto: 1 }, AHORA);
    expect(r.camposModificados).toEqual([]);
  });
});

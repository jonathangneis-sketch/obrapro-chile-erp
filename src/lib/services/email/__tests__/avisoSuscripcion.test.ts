import { describe, expect, it, vi } from "vitest";

const enviar = vi.hoisted(() => vi.fn(async (...a: unknown[]) => ({ ok: a.length >= 0 })));
vi.mock("../enviarEmail", () => ({ enviarEmail: enviar }));

import { asuntoAvisoSuscripcion, enviarAvisoSuscripcion, htmlAvisoSuscripcion } from "../avisoSuscripcion";

const base = {
  destinatario: "admin@ejemplo.cl",
  organizationId: "org_A",
  planNombre: "Pro",
  venceEn: "2026-12-20T15:00:00.000Z",
  graciaHasta: "2026-12-23T15:00:00.000Z",
  enlaceFacturacion: "https://obrapro.cl/dashboard/billing",
} as const;

describe("correos de vencimiento de suscripción", () => {
  it.each(["7d", "3d", "1d", "vence", "corte"] as const)("tramo %s: asunto sin datos personales y enlace a facturación", (tramo) => {
    const asunto = asuntoAvisoSuscripcion(tramo, "Pro");
    expect(asunto).toMatch(/ObraPro/);
    expect(asunto).not.toContain("@");
    const html = htmlAvisoSuscripcion({ ...base, tramo });
    expect(html).toContain("https://obrapro.cl/dashboard/billing");
    expect(html).not.toContain("admin@ejemplo.cl");
    expect(html).not.toContain("org_A");
  });

  it("en gracia informa hasta cuándo se mantiene el plan", () => {
    const html = htmlAvisoSuscripcion({ ...base, tramo: "vence" });
    expect(html).toContain("23 de diciembre");
  });

  it("escapa el nombre del plan", () => {
    expect(htmlAvisoSuscripcion({ ...base, tramo: "7d", planNombre: "<img onerror=x>" })).not.toMatch(/<img(?![^>]*obrapro-email\.png)/);
  });

  it("un correo por destinatario, con evento y organización para la bitácora", async () => {
    await enviarAvisoSuscripcion({ ...base, tramo: "3d" });
    const [para, asunto, , etiqueta, opciones] = enviar.mock.calls[0] as unknown as [string, string, string, string, Record<string, unknown>];
    expect(para).toBe("admin@ejemplo.cl");
    expect(asunto).toContain("3 días");
    expect(etiqueta).toBe("suscripciones");
    expect(opciones).toMatchObject({ evento: "suscripcion_vencimiento", organizationId: "org_A" });
  });
});

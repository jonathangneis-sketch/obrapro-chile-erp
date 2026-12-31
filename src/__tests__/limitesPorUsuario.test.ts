/**
 * Topes por persona, empresa y destinatario (auditoría de seguridad, punto 8).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const h = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: h.check }));

import { limitar, limitarInvitacion } from "@/lib/security/limiteUsuario";

beforeEach(() => h.check.mockReset().mockResolvedValue({ allowed: true, resetInMs: 0 }));

describe("limiteUsuario", () => {
  it("responde 429 con Retry-After al pasar el tope", async () => {
    h.check.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    const res = await limitar("x:u1", 1);
    expect(res?.status).toBe(429);
    expect(res?.headers.get("Retry-After")).toBe("30");
  });

  it("las invitaciones cuentan por empresa y por destinatario, sin guardar el correo", async () => {
    expect(await limitarInvitacion("org1", "Persona@Empresa.cl ")).toBeNull();
    expect(await limitarInvitacion("org1", "persona@empresa.cl")).toBeNull();
    const claves = h.check.mock.calls.map((c) => c[0] as string);
    expect(claves[0]).toBe("invitacion-empresa:org1");
    expect(claves[1]).toBe(claves[3]);
    expect(claves[1]).not.toContain("persona");
  });
});

describe("cada ruta que envía correos o genera PDF aplica su tope", () => {
  it.each([
    "org/invite",
    "org/invitations",
    "org/invitations/[id]/reenviar",
    "memorias/gas",
    "memorias/sanitario",
    "memorias/termico",
    "prevencion/registros/[id]/completar",
    "integraciones/erp-webhook",
    "portal/liquidaciones/[id]/pdf",
    "portal/contratos/[id]/pdf",
    "portal/finiquitos/[id]/pdf",
    "portal/documentos/[id]/archivo",
    "portal/empresa/documentos/[tipo]/archivo",
  ])("%s", (ruta) => {
    const codigo = readFileSync(`src/app/api/${ruta}/route.ts`, "utf8");
    expect(codigo).toMatch(/await limitar(Invitacion)?\(/);
  });
});

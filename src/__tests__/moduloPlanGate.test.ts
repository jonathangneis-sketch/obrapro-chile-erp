import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * Candado de PLAN sobre los módulos de RRHH (server-side).
 *
 * Hasta sep-2026 el acceso a Capital Humano se decidía SOLO por rol: una
 * organización en plan gratuito podía emitir liquidaciones con solo asignarle
 * el rol RRHH a alguien. Estos tests fijan el comportamiento nuevo para que no
 * se pierda en una refactorización: mismo usuario, mismo rol, distinto plan.
 *
 * Se verifica también el código de estado: 402 (Payment Required) y no 403,
 * porque "no tienes permiso" sería falso — el permiso lo tiene, lo que falta es
 * que la empresa contrate el módulo.
 */
const h = vi.hoisted(() => ({ getActivePlan: vi.fn() }));

vi.mock("@/lib/auth/apiSession", () => ({
  ROLES_NOMINA: ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR"],
  verificarSesionStaff: async () => ({
    ok: true,
    sesion: {
      uid: "u1",
      organizationId: "org_A",
      role: "owner",
      rolAplicacion: "RRHH",
      email: "rrhh@empresa.cl",
    },
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: true, resetInMs: 0 }),
  getClientIp: () => "test-ip",
  RATE_LIMIT_CONFIGS: { DEFAULT: { maxRequests: 20, windowMs: 60_000 } },
}));
vi.mock("@/lib/services/planService", () => ({
  getActivePlan: h.getActivePlan,
}));
vi.mock("@/lib/services/liquidacionEmisionService", () => ({
  liquidacionEmisionService: {
    emitirYNotificar: vi.fn(async () => ({
      ok: true,
      url: "https://ejemplo/x.pdf",
    })),
  },
}));

import { POST as emitirLiquidacion } from "@/app/api/rrhh/liquidaciones/[id]/emitir/route";
import {
  planIncluyeModulo,
  moduloDeColeccion,
} from "@/lib/domain/billing/moduloAcceso";

const req = () =>
  new NextRequest("http://localhost/api/rrhh/liquidaciones/L1/emitir", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });

const params = { params: Promise.resolve({ id: "L1" }) };

beforeEach(() => {
  h.getActivePlan.mockReset();
});

describe("Candado de plan — emisión de liquidaciones", () => {
  it("plan free → 402, aunque el rol sea RRHH", async () => {
    h.getActivePlan.mockResolvedValueOnce("free");
    const res = await emitirLiquidacion(req(), params);
    expect(res.status).toBe(402);
    const json = await res.json();
    expect(json.error).toMatch(/Capital Humano/);
  });

  it("plan estudio → 402 (RRHH no está incluido en Estudio)", async () => {
    h.getActivePlan.mockResolvedValueOnce("estudio");
    const res = await emitirLiquidacion(req(), params);
    expect(res.status).toBe(402);
  });

  it("plan pro → pasa el candado (no responde 402)", async () => {
    h.getActivePlan.mockResolvedValueOnce("pro");
    const res = await emitirLiquidacion(req(), params);
    expect(res.status).not.toBe(402);
  });
});

describe("Mapa de módulos por plan", () => {
  it("free y estudio no incluyen RRHH ni Finanzas; pro y enterprise sí", () => {
    expect(planIncluyeModulo("free", "rrhh")).toBe(false);
    expect(planIncluyeModulo("estudio", "finanzas")).toBe(false);
    expect(planIncluyeModulo("pro", "rrhh")).toBe(true);
    expect(planIncluyeModulo("enterprise", "finanzas")).toBe(true);
  });

  it("un plan desconocido cae a free (fail-closed), no a Pro", () => {
    expect(planIncluyeModulo("plan_inventado", "rrhh")).toBe(false);
    expect(planIncluyeModulo(undefined, "finanzas")).toBe(false);
  });

  it("las colecciones sensibles están mapeadas a su módulo", () => {
    expect(moduloDeColeccion("liquidaciones_sueldo")).toBe("rrhh");
    expect(moduloDeColeccion("finanzas_facturacion")).toBe("finanzas");
    expect(moduloDeColeccion("ordenes_compra")).toBe("abastecimiento");
    // Una colección del núcleo del producto NO debe quedar sujeta a plan:
    // los proyectos son lo que el plan gratuito sí incluye.
    expect(moduloDeColeccion("proyectos")).toBeNull();
  });
});

/**
 * Permisos por rol en endpoints que solo excluían a «lector».
 * Cada caso dice quién NO debe pasar y quién sí (los que usan la pantalla).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES_VALIDOS } from "@/lib/domain/rbac/permissions";
import { tenancyParaRolAplicacion } from "@/lib/auth/rolesOrg";
import type { RolObrasPro } from "@/types/core";

const h = vi.hoisted(() => ({
  rol: "ADMIN" as string,
  tenancy: "editor" as string,
}));

const claims = () => ({
  uid: "u1",
  organizationId: "org_A",
  role: h.tenancy,
  rolAplicacion: h.rol,
  email_verified: true,
  firebase: { sign_in_provider: "password" },
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: async () => claims() }),
  // Quien pasa el control de rol llega hasta aquí.
  adminDb: () => {
    throw new Error("PASO_EL_CONTROL");
  },
}));
vi.mock("@/lib/auth/apiAuth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/apiAuth")>()),
  verifyRequestAuth: async () => ({ ...claims(), payload: claims(), error: null }),
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: async () => ({ ok: true, sesion: claims() }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: false, resetInMs: 1000 }),
  getClientIp: () => "198.51.100.7",
  rateLimiter: { checkLimit: async () => ({ allowed: false, resetInMs: 1000 }) },
  RATE_LIMIT_CONFIGS: { AI: {}, DEFAULT: {}, BASES_IA: {} },
}));
vi.mock("@/lib/security/rateLimit", () => ({
  checkRateLimitAsync: async () => ({ allowed: false, resetIn: 1000 }),
  rateLimitHeaders: () => ({}),
}));

beforeEach(() => {
  h.rol = "ADMIN";
  h.tenancy = "editor";
});

type Manejador = (req: never, ctx: never) => Promise<Response>;
const ctx = { params: Promise.resolve({ id: "p1", fecha: "2026-12-01" }) };
const req = (method: string) =>
  Object.assign(
    new Request("http://localhost/api/x", {
      method,
      headers: { "content-type": "application/json", authorization: "Bearer t" },
      body: "no-es-json",
    }),
    { cookies: { get: () => undefined } },
  );

/** 403 = bloqueado por rol; cualquier otra cosa = pasó el control. */
async function puede(cargar: () => Promise<unknown>, metodo: string, rol: RolObrasPro) {
  h.rol = rol;
  h.tenancy = tenancyParaRolAplicacion(rol);
  const modulo = (await cargar()) as Record<string, Manejador>;
  const res = await modulo[metodo](req(metodo) as never, ctx as never);
  return res.status !== 403;
}

const IA = ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "PRESUPUESTADOR"];
const PROYECTOS = [...IA, "JEFE_TERRENO"];
// El catálogo de recursos lo mantiene también el bodeguero.
const CATALOGO = [...PROYECTOS, "BODEGUERO"];

const CASOS: Array<[string, () => Promise<unknown>, string, string[]]> = [
  ["ai", () => import("@/app/api/ai/route"), "POST", IA],
  ["ai/audit", () => import("@/app/api/ai/audit/route"), "POST", IA],
  ["gemini/chat", () => import("@/app/api/gemini/chat/route"), "POST", IA],
  ["ia/copilot", () => import("@/app/api/ia/copilot/route"), "POST", IA],
  ["copiloto", () => import("@/app/api/copiloto/route"), "POST", PROYECTOS],
  ["resources POST", () => import("@/app/api/resources/route"), "POST", CATALOGO],
  ["resources PUT", () => import("@/app/api/resources/[id]/route"), "PUT", CATALOGO],
  ["webhooks/n8n", () => import("@/app/api/webhooks/n8n/route"), "POST", PROYECTOS],
  ["erp-webhook", () => import("@/app/api/integraciones/erp-webhook/route"), "POST",
    ["SUPER_ADMIN", "ADMIN", "CONTADOR", "GERENTE_PROYECTO"]],
  ["analizar-bases", () => import("@/app/api/licitaciones/analizar-bases/route"), "POST", IA],
  ["parte diario PUT", () => import("@/app/api/proyectos/[id]/partes-diarios/[fecha]/route"), "PUT",
    ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO", "JEFE_TERRENO"]],
];

describe("permisos por rol", () => {
  it.each(CASOS)("%s: solo pasan los roles del módulo", async (_n, cargar, metodo, permitidos) => {
    const pasan: string[] = [];
    for (const rol of ROLES_VALIDOS) if (await puede(cargar, metodo, rol)) pasan.push(rol);
    expect([...pasan].sort()).toEqual([...permitidos].sort());
  });
});

describe("server actions: solo Recursos Humanos", () => {
  const RRHH = ["SUPER_ADMIN", "ADMIN", "RRHH"];

  async function roles(accion: () => Promise<unknown>) {
    const pasan: string[] = [];
    for (const rol of ROLES_VALIDOS) {
      h.rol = rol;
      h.tenancy = tenancyParaRolAplicacion(rol);
      const mensaje = await accion().then(() => "", (e: Error) => e.message);
      if (!/No autorizado/.test(mensaje)) pasan.push(rol);
    }
    return pasan.sort();
  }

  it("crearQRTokenAction", async () => {
    const { crearQRTokenAction } = await import("@/app/actions/asistenciaActions");
    const entrada = {
      organizationId: "org_A",
      proyectoId: "p1",
      proyectoNombre: "Obra",
      geocerca: { lat: 0, lng: 0, radioMetros: 100 },
    };
    expect(await roles(() => crearQRTokenAction("t", entrada))).toEqual([...RRHH].sort());
  });

  it("comité paritario (cphsActions)", async () => {
    const { createCPHSRegistroAction } = await import("@/app/actions/cphsActions");
    expect(await roles(() => createCPHSRegistroAction("t", {}))).toEqual([...RRHH].sort());
  });
});

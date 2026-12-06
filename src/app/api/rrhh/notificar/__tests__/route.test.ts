/**
 * POST /api/rrhh/notificar: avisa por correo que hay liquidación disponible.
 *
 * Protege: sesión (401), rol de nómina (403), plan con RRHH (402), límite de
 * tasa (429), cuerpo válido (400), que una liquidación de otra organización no
 * dispare ningún correo ni escritura, el conteo honesto (notificados / sin
 * correo / con error) y que ningún error devuelva texto interno.
 * Solo se simulan los bordes: Firebase Admin, plan, límite de tasa y el envío de correo.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  plan: vi.fn(),
  limite: vi.fn(),
  correo: vi.fn(),
  estado: { db: null as unknown },
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar }),
  adminDb: () => m.estado.db,
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.plan }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit: m.limite }));
vi.mock("@/lib/services/email/rrhhNotificaciones", () => ({ notificarLiquidacion: m.correo }));
vi.mock("@/lib/utils/appOrigin", () => ({ resolverAppOrigin: () => "https://app.test" }));

import { POST } from "../route";
import { limpiarCacheRevocacion } from "@/lib/auth/verificacionRevocada";

const claimsOk = {
  uid: "u1",
  organizationId: "orgA",
  role: "editor",
  rolAplicacion: "RRHH",
  email_verified: true,
  firebase: { sign_in_provider: "password" },
};

let fake: DbMemoria;

function montar() {
  fake = crearDbMemoria({
    "trabajadores/tA": { organizationId: "orgA", nombres: "Ana", apellidos: "Rojas", correo: "ana@a.cl" },
    "trabajadores/tA2": { organizationId: "orgA", nombres: "Luis", apellidos: "Soto" }, // sin correo
    "trabajadores/tB": { organizationId: "orgB", nombres: "Beto", apellidos: "Ajeno", correo: "beto@b.cl" },
    "liquidaciones_sueldo/lA": { organizationId: "orgA", trabajadorId: "tA", periodo: "2026-10", alcanceLiquido: 700_000 },
    "liquidaciones_sueldo/lA2": { organizationId: "orgA", trabajadorId: "tA2", periodo: "2026-10", alcanceLiquido: 650_000 },
    "liquidaciones_sueldo/lB": { organizationId: "orgB", trabajadorId: "tB", periodo: "2026-10", alcanceLiquido: 900_000 },
    "portal_trabajadores/p1": { trabajadorId: "tA", correo: "ana.portal@a.cl" },
  });
  m.estado.db = fake.db;
}

const llamar = (cuerpo: unknown, auth: string | null = "Bearer tok") => {
  const headers = new Headers({ "content-type": "application/json" });
  if (auth !== null) headers.set("authorization", auth);
  return POST(
    new NextRequest("http://localhost/api/rrhh/notificar", {
      method: "POST",
      headers,
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );
};
const unaLiq = { liquidaciones: [{ id: "lA", trabajadorId: "tA" }] };

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
  vi.spyOn(console, "error").mockImplementation(() => {});
  montar();
  m.verificar.mockResolvedValue(claimsOk);
  m.plan.mockResolvedValue("pro");
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
  m.correo.mockResolvedValue({ ok: true });
});

describe("POST /api/rrhh/notificar", () => {
  it("sin cabecera Authorization: 401, sin correos ni lecturas", async () => {
    const res = await llamar(unaLiq, null);
    expect(res.status).toBe(401);
    expect(m.correo).not.toHaveBeenCalled();
    expect(fake.consultas).toHaveLength(0);
  });

  it("token inválido: 401 sin filtrar el motivo interno", async () => {
    m.verificar.mockRejectedValue(new Error("auth/argument-error detalle-interno"));
    const res = await llamar(unaLiq);
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.correo).not.toHaveBeenCalled();
  });

  it.each(["JEFE_TERRENO", "CLIENTE", "ITO", "BODEGUERO", ""])("rol %s: 403 y no se envía nada", async (rol) => {
    m.verificar.mockResolvedValue({ ...claimsOk, rolAplicacion: rol });
    expect((await llamar(unaLiq)).status).toBe(403);
    expect(m.correo).not.toHaveBeenCalled();
  });

  it("cuenta del portal del trabajador: 403", async () => {
    m.verificar.mockResolvedValue({ ...claimsOk, portal: true });
    expect((await llamar(unaLiq)).status).toBe(403);
    expect(m.correo).not.toHaveBeenCalled();
  });

  it("plan sin módulo RRHH: 402", async () => {
    m.plan.mockResolvedValue("free");
    expect((await llamar(unaLiq)).status).toBe(402);
    expect(m.correo).not.toHaveBeenCalled();
  });

  it("límite de tasa excedido: 429, el límite es por usuario", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 30_000 });
    expect((await llamar(unaLiq)).status).toBe(429);
    expect(m.limite.mock.calls[0][0]).toBe("notificar:u1");
    expect(m.correo).not.toHaveBeenCalled();
  });

  it("body que no es JSON: 400", async () => {
    expect((await llamar("{no-es-json")).status).toBe(400);
    expect(m.correo).not.toHaveBeenCalled();
  });

  it.each([{}, { liquidaciones: [] }, { liquidaciones: "lA" }, { liquidaciones: null }])(
    "sin liquidaciones válidas %j: 400",
    async (cuerpo) => {
      expect((await llamar(cuerpo)).status).toBe(400);
      expect(m.correo).not.toHaveBeenCalled();
    },
  );

  it("camino feliz: envía al correo del portal (prioridad), con el enlace de la app, y deja constancia", async () => {
    const res = await llamar(unaLiq);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ success: true, notificados: 1, sinCorreo: 0, conError: 0 });
    expect(m.correo).toHaveBeenCalledTimes(1);
    expect(m.correo).toHaveBeenCalledWith(
      expect.objectContaining({
        destinatario: "ana.portal@a.cl",
        nombreTrabajador: "Ana Rojas",
        periodo: "2026-10",
        alcanceLiquido: 700_000,
        portalUrl: "https://app.test/portal/remuneraciones",
      }),
    );
    expect(fake.docs.get("liquidaciones_sueldo/lA")).toMatchObject({ notificadoA: "ana.portal@a.cl" });
  });

  it("sin correo del portal cae al de la ficha; sin ninguno se cuenta como 'sin correo'", async () => {
    fake.docs.delete("portal_trabajadores/p1");
    const res = await llamar({
      liquidaciones: [
        { id: "lA", trabajadorId: "tA" },
        { id: "lA2", trabajadorId: "tA2" },
      ],
    });
    const body = await res.json();
    expect(body).toMatchObject({ notificados: 1, sinCorreo: 1, conError: 0 });
    expect(m.correo).toHaveBeenCalledTimes(1);
    expect(m.correo.mock.calls[0][0].destinatario).toBe("ana@a.cl");
  });

  it("aislamiento: la liquidación de OTRA organización no envía correo ni se marca", async () => {
    const res = await llamar({ liquidaciones: [{ id: "lB", trabajadorId: "tB" }], organizationId: "orgB" });
    const body = await res.json();
    expect(body).toMatchObject({ notificados: 0, sinCorreo: 1 });
    expect(m.correo).not.toHaveBeenCalled();
    expect(fake.escriturasEn("liquidaciones_sueldo/lB")).toHaveLength(0);
  });

  it("liquidación o trabajador inexistente: cuenta como 'sin correo', sin error 500", async () => {
    const res = await llamar({ liquidaciones: [{ id: "no-existe", trabajadorId: "tA" }] });
    expect(res.status).toBe(200);
    expect((await res.json()).sinCorreo).toBe(1);
    expect(m.correo).not.toHaveBeenCalled();
  });

  it("falla del envío: se cuenta como error, no se marca como notificada y no se filtra el detalle", async () => {
    m.correo.mockResolvedValue({ ok: false, error: "resend: secreto-interno" });
    const res = await llamar(unaLiq);
    const texto = await res.text();
    expect(JSON.parse(texto)).toMatchObject({ notificados: 0, conError: 1 });
    expect(texto).not.toContain("secreto-interno");
    expect(fake.docs.get("liquidaciones_sueldo/lA")).not.toHaveProperty("notificadoEn");
  });

  it("una excepción al procesar una liquidación no tumba el lote ni filtra el detalle", async () => {
    m.correo.mockRejectedValueOnce(new Error("red: secreto-interno"));
    const res = await llamar({
      liquidaciones: [
        { id: "lA", trabajadorId: "tA" },
        { id: "lA2", trabajadorId: "tA" },
      ],
    });
    const texto = await res.text();
    expect(res.status).toBe(200);
    expect(texto).not.toContain("secreto-interno");
    expect(JSON.parse(texto).conError).toBeGreaterThanOrEqual(1);
  });

  // HALLAZGO (no corregido aquí): la ruta valida que la LIQUIDACIÓN sea de la organización, pero no
  // que el `trabajadorId` del body sea el de esa liquidación ni que ese trabajador sea de la misma
  // organización. Un administrador de orgA puede enviar la liquidación de uno de sus trabajadores
  // al correo de un trabajador de orgB con solo conocer su id (importe, período y nombre ajeno).
  it.fails("un trabajador de OTRA organización no recibe correo aunque su id vaya en el body", async () => {
    const res = await llamar({ liquidaciones: [{ id: "lA", trabajadorId: "tB" }] });
    expect(res.status).toBeLessThan(500);
    expect(m.correo).not.toHaveBeenCalled();
  });
});

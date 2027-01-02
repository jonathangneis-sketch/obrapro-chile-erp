import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/auth/moduloGuard", () => ({
  verificarModuloDelPlan: vi.fn(async () => ({ ok: true as const })),
}));
const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  actualizar: vi.fn(),
  auditoria: vi.fn(),
}));

vi.mock("@/lib/auth/apiSession", async () => {
  const real = await vi.importActual<typeof import("@/lib/auth/apiSession")>("@/lib/auth/apiSession");
  return { ...real, verificarSesionStaff: m.sesion };
});
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: { actualizarTrabajador: m.actualizar },
}));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditoria }));

import { POST } from "../route";

const llamar = (cuerpo: unknown, id = "t1") =>
  POST(
    new NextRequest(`http://localhost/api/rrhh/trabajadores/${id}/epp`, {
      method: "POST",
      headers: { Authorization: "Bearer t", "Content-Type": "application/json" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.sesion.mockResolvedValue({
    ok: true,
    sesion: { uid: "u1", organizationId: "org1", role: "editor", rolAplicacion: "RRHH" },
  });
  m.actualizar.mockResolvedValue(true);
  m.auditoria.mockResolvedValue(undefined);
});

describe("POST /api/rrhh/trabajadores/[id]/epp", () => {
  it("lo registran RRHH y la jefatura de terreno; no ITO, cliente ni subcontratista", async () => {
    await llamar({ eppDetalle: "casco" });
    const roles = m.sesion.mock.calls[0][1] as string[];
    expect(roles).toEqual(["SUPER_ADMIN", "ADMIN", "RRHH", "JEFE_TERRENO"]);
    expect(roles).not.toContain("ITO");
    expect(roles).not.toContain("CLIENTE");
    expect(roles).not.toContain("SUBCONTRATISTA");
  });

  it("sin permiso: conserva el estado, no revela el motivo y no escribe", async () => {
    m.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol es ITO y no puede." });
    const res = await llamar({ eppDetalle: "casco" });
    const body = await res.json();
    expect(res.status).toBe(403);
    expect(body).toEqual({ error: "No autorizado" });
    expect(m.actualizar).not.toHaveBeenCalled();
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("la organización sale de la sesión, no del cuerpo", async () => {
    const res = await llamar({ eppDetalle: "casco", organizationId: "orgAjena" }, "t9");
    expect(res.status).toBe(200);
    expect(m.actualizar).toHaveBeenCalledWith("t9", "org1", expect.any(Object));
    expect(m.auditoria).toHaveBeenCalledWith(expect.objectContaining({ organizationId: "org1" }));
  });

  it("la fecha de entrega la pone el servidor, no el cliente", async () => {
    await llamar({ eppDetalle: "casco", fechaEntregaEPP: "1999-01-01", eppEntregado: false });
    const cambios = m.actualizar.mock.calls[0][2] as Record<string, unknown>;
    expect(cambios["seguridad.eppEntregado"]).toBe(true);
    expect(cambios["seguridad.eppDetalle"]).toBe("casco");
    expect(cambios["seguridad.fechaEntregaEPP"]).not.toBe("1999-01-01");
    expect(Number.isNaN(Date.parse(String(cambios["seguridad.fechaEntregaEPP"])))).toBe(false);
    expect(cambios.fechaEntregaEPP).toBe(cambios["seguridad.fechaEntregaEPP"]);
    expect(Object.keys(cambios).sort()).toEqual(
      ["fechaEntregaEPP", "seguridad.eppDetalle", "seguridad.eppEntregado", "seguridad.fechaEntregaEPP"],
    );
  });

  it("entrega registrada: audita con el actor y el detalle", async () => {
    const res = await llamar({ eppDetalle: "casco, guantes" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(m.auditoria).toHaveBeenCalledTimes(1);
    expect(m.auditoria).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org1",
        entidad: "trabajador",
        entidadId: "t1",
        accion: "epp_entregado",
        realizadoPor: "u1",
        valorNuevo: { eppDetalle: "casco, guantes" },
      }),
    );
  });

  it("trabajador inexistente o de otra organización: 404 sin auditoría", async () => {
    m.actualizar.mockResolvedValue(false);
    const res = await llamar({ eppDetalle: "casco" });
    expect(res.status).toBe(404);
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("falla del repositorio: 500 genérico sin filtrar el error ni auditar", async () => {
    m.actualizar.mockRejectedValue(new Error("secreto-interno"));
    const res = await llamar({ eppDetalle: "casco" });
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.auditoria).not.toHaveBeenCalled();
  });

  it("cuerpo que no es JSON: no escribe y no filtra detalles", async () => {
    const res = await llamar("{no-json");
    const texto = JSON.stringify(await res.json());
    expect(res.status).toBe(400);
    expect(texto).not.toContain("JSON");
    expect(m.actualizar).not.toHaveBeenCalled();
  });

  // ene-2027 (auditoría P0): la ficha manda una lista de chequeo, no texto.
  it("acepta la lista de chequeo que manda la ficha del trabajador", async () => {
    const detalle = { casco: true, botas: true, guantes: false, arnes: true, otros: ["lentes", "chaleco"] };
    const res = await llamar({ eppDetalle: detalle });
    expect(res.status).toBe(200);
    const cambios = m.actualizar.mock.calls[0][2] as Record<string, unknown>;
    expect(cambios["seguridad.eppEntregado"]).toBe(true);
    expect(cambios["seguridad.eppDetalle"]).toEqual(detalle);
  });

  it("rechaza una lista de chequeo con claves o valores que no corresponden", async () => {
    expect((await llamar({ eppDetalle: { casco: "sí" } })).status).toBe(400);
    expect((await llamar({ eppDetalle: { casco: true, sueldo: 1 } })).status).toBe(400);
    expect((await llamar({ eppDetalle: { otros: [1] } })).status).toBe(400);
    expect(m.actualizar).not.toHaveBeenCalled();
  });
});

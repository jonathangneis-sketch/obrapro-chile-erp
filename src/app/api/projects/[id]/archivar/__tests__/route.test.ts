import { beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria } from "@/lib/testing/dbMemoria";

const m = vi.hoisted(() => ({
  sesion: vi.fn(),
  getActivePlan: vi.fn(),
  auditar: vi.fn(),
  db: null as ReturnType<typeof crearDbMemoria> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => m.db!.db }));
vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: m.sesion }));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: m.getActivePlan }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: m.auditar }));

import { POST } from "../route";

const SESION = {
  ok: true,
  sesion: { uid: "u1", organizationId: "org-1", role: "owner", rolAplicacion: "SUPER_ADMIN" },
};

function llamar(id: string, body: unknown) {
  return POST(
    new Request(`http://localhost/api/projects/${id}/archivar`, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }) as never,
    { params: Promise.resolve({ id }) },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.sesion.mockResolvedValue(SESION);
  m.getActivePlan.mockResolvedValue("free");
  m.db = crearDbMemoria({
    "proyectos/p1": { organizationId: "org-1", nombre: "Obra 1", estado: "ACTIVO" },
    "proyectos/p-ajeno": { organizationId: "org-otra", nombre: "Ajena", estado: "ACTIVO" },
  });
});

describe("POST /api/projects/[id]/archivar", () => {
  it("responde 401/403 de la sesión y no toca la base", async () => {
    m.sesion.mockResolvedValueOnce({ ok: false, status: 401, error: "Sesión inválida o expirada." });
    expect((await llamar("p1", { accion: "archivar" })).status).toBe(401);
    m.sesion.mockResolvedValueOnce({ ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." });
    expect((await llamar("p1", { accion: "archivar" })).status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("pide los roles de gerencia a la verificación de sesión", async () => {
    await llamar("p1", { accion: "archivar" });
    expect(m.sesion.mock.calls[0][1]).toEqual(["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"]);
  });

  it("403 para un lector aunque su rol de aplicación sea de gerencia", async () => {
    m.sesion.mockResolvedValueOnce({ ok: true, sesion: { ...SESION.sesion, role: "lector" } });
    expect((await llamar("p1", { accion: "archivar" })).status).toBe(403);
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("400 con acción inválida o cuerpo no JSON", async () => {
    expect((await llamar("p1", { accion: "borrar" })).status).toBe(400);
    expect((await llamar("p1", "{mal")).status).toBe(400);
  });

  it("404 si el proyecto es de otra organización o no existe, sin escribir", async () => {
    expect((await llamar("p-ajeno", { accion: "archivar" })).status).toBe(404);
    expect((await llamar("no-existe", { accion: "archivar" })).status).toBe(404);
    expect(m.db!.escrituras).toHaveLength(0);
    expect(m.db!.docs.get("proyectos/p-ajeno")?.estado).toBe("ACTIVO");
  });

  it("archivar: deja HISTORICO, recuerda el estado previo y audita", async () => {
    const res = await llamar("p1", { accion: "archivar" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, estado: "HISTORICO" });
    const doc = m.db!.docs.get("proyectos/p1");
    expect(doc?.estado).toBe("HISTORICO");
    expect(doc?.estadoAntesDeArchivar).toBe("ACTIVO");
    expect(doc?.archivadoPor).toBe("u1");
    expect(m.auditar).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org-1", entidad: "proyecto", entidadId: "p1", accion: "archivado" }),
    );
  });

  it("archivar un proyecto ya archivado no escribe nada", async () => {
    await llamar("p1", { accion: "archivar" });
    const antes = m.db!.escrituras.length;
    const res = await llamar("p1", { accion: "archivar" });
    expect((await res.json()).sinCambios).toBe(true);
    expect(m.db!.escrituras).toHaveLength(antes);
  });

  it("reabrir con cupo: vuelve al estado previo y audita", async () => {
    await llamar("p1", { accion: "archivar" });
    const res = await llamar("p1", { accion: "reabrir" });
    expect(res.status).toBe(200);
    expect(m.db!.docs.get("proyectos/p1")?.estado).toBe("ACTIVO");
    expect(m.auditar).toHaveBeenLastCalledWith(expect.objectContaining({ accion: "reabierto" }));
  });

  it("reabrir sin cupo responde 403 con upgrade y el mensaje del plan; no cambia el proyecto", async () => {
    m.db = crearDbMemoria({
      "proyectos/viejo": { organizationId: "org-1", estado: "HISTORICO", estadoAntesDeArchivar: "ACTIVO" },
      "proyectos/vigente": { organizationId: "org-1", estado: "ACTIVO" },
    });
    const res = await llamar("viejo", { accion: "reabrir" });
    expect(res.status).toBe(403);
    const data = (await res.json()) as { upgrade?: boolean; error?: string };
    expect(data.upgrade).toBe(true);
    expect(data.error).toContain("archivar");
    expect(m.db!.docs.get("proyectos/viejo")?.estado).toBe("HISTORICO");
    expect(m.db!.escrituras).toHaveLength(0);
  });

  it("reabrir un proyecto FINALIZADO sin estado previo lo deja ACTIVO", async () => {
    m.getActivePlan.mockResolvedValue("pro");
    m.db = crearDbMemoria({ "proyectos/f": { organizationId: "org-1", estado: "FINALIZADO" } });
    expect((await llamar("f", { accion: "reabrir" })).status).toBe(200);
    expect(m.db!.docs.get("proyectos/f")?.estado).toBe("ACTIVO");
  });

  it("reabrir un proyecto que ya está activo no cambia nada ni exige cupo", async () => {
    const res = await llamar("p1", { accion: "reabrir" });
    expect((await res.json()).sinCambios).toBe(true);
    expect(m.db!.escrituras).toHaveLength(0);
  });
});

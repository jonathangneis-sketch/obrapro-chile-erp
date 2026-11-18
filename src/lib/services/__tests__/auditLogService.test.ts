import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  append: vi.fn(),
  listByEntity: vi.fn(),
}));

vi.mock("@/lib/repositories/AuditLogRepository", () => ({
  auditLogRepository: {
    append: (...a: unknown[]) => h.append(...a),
    listByEntity: (...a: unknown[]) => h.listByEntity(...a),
  },
}));

import { registrarAuditoria, auditLogService, AuditLogService } from "../auditLogService";

const entrada = {
  organizationId: "org1",
  entidad: "invitacion",
  entidadId: "inv1",
  accion: "creado",
  realizadoPor: "u1",
};

beforeEach(() => {
  vi.clearAllMocks();
  h.append.mockResolvedValue(undefined);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("registrarAuditoria (no fatal)", () => {
  it("entrega la entrada tal cual al repositorio", async () => {
    await registrarAuditoria(entrada);
    expect(h.append).toHaveBeenCalledTimes(1);
    expect(h.append).toHaveBeenCalledWith(entrada);
  });

  it("si el repositorio falla NO relanza: la operación de negocio sigue y el fallo queda en el log", async () => {
    h.append.mockRejectedValue(new Error("firestore caído"));
    await expect(registrarAuditoria(entrada)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledTimes(1);
    const [mensaje, err] = (console.error as unknown as { mock: { calls: unknown[][] } }).mock.calls[0];
    expect(mensaje).toContain("[auditLogService]");
    expect((err as Error).message).toBe("firestore caído");
  });

  it("tampoco relanza si el repositorio rechaza con algo que no es un Error", async () => {
    h.append.mockRejectedValue("texto suelto");
    await expect(registrarAuditoria(entrada)).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("auditLogService.registrar (propaga el fallo)", () => {
  it("entrega la entrada al repositorio y resuelve cuando se pudo escribir", async () => {
    await expect(auditLogService.registrar(entrada)).resolves.toBeUndefined();
    expect(h.append).toHaveBeenCalledWith(entrada);
  });

  it("si el repositorio falla, el MISMO error llega al llamador (la evidencia es parte del acto)", async () => {
    const causa = new Error("permiso denegado");
    h.append.mockRejectedValue(causa);
    await expect(auditLogService.registrar(entrada)).rejects.toBe(causa);
    expect(console.error).not.toHaveBeenCalled();
  });
});

describe("auditLogService.listarPorEntidad", () => {
  it("pasa organización, tipo e id explícitos y devuelve lo que entrega el repositorio", async () => {
    const registros = [{ ...entrada, id: "a1", fecha: new Date("2026-11-10T12:00:00Z") }];
    h.listByEntity.mockResolvedValue(registros);
    const r = await auditLogService.listarPorEntidad("org1", "legal_contrato", "c1");
    expect(h.listByEntity).toHaveBeenCalledWith("org1", "legal_contrato", "c1");
    expect(r).toBe(registros);
  });

  it("una consulta por organización distinta no reutiliza la anterior (el tenant viaja siempre explícito)", async () => {
    h.listByEntity.mockResolvedValue([]);
    await auditLogService.listarPorEntidad("orgA", "legal_juicio", "j1");
    await auditLogService.listarPorEntidad("orgB", "legal_juicio", "j1");
    expect(h.listByEntity.mock.calls.map((c) => c[0])).toEqual(["orgA", "orgB"]);
  });

  it("si el repositorio falla, la lectura también falla (no devuelve un historial vacío que parezca real)", async () => {
    h.listByEntity.mockRejectedValue(new Error("índice faltante"));
    await expect(auditLogService.listarPorEntidad("org1", "x", "y")).rejects.toThrow("índice faltante");
  });

  it("la instancia exportada es un AuditLogService", () => {
    expect(auditLogService).toBeInstanceOf(AuditLogService);
  });
});

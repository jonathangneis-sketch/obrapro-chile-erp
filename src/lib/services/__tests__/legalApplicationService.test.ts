import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  orden: [] as string[],
  updateContratoEstado: vi.fn(),
  updateJuicioEstado: vi.fn(),
  updateAuditoriaEstado: vi.fn(),
  updateGarantia: vi.fn(),
  listGarantias: vi.fn(),
  registrar: vi.fn(),
}));

vi.mock("@/lib/repositories/LegalRepository", () => ({
  legalRepository: {
    updateContratoEstado: (...a: unknown[]) => h.updateContratoEstado(...a),
    updateJuicioEstado: (...a: unknown[]) => h.updateJuicioEstado(...a),
    updateAuditoriaEstado: (...a: unknown[]) => h.updateAuditoriaEstado(...a),
    updateGarantia: (...a: unknown[]) => h.updateGarantia(...a),
    listGarantias: (...a: unknown[]) => h.listGarantias(...a),
  },
}));
vi.mock("@/lib/services/auditLogService", () => ({
  auditLogService: { registrar: (...a: unknown[]) => h.registrar(...a) },
}));

import { LegalApplicationService, legalApplicationService } from "../legalApplicationService";

const ctx = { organizationId: "org1", uid: "u1", rolUsuario: "ADMIN", motivo: "Cierre acordado" };

beforeEach(() => {
  vi.clearAllMocks();
  h.orden.length = 0;
  const registrando = (nombre: string) => async () => {
    h.orden.push(nombre);
  };
  h.updateContratoEstado.mockImplementation(registrando("repo"));
  h.updateJuicioEstado.mockImplementation(registrando("repo"));
  h.updateAuditoriaEstado.mockImplementation(registrando("repo"));
  h.updateGarantia.mockImplementation(registrando("repo"));
  h.registrar.mockImplementation(registrando("auditoria"));
});

describe("estado terminal: un registro cerrado no se edita", () => {
  const casos = [
    ["contrato", "actualizarEstadoContrato", () => h.updateContratoEstado],
    ["juicio", "actualizarEstadoJuicio", () => h.updateJuicioEstado],
    ["auditoría", "actualizarEstadoAuditoria", () => h.updateAuditoriaEstado],
  ] as const;

  for (const [nombre, metodo, repo] of casos) {
    it.each(["cerrado", "archivado", "anulado", "finalizado", "CERRADO", "Archivado"])(
      `${nombre}: «%s» bloquea el cambio sin tocar el repositorio ni la bitácora`,
      async (estadoActual) => {
        await expect(legalApplicationService[metodo]("x1", estadoActual, "abierto", ctx)).rejects.toThrow(
          new RegExp(`x1.*terminal "${estadoActual}"`),
        );
        expect(repo()).not.toHaveBeenCalled();
        expect(h.registrar).not.toHaveBeenCalled();
      },
    );
  }

  it("un estado desconocido o vacío NO se considera terminal", async () => {
    await legalApplicationService.actualizarEstadoContrato("c1", "", "vigente", ctx);
    await legalApplicationService.actualizarEstadoContrato("c1", "en_revision", "vigente", ctx);
    expect(h.updateContratoEstado).toHaveBeenCalledTimes(2);
  });
});

describe("cambio de estado + bitácora", () => {
  it.each([
    ["actualizarEstadoContrato", "legal_contrato", () => h.updateContratoEstado],
    ["actualizarEstadoJuicio", "legal_juicio", () => h.updateJuicioEstado],
    ["actualizarEstadoAuditoria", "legal_auditoria", () => h.updateAuditoriaEstado],
  ] as const)("%s escribe el dato y deja constancia de quién, qué y por qué", async (metodo, entidad, repo) => {
    await legalApplicationService[metodo]("e1", "en_curso", "cerrado", ctx);
    expect(repo()).toHaveBeenCalledWith("e1", "cerrado");
    expect(h.registrar).toHaveBeenCalledWith({
      organizationId: "org1",
      entidad,
      entidadId: "e1",
      accion: "estado_actualizado",
      realizadoPor: "u1",
      rolUsuario: "ADMIN",
      valorAnterior: { estado: "en_curso" },
      valorNuevo: { estado: "cerrado" },
      motivo: "Cierre acordado",
    });
  });

  it("primero el cambio, después la bitácora (nunca evidencia de algo que quizá no ocurrió)", async () => {
    await legalApplicationService.actualizarEstadoJuicio("j1", "en_curso", "finalizado", ctx);
    expect(h.orden).toEqual(["repo", "auditoria"]);
  });

  it("sin rol conocido la bitácora guarda null, no undefined", async () => {
    await legalApplicationService.actualizarEstadoContrato("c1", "borrador", "vigente", { organizationId: "org1", uid: "u1" });
    expect(h.registrar.mock.calls[0][0]).toMatchObject({ rolUsuario: null, motivo: undefined });
  });

  it("si el repositorio falla, el error sale tal cual y NO se registra un cambio que no ocurrió", async () => {
    const causa = new Error("permiso denegado");
    h.updateContratoEstado.mockRejectedValue(causa);
    await expect(legalApplicationService.actualizarEstadoContrato("c1", "borrador", "vigente", ctx)).rejects.toBe(causa);
    expect(h.registrar).not.toHaveBeenCalled();
  });

  it("si la bitácora falla, el error dice que el cambio SÍ se aplicó y conserva la causa", async () => {
    const causa = new Error("admin sdk caído");
    h.registrar.mockRejectedValue(causa);
    const error = await legalApplicationService
      .actualizarEstadoContrato("c9", "borrador", "vigente", ctx)
      .catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    const e = error as Error;
    expect(e.message).toContain("legal_contrato c9");
    expect(e.message).toContain('"borrador" → "vigente"');
    expect(e.message).toContain("SÍ se aplicó");
    expect(e.message).toContain("NO pudo registrarse");
    expect(e.cause).toBe(causa);
    expect(h.updateContratoEstado).toHaveBeenCalledWith("c9", "vigente");
  });
});

describe("devolverGarantia (las garantías no se borran, se devuelven)", () => {
  it("marca la garantía como Devuelta y audita el estado anterior informado", async () => {
    await legalApplicationService.devolverGarantia("g1", ctx, "Vigente");
    expect(h.updateGarantia).toHaveBeenCalledWith("g1", { estado: "Devuelta" });
    expect(h.registrar).toHaveBeenCalledWith(
      expect.objectContaining({
        entidad: "legal_garantia",
        entidadId: "g1",
        accion: "estado_actualizado",
        valorAnterior: { estado: "Vigente" },
        valorNuevo: { estado: "Devuelta" },
        realizadoPor: "u1",
      }),
    );
    expect(h.orden).toEqual(["repo", "auditoria"]);
  });

  it("sin estado anterior registra «desconocido» en vez de omitir la bitácora", async () => {
    await legalApplicationService.devolverGarantia("g1", ctx);
    expect(h.registrar.mock.calls[0][0].valorAnterior).toEqual({ estado: "desconocido" });
  });

  it("no existe forma de borrar: el servicio no expone ningún método de eliminación", () => {
    const metodos = Object.getOwnPropertyNames(LegalApplicationService.prototype);
    expect(metodos.filter((m) => /elimin|delete|borrar/i.test(m))).toEqual([]);
  });
});

describe("listarGarantiasConVigencia (la fecha de «hoy» es la de Chile)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 02:30 UTC del 18-nov = 23:30 del 17-nov en Chile (UTC−3, horario de verano).
    vi.setSystemTime(new Date("2026-11-18T02:30:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  const garantias = [
    { id: "hoy", estado: "Vigente", fechaVencimiento: "2026-11-17", monto: 10 },
    { id: "ayer", estado: "Vigente", fechaVencimiento: "2026-11-16", monto: 20 },
    { id: "futura", estado: "Vigente", fechaVencimiento: "2026-12-17", monto: 30 },
    { id: "devuelta", estado: "Devuelta", fechaVencimiento: "2020-01-01", monto: 40 },
    { id: "sinfecha", estado: "Vigente", monto: 50 },
  ];

  it("una garantía que vence «hoy» en Chile todavía no está vencida, aunque en UTC ya sea mañana", async () => {
    h.listGarantias.mockResolvedValue(garantias);
    const r = await legalApplicationService.listarGarantiasConVigencia("org1");
    const hoy = r.find((g) => g.id === "hoy")!;
    expect(hoy).toMatchObject({ vencida: false, diasRestantes: 0, estadoEfectivo: "Vigente" });
  });

  it("cambia de día a medianoche de Chile, no de UTC", async () => {
    h.listGarantias.mockResolvedValue(garantias);
    vi.setSystemTime(new Date("2026-11-18T03:30:00Z")); // 00:30 del 18-nov en Chile
    const r = await legalApplicationService.listarGarantiasConVigencia("org1");
    expect(r.find((g) => g.id === "hoy")).toMatchObject({ vencida: true, diasRestantes: -1, estadoEfectivo: "Vencida" });
  });

  it("deriva «Vencida» sin escribir nada y conserva los campos originales", async () => {
    h.listGarantias.mockResolvedValue(garantias);
    const r = await legalApplicationService.listarGarantiasConVigencia("org1");
    expect(r.find((g) => g.id === "ayer")).toMatchObject({ id: "ayer", monto: 20, estado: "Vigente", estadoEfectivo: "Vencida", vencida: true, diasRestantes: -1 });
    expect(r.find((g) => g.id === "futura")).toMatchObject({ vencida: false, diasRestantes: 30 });
    expect(h.updateGarantia).not.toHaveBeenCalled();
    expect(h.registrar).not.toHaveBeenCalled();
  });

  it("una garantía devuelta o sin fecha no tiene vigencia que calcular", async () => {
    h.listGarantias.mockResolvedValue(garantias);
    const r = await legalApplicationService.listarGarantiasConVigencia("org1");
    expect(r.find((g) => g.id === "devuelta")).toMatchObject({ vencida: false, diasRestantes: null, estadoEfectivo: "Devuelta" });
    expect(r.find((g) => g.id === "sinfecha")).toMatchObject({ vencida: false, diasRestantes: null });
  });

  it("consulta solo la organización pedida y una lista vacía da una lista vacía", async () => {
    h.listGarantias.mockResolvedValue([]);
    expect(await legalApplicationService.listarGarantiasConVigencia("orgZ")).toEqual([]);
    expect(h.listGarantias).toHaveBeenCalledWith("orgZ");
  });
});

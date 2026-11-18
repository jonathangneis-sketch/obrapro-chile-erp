import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  listar: vi.fn(),
  crear: vi.fn(),
  anular: vi.fn(),
}));

vi.mock("@/lib/repositories/AusenciasRepository", () => ({
  AusenciasRepository: {
    listar: (...a: unknown[]) => h.listar(...a),
    crear: (...a: unknown[]) => h.crear(...a),
    anular: (...a: unknown[]) => h.anular(...a),
  },
}));

import { ausenciasApplicationService, type NuevaAusencia } from "../ausenciasApplicationService";
import { REGLAS_AUSENCIA, diasDeAusencia, validarAusencia, type AusenciaRRHH } from "@/lib/domain/hr/ausencias";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";

/**
 * Los días legales de cada permiso viven (con su fuente) en `domain/hr/ausencias`
 * y se prueban allí. Aquí se verifica la orquestación del servicio: qué valida,
 * qué guarda, cómo trata los cruces y qué campos descarta según el tipo.
 */
const nueva = (over: Partial<NuevaAusencia> = {}): NuevaAusencia => ({
  trabajadorId: "t1",
  trabajadorNombre: "Ana Pérez",
  trabajadorRut: "11.111.111-1",
  tipo: "permiso_con_goce",
  fechaInicio: "2026-11-02",
  fechaFin: "2026-11-06",
  ...over,
});

const existente = (over: Partial<AusenciaRRHH> = {}): AusenciaRRHH => ({
  id: "a0",
  organizationId: "org1",
  trabajadorId: "t1",
  tipo: "licencia_medica",
  fechaInicio: "2026-11-04",
  fechaFin: "2026-11-10",
  dias: 7,
  estado: "registrada",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.listar.mockResolvedValue([]);
  h.crear.mockResolvedValue("nuevo-id");
  h.anular.mockResolvedValue(undefined);
});

describe("registrar — validación previa", () => {
  it("rechaza fechas inválidas sin leer ni escribir nada, con los mensajes del dominio unidos", async () => {
    const entrada = nueva({ fechaInicio: "2026-11-10", fechaFin: "2026-11-01" });
    const esperado = validarAusencia(entrada, FERIADOS_NACIONALES).errores.join(" ");
    expect(esperado).not.toBe("");
    await expect(ausenciasApplicationService.registrar("org1", entrada, "u1")).rejects.toThrow(esperado);
    expect(h.listar).not.toHaveBeenCalled();
    expect(h.crear).not.toHaveBeenCalled();
  });

  it("una fecha faltante se rechaza antes de tocar la base", async () => {
    await expect(ausenciasApplicationService.registrar("org1", nueva({ fechaFin: "" }), "u1")).rejects.toThrow(/término/i);
    expect(h.crear).not.toHaveBeenCalled();
  });

  it("devuelve las advertencias del dominio (por ejemplo, licencia sin folio) pero igual registra", async () => {
    const r = await ausenciasApplicationService.registrar("org1", nueva({ tipo: "licencia_medica" }), "u1");
    expect(r.id).toBe("nuevo-id");
    expect(r.advertencias.length).toBeGreaterThan(0);
    expect(r.advertencias).toEqual(validarAusencia(nueva({ tipo: "licencia_medica" }), FERIADOS_NACIONALES).advertencias);
    expect(h.crear).toHaveBeenCalledTimes(1);
  });
});

describe("registrar — cruces con otras ausencias del mismo trabajador", () => {
  it("rechaza si se cruza con una ausencia vigente y nombra el tipo y las fechas en dd-mm-aaaa", async () => {
    h.listar.mockResolvedValue([existente()]);
    const error = await ausenciasApplicationService.registrar("org1", nueva(), "u1").catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    const msg = (error as Error).message;
    expect(msg).toContain(REGLAS_AUSENCIA.licencia_medica.etiqueta.toLowerCase());
    expect(msg).toContain("04-11-2026");
    expect(msg).toContain("10-11-2026");
    expect(msg).toContain("Anúlala o ajusta las fechas");
    expect(h.crear).not.toHaveBeenCalled();
  });

  it("lee las ausencias de la organización indicada", async () => {
    await ausenciasApplicationService.registrar("orgX", nueva(), "u1");
    expect(h.listar).toHaveBeenCalledWith("orgX");
  });

  it("un día de borde compartido SÍ es cruce (los rangos son inclusivos)", async () => {
    h.listar.mockResolvedValue([existente({ fechaInicio: "2026-11-06", fechaFin: "2026-11-12" })]);
    await expect(ausenciasApplicationService.registrar("org1", nueva(), "u1")).rejects.toThrow(/se cruza/);
  });

  it("el día siguiente al fin de la existente no es cruce", async () => {
    h.listar.mockResolvedValue([existente({ fechaInicio: "2026-10-20", fechaFin: "2026-11-01" })]);
    await expect(ausenciasApplicationService.registrar("org1", nueva(), "u1")).resolves.toMatchObject({ id: "nuevo-id" });
  });

  it("ignora las anuladas y las de otros trabajadores", async () => {
    h.listar.mockResolvedValue([existente({ estado: "anulada" }), existente({ id: "a2", trabajadorId: "otro" })]);
    await expect(ausenciasApplicationService.registrar("org1", nueva(), "u1")).resolves.toMatchObject({ id: "nuevo-id" });
  });
});

describe("registrar — qué se guarda", () => {
  it("guarda los días calculados según el tipo, quién lo registró y los datos del trabajador", async () => {
    const entrada = nueva({ tipo: "permiso_sin_goce", fechaInicio: "2026-11-02", fechaFin: "2026-11-15" });
    await ausenciasApplicationService.registrar("org1", entrada, "uRRHH");
    const [org, doc] = h.crear.mock.calls[0];
    expect(org).toBe("org1");
    expect(doc).toMatchObject({
      trabajadorId: "t1",
      trabajadorNombre: "Ana Pérez",
      trabajadorRut: "11.111.111-1",
      tipo: "permiso_sin_goce",
      fechaInicio: "2026-11-02",
      fechaFin: "2026-11-15",
      dias: diasDeAusencia("permiso_sin_goce", "2026-11-02", "2026-11-15", FERIADOS_NACIONALES),
      creadoPor: "uRRHH",
    });
    expect(doc.dias).toBe(14); // sin cómputo legal propio se cuentan días corridos, ambos extremos incluidos
  });

  it("los días hábiles no cuentan sábados, domingos ni feriados (los guarda para que no cambien si mañana se agrega un feriado)", async () => {
    // Del lunes 2 al domingo 8 de noviembre de 2026: el fin de semana no suma.
    const habiles = nueva({ tipo: "permiso_matrimonio", fechaInicio: "2026-11-02", fechaFin: "2026-11-08" });
    await ausenciasApplicationService.registrar("org1", habiles, "u1");
    expect(h.crear.mock.calls[0][1].dias).toBe(diasDeAusencia("permiso_matrimonio", "2026-11-02", "2026-11-08", FERIADOS_NACIONALES));
    expect(h.crear.mock.calls[0][1].dias).toBeLessThan(7);
  });

  it("licencia médica: conserva folio y tipo de licencia, recortando espacios", async () => {
    await ausenciasApplicationService.registrar(
      "org1",
      nueva({ tipo: "licencia_medica", folioLicencia: "  12345  ", tipoLicencia: "1", observaciones: "  reposo  " }),
      "u1",
    );
    expect(h.crear.mock.calls[0][1]).toMatchObject({ folioLicencia: "12345", tipoLicencia: "1", observaciones: "reposo" });
  });

  it("licencia médica con folio en blanco guarda undefined, no una cadena vacía", async () => {
    await ausenciasApplicationService.registrar("org1", nueva({ tipo: "licencia_medica", folioLicencia: "   ", tipoLicencia: "" }), "u1");
    const doc = h.crear.mock.calls[0][1];
    expect(doc.folioLicencia).toBeUndefined();
    expect(doc.tipoLicencia).toBeUndefined();
  });

  it("un permiso que no es licencia descarta folio y tipo de licencia aunque vengan en el formulario", async () => {
    await ausenciasApplicationService.registrar(
      "org1",
      nueva({ tipo: "permiso_con_goce", folioLicencia: "999", tipoLicencia: "1", observaciones: "   " }),
      "u1",
    );
    const doc = h.crear.mock.calls[0][1];
    expect(doc.folioLicencia).toBeUndefined();
    expect(doc.tipoLicencia).toBeUndefined();
    expect(doc.observaciones).toBeUndefined();
  });
});

describe("anular y listar", () => {
  it("exige el motivo (en blanco no vale) y no llega a la base", () => {
    expect(() => ausenciasApplicationService.anular("a1", "   ", "u1")).toThrow("Indica por qué se anula.");
    expect(h.anular).not.toHaveBeenCalled();
  });

  it("anula con el motivo recortado y el usuario que lo hizo", async () => {
    await ausenciasApplicationService.anular("a1", "  error de digitación  ", "u7");
    expect(h.anular).toHaveBeenCalledWith("a1", "error de digitación", "u7");
  });

  it("listar entrega lo que devuelve el repositorio", async () => {
    const lista = [existente()];
    h.listar.mockResolvedValue(lista);
    expect(await ausenciasApplicationService.listar("org1")).toBe(lista);
  });
});

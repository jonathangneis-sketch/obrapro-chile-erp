import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  getLiquidacion: vi.fn(),
  getTrabajador: vi.fn(),
  getOrganizacionCompleta: vi.fn(),
  listLiquidacionesPorTrabajador: vi.fn(),
  registrarEmision: vi.fn(),
  registrarNotificacion: vi.fn(),
  registrarEnvioCorreo: vi.fn(),
  generarYSubirLiquidacionPdf: vi.fn(),
  descargarPdfLiquidacion: vi.fn(),
  enviarEmailLiquidacion: vi.fn(),
  registrarAuditoria: vi.fn(),
  get: vi.fn(),
  registrarPdfRehecho: vi.fn(),
}));

vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    getLiquidacion: m.getLiquidacion,
    getTrabajador: m.getTrabajador,
    getOrganizacionCompleta: m.getOrganizacionCompleta,
    listLiquidacionesPorTrabajador: m.listLiquidacionesPorTrabajador,
    registrarEmision: m.registrarEmision,
    registrarNotificacion: m.registrarNotificacion,
    registrarEnvioCorreo: m.registrarEnvioCorreo,
    registrarPdfRehecho: m.registrarPdfRehecho,
  },
}));
vi.mock("@/lib/services/pdf/liquidacionPdfService", () => ({
  generarYSubirLiquidacionPdf: m.generarYSubirLiquidacionPdf,
  descargarPdfLiquidacion: m.descargarPdfLiquidacion,
  numeroDocumento: () => "LIQ-001",
  // Huella simplificada: cambia con el logo y la firma, como la real.
  huellaPresentacionLiquidacion: (l: { firmadaEn?: string }, e: { logo?: string }) =>
    `pres:${e?.logo ?? "sin-logo"}:${l.firmadaEn ?? "sin-firma"}`,
  contenidoHashLiquidacion: (l: { alcanceLiquido?: number }) => `cont:${l.alcanceLiquido}`,
}));
vi.mock("@/lib/services/email/liquidacion", () => ({
  enviarEmailLiquidacion: m.enviarEmailLiquidacion,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: m.registrarAuditoria,
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ doc: () => ({ get: m.get }) }),
  }),
}));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: (o: unknown) => o,
}));

import {
  liquidacionEmisionService,
  resolverEmailTrabajador,
} from "../liquidacionEmisionService";
import type { Trabajador } from "@/types/rrhh";

const liq = (over: Record<string, unknown> = {}) => ({
  id: "liq1",
  trabajadorId: "t1",
  trabajadorNombre: "Juan Andres Perez Soto",
  trabajadorRut: "12345678-5",
  periodo: "2026-10",
  estado: "borrador",
  alcanceLiquido: 500000,
  ...over,
});

const input = (over: Record<string, unknown> = {}) => ({
  liquidacionId: "liq1",
  organizationId: "org1",
  actorUid: "u1",
  appOrigin: "https://app.test/",
  notificar: true,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.getLiquidacion.mockResolvedValue(liq());
  m.getTrabajador.mockResolvedValue({
    id: "t1",
    emailPersonal: "juan@correo.cl",
    cargoId: "maestro",
  });
  m.getOrganizacionCompleta.mockResolvedValue({ razonSocial: "Constructora SpA" });
  m.listLiquidacionesPorTrabajador.mockResolvedValue([]);
  m.generarYSubirLiquidacionPdf.mockResolvedValue({
    storagePath: "path.pdf",
    pdfHash: "h1",
    contenidoHash: "h2",
    codigoVerificacion: "COD",
    buffer: Buffer.from("pdf"),
    presentacionHash: "pres-nueva",
  });
  m.enviarEmailLiquidacion.mockResolvedValue({ ok: true, adjuntoIncluido: true });
  m.registrarEmision.mockResolvedValue(undefined);
  m.registrarNotificacion.mockResolvedValue(undefined);
  m.registrarEnvioCorreo.mockResolvedValue(undefined);
  m.registrarAuditoria.mockResolvedValue(undefined);
  m.get.mockResolvedValue({ exists: false });
  m.registrarPdfRehecho.mockResolvedValue(undefined);
});

describe("resolverEmailTrabajador", () => {
  it("prefiere el correo personal y descarta el sintético del portal", () => {
    expect(
      resolverEmailTrabajador({
        emailPersonal: "a@x.cl",
        portalEmail: "123@portal.obrapro.cl",
      } as Trabajador),
    ).toBe("a@x.cl");
    expect(
      resolverEmailTrabajador({ portalEmail: "123@portal.obrapro.cl" } as Trabajador),
    ).toBeUndefined();
  });
});

describe("liquidacionEmisionService.emitirYNotificar", () => {
  it("rechaza una liquidación inexistente sin generar nada", async () => {
    m.getLiquidacion.mockResolvedValue(null);
    expect(await liquidacionEmisionService.emitirYNotificar(input())).toEqual({
      ok: false,
      motivo: "no_encontrada",
    });
    expect(m.generarYSubirLiquidacionPdf).not.toHaveBeenCalled();
  });

  it("no re-emite una liquidación ya firmada", async () => {
    m.getLiquidacion.mockResolvedValue(liq({ firmadaEn: "2026-11-01" }));
    expect(await liquidacionEmisionService.emitirYNotificar(input())).toEqual({
      ok: false,
      motivo: "ya_firmada",
    });
    expect(m.generarYSubirLiquidacionPdf).not.toHaveBeenCalled();
    expect(m.registrarEmision).not.toHaveBeenCalled();
  });

  it("emite, pasa a 'emitida', envía el correo y audita", async () => {
    const r = await liquidacionEmisionService.emitirYNotificar(input());
    expect(r).toMatchObject({
      ok: true,
      liquidacionId: "liq1",
      codigoVerificacion: "COD",
      correo: { intentado: true, enviado: true, destinatario: "juan@correo.cl" },
    });
    expect(m.registrarEmision).toHaveBeenCalledWith(
      "liq1",
      "org1",
      expect.objectContaining({ estado: "emitida", pdfHash: "h1", pdfPresentacion: "pres-nueva" }),
    );
    expect(m.registrarNotificacion).toHaveBeenCalledWith("liq1", expect.any(String));
    expect(m.registrarAuditoria).toHaveBeenCalledWith(
      expect.objectContaining({ accion: "emitida", entidadId: "liq1" }),
    );
    // el enlace al portal no queda con doble barra
    expect(m.enviarEmailLiquidacion).toHaveBeenCalledWith(
      expect.objectContaining({ portalUrl: "https://app.test/portal" }),
    );
  });

  it("el estado nunca retrocede: una liquidación pagada sigue pagada", async () => {
    m.getLiquidacion.mockResolvedValue(liq({ estado: "pagada" }));
    await liquidacionEmisionService.emitirYNotificar(input());
    expect(m.registrarEmision).toHaveBeenCalledWith(
      "liq1",
      "org1",
      expect.objectContaining({ estado: "pagada" }),
    );
  });

  it("usa el nombre del snapshot de la liquidación, no el de la ficha viva", async () => {
    await liquidacionEmisionService.emitirYNotificar(input());
    const arg = m.generarYSubirLiquidacionPdf.mock.calls[0][0];
    expect(arg.trabajador).toMatchObject({
      nombres: "Juan",
      apellidos: "Andres Perez Soto",
      rut: "12345678-5",
    });
  });

  it("no marca como notificada si el proveedor rechazó el correo", async () => {
    m.enviarEmailLiquidacion.mockResolvedValue({ ok: false, error: "boom" });
    const r = await liquidacionEmisionService.emitirYNotificar(input());
    expect(r.correo).toMatchObject({ intentado: true, enviado: false, error: "boom" });
    expect(m.registrarNotificacion).not.toHaveBeenCalled();
    expect(m.registrarEnvioCorreo).toHaveBeenCalledWith(
      "liq1",
      expect.objectContaining({ estado: "error", motivo: "boom" }),
    );
  });

  it("sin correo real registra 'sin_correo' y no intenta enviar", async () => {
    m.getTrabajador.mockResolvedValue({ id: "t1", portalEmail: "1@portal.obrapro.cl" });
    const r = await liquidacionEmisionService.emitirYNotificar(input());
    expect(m.enviarEmailLiquidacion).not.toHaveBeenCalled();
    expect(r.correo?.enviado).toBe(false);
    expect(r.correo?.error).toMatch(/correo real/);
    expect(m.registrarEnvioCorreo).toHaveBeenCalledWith(
      "liq1",
      expect.objectContaining({ estado: "sin_correo" }),
    );
  });

  it("con notificar=false emite pero no toca el correo", async () => {
    const r = await liquidacionEmisionService.emitirYNotificar(input({ notificar: false }));
    expect(r.ok).toBe(true);
    expect(r.correo).toEqual({ intentado: false, enviado: false });
    expect(m.enviarEmailLiquidacion).not.toHaveBeenCalled();
    expect(m.registrarEnvioCorreo).not.toHaveBeenCalled();
  });

  it("si no se puede guardar el estado de entrega, la emisión igual resulta ok", async () => {
    m.registrarEnvioCorreo.mockRejectedValue(new Error("fs"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = await liquidacionEmisionService.emitirYNotificar(input());
    expect(r.ok).toBe(true);
    warn.mockRestore();
  });

  it("el histórico incluye hasta 6 periodos anteriores, sin borradores ni el actual", async () => {
    const mk = (periodo: string, estado = "emitida") =>
      liq({ id: periodo, periodo, estado, alcanceLiquido: Number(periodo.slice(5)) * 1000 });
    m.listLiquidacionesPorTrabajador.mockResolvedValue([
      mk("2026-10"),
      mk("2026-09", "borrador"),
      mk("2026-08"),
      mk("2026-07"),
      mk("2026-06"),
      mk("2026-05"),
      mk("2026-04"),
      mk("2026-03"),
      mk("2026-02"),
      mk("2026-11"),
    ]);
    await liquidacionEmisionService.emitirYNotificar(input());
    const h = m.generarYSubirLiquidacionPdf.mock.calls[0][0].historico;
    expect(h.map((x: { periodo: string }) => x.periodo)).toEqual([
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
    ]);
  });

  it("usa el nombre de la obra cuando existe", async () => {
    m.getLiquidacion.mockResolvedValue(liq({ proyectoId: "p1" }));
    m.get.mockResolvedValue({ exists: true, data: () => ({ nombre: "  Edificio Sur " }) });
    await liquidacionEmisionService.emitirYNotificar(input());
    expect(m.generarYSubirLiquidacionPdf.mock.calls[0][0].trabajador.proyectoNombre).toBe(
      "Edificio Sur",
    );
  });
});

describe("liquidacionEmisionService.obtenerPdf", () => {
  // Liquidación emitida cuyo PDF guardado ya tiene la presentación de hoy.
  const emitida = (over: Record<string, unknown> = {}) =>
    liq({
      estado: "emitida",
      pdfStoragePath: "p.pdf",
      contenidoHash: "cont:500000",
      pdfPresentacion: "pres:sin-logo:sin-firma",
      ...over,
    });

  it("devuelve null si la liquidación no existe", async () => {
    m.getLiquidacion.mockResolvedValue(null);
    expect(await liquidacionEmisionService.obtenerPdf("x", "org1", "https://a")).toBeNull();
  });

  it("sirve el PDF almacenado sin regenerar cuando sigue vigente", async () => {
    m.getLiquidacion.mockResolvedValue(emitida());
    m.descargarPdfLiquidacion.mockResolvedValue(Buffer.from("guardado"));
    const r = await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(r?.buffer.toString()).toBe("guardado");
    expect(m.generarYSubirLiquidacionPdf).not.toHaveBeenCalled();
    expect(m.registrarPdfRehecho).not.toHaveBeenCalled();
  });

  it("regenera en memoria si Storage no lo entrega", async () => {
    m.getLiquidacion.mockResolvedValue(emitida());
    m.descargarPdfLiquidacion.mockResolvedValue(null);
    const r = await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(r).toMatchObject({ rut: "12345678-5", periodo: "2026-10" });
    expect(m.generarYSubirLiquidacionPdf).toHaveBeenCalledTimes(1);
  });

  it("rehace el PDF con el logo que la empresa subió después de emitir", async () => {
    m.getLiquidacion.mockResolvedValue(emitida());
    m.getOrganizacionCompleta.mockResolvedValue({ razonSocial: "Constructora SpA", logo: "data:image/png;base64,AAA" });
    m.descargarPdfLiquidacion.mockResolvedValue(Buffer.from("viejo-sin-logo"));

    const r = await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");

    expect(r?.buffer.toString()).toBe("pdf");
    expect(m.descargarPdfLiquidacion).not.toHaveBeenCalled();
    expect(m.generarYSubirLiquidacionPdf).toHaveBeenCalledTimes(1);
    expect(m.generarYSubirLiquidacionPdf.mock.calls[0][0].empresa.logo).toBe("data:image/png;base64,AAA");
    expect(m.registrarPdfRehecho).toHaveBeenCalledWith(
      "liq1",
      expect.objectContaining({ pdfHash: "h1", pdfPresentacion: "pres-nueva" }),
    );
  });

  it("rehace el PDF guardado antes de que existiera la huella (liquidaciones antiguas)", async () => {
    m.getLiquidacion.mockResolvedValue(emitida({ pdfPresentacion: undefined }));
    m.descargarPdfLiquidacion.mockResolvedValue(Buffer.from("viejo"));
    await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(m.generarYSubirLiquidacionPdf).toHaveBeenCalledTimes(1);
    expect(m.registrarPdfRehecho).toHaveBeenCalledTimes(1);
  });

  it("rehace el PDF cuando el trabajador firmó, para que la firma salga impresa", async () => {
    m.getLiquidacion.mockResolvedValue(emitida({ firmadaEn: "2026-12-05T15:00:00.000Z" }));
    m.descargarPdfLiquidacion.mockResolvedValue(Buffer.from("sin-firma"));
    await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(m.generarYSubirLiquidacionPdf).toHaveBeenCalledTimes(1);
  });

  it("si las cifras cambiaron después de emitir, sirve el documento emitido y no lo pisa", async () => {
    m.getLiquidacion.mockResolvedValue(emitida({ pdfPresentacion: "otra", alcanceLiquido: 999 }));
    m.descargarPdfLiquidacion.mockResolvedValue(Buffer.from("emitido"));
    const r = await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(r?.buffer.toString()).toBe("emitido");
    expect(m.generarYSubirLiquidacionPdf).not.toHaveBeenCalled();
    expect(m.registrarPdfRehecho).not.toHaveBeenCalled();
  });

  it("un borrador se genera para verlo, pero no anota nada como PDF oficial", async () => {
    m.getLiquidacion.mockResolvedValue(liq());
    await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(m.generarYSubirLiquidacionPdf).toHaveBeenCalledTimes(1);
    expect(m.registrarPdfRehecho).not.toHaveBeenCalled();
  });

  it("si anotar el PDF rehecho falla, igual entrega el documento", async () => {
    m.getLiquidacion.mockResolvedValue(emitida({ pdfPresentacion: "otra" }));
    m.registrarPdfRehecho.mockRejectedValue(new Error("firestore"));
    const r = await liquidacionEmisionService.obtenerPdf("liq1", "org1", "https://a");
    expect(r?.buffer.toString()).toBe("pdf");
  });
});

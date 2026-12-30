/**
 * Persistencia del estado de entrega del correo (`envioCorreo`): también se
 * guardan los fallos y los «sin correo real», no solo los envíos aceptados.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  getLiquidacion: vi.fn(),
  getTrabajador: vi.fn(),
  getOrganizacionCompleta: vi.fn(),
  listPorTrabajador: vi.fn(),
  registrarEmision: vi.fn(),
  registrarNotificacion: vi.fn(),
  registrarEnvioCorreo: vi.fn(),
  enviarEmailLiquidacion: vi.fn(),
  generarPdf: vi.fn(),
  registrarPdfRehecho: vi.fn(),
}));

vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({
  liquidacionAdminRepository: {
    getLiquidacion: m.getLiquidacion,
    getTrabajador: m.getTrabajador,
    getOrganizacionCompleta: m.getOrganizacionCompleta,
    listLiquidacionesPorTrabajador: m.listPorTrabajador,
    registrarEmision: m.registrarEmision,
    registrarNotificacion: m.registrarNotificacion,
    registrarEnvioCorreo: m.registrarEnvioCorreo,
    registrarPdfRehecho: m.registrarPdfRehecho,
  },
}));
vi.mock("@/lib/services/pdf/liquidacionPdfService", () => ({
  generarYSubirLiquidacionPdf: m.generarPdf,
  descargarPdfLiquidacion: vi.fn(),
  numeroDocumento: () => "N-1",
  huellaPresentacionLiquidacion: () => "presentacion-actual",
  contenidoHashLiquidacion: (l: { contenidoHash?: string }) => l.contenidoHash ?? "contenido",
}));
vi.mock("@/lib/services/email/liquidacion", () => ({
  enviarEmailLiquidacion: m.enviarEmailLiquidacion,
}));
vi.mock("@/lib/services/auditLogService", () => ({
  registrarAuditoria: vi.fn(),
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      doc: () => ({ get: async () => ({ exists: false }) }),
    }),
  }),
}));
vi.mock("@/lib/pdf/marca/empresaDocumento", () => ({
  empresaDocumentoDesdeOrganizacion: () => ({}),
}));

import { liquidacionEmisionService } from "../liquidacionEmisionService";

const entrada = {
  liquidacionId: "l1",
  organizationId: "o1",
  actorUid: "u1",
  appOrigin: "https://x.cl",
  notificar: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  m.getLiquidacion.mockResolvedValue({
    id: "l1",
    trabajadorId: "t1",
    trabajadorNombre: "Ana Pérez",
    trabajadorRut: "12345678-5",
    periodo: "2026-10",
    alcanceLiquido: 500000,
    estado: "borrador",
  });
  m.getOrganizacionCompleta.mockResolvedValue({ razonSocial: "Constructora" });
  m.listPorTrabajador.mockResolvedValue([]);
  m.generarPdf.mockResolvedValue({
    storagePath: "p",
    pdfHash: "h",
    contenidoHash: "c",
    codigoVerificacion: "COD",
    buffer: Buffer.from("x"),
  });
});

describe("emitirYNotificar → envioCorreo", () => {
  it("guarda «enviada» con destinatario cuando el proveedor acepta", async () => {
    m.getTrabajador.mockResolvedValue({ emailPersonal: "ana@correo.cl" });
    m.enviarEmailLiquidacion.mockResolvedValue({ ok: true });
    await liquidacionEmisionService.emitirYNotificar(entrada);
    expect(m.registrarEnvioCorreo).toHaveBeenCalledWith(
      "l1",
      expect.objectContaining({
        estado: "enviada",
        destinatario: "ana@correo.cl",
      }),
    );
    expect(m.registrarNotificacion).toHaveBeenCalled();
  });

  it("guarda «error» con el motivo y NO marca notificadaEn", async () => {
    m.getTrabajador.mockResolvedValue({ emailPersonal: "ana@correo.cl" });
    m.enviarEmailLiquidacion.mockResolvedValue({
      ok: false,
      error: "Dominio no verificado",
    });
    await liquidacionEmisionService.emitirYNotificar(entrada);
    expect(m.registrarEnvioCorreo).toHaveBeenCalledWith(
      "l1",
      expect.objectContaining({
        estado: "error",
        motivo: "Dominio no verificado",
      }),
    );
    expect(m.registrarNotificacion).not.toHaveBeenCalled();
  });

  it("guarda «sin_correo» si la ficha solo tiene el correo sintético del portal", async () => {
    m.getTrabajador.mockResolvedValue({
      portalEmail: "123456785@portal.obrapro.cl",
    });
    await liquidacionEmisionService.emitirYNotificar(entrada);
    expect(m.enviarEmailLiquidacion).not.toHaveBeenCalled();
    expect(m.registrarEnvioCorreo).toHaveBeenCalledWith(
      "l1",
      expect.objectContaining({ estado: "sin_correo" }),
    );
  });

  it("no guarda nada si se emitió sin notificar", async () => {
    m.getTrabajador.mockResolvedValue({ emailPersonal: "ana@correo.cl" });
    await liquidacionEmisionService.emitirYNotificar({
      ...entrada,
      notificar: false,
    });
    expect(m.registrarEnvioCorreo).not.toHaveBeenCalled();
  });

  it("no rompe la emisión si no se puede guardar el estado", async () => {
    m.getTrabajador.mockResolvedValue({ emailPersonal: "ana@correo.cl" });
    m.enviarEmailLiquidacion.mockResolvedValue({ ok: true });
    m.registrarEnvioCorreo.mockRejectedValue(new Error("firestore"));
    const r = await liquidacionEmisionService.emitirYNotificar(entrada);
    expect(r.ok).toBe(true);
  });

  describe("obtenerPdf", () => {
    it("devuelve el buffer desde Storage si está almacenado", async () => {
      const bufferFalso = Buffer.from("pdf-en-storage");
      m.getLiquidacion.mockResolvedValue({
        id: "l1",
        trabajadorId: "t1",
        trabajadorNombre: "Ana Perez",
        trabajadorRut: "12.345.678-5",
        periodo: "2026-10",
        pdfStoragePath: "organizaciones/o1/liquidaciones/l1.pdf",
        pdfPresentacion: "presentacion-actual",
      });
      const { descargarPdfLiquidacion } =
        await import("@/lib/services/pdf/liquidacionPdfService");
      vi.mocked(descargarPdfLiquidacion).mockResolvedValueOnce(bufferFalso);

      const res = await liquidacionEmisionService.obtenerPdf(
        "l1",
        "o1",
        "https://x.cl",
      );
      expect(res).not.toBeNull();
      expect(res?.buffer).toEqual(bufferFalso);
      expect(m.generarPdf).not.toHaveBeenCalled();
    });

    it("regenera en memoria si Storage no tiene el archivo o falla", async () => {
      const bufferRegenerado = Buffer.from("pdf-regenerado");
      m.getLiquidacion.mockResolvedValue({
        id: "l1",
        trabajadorId: "t1",
        trabajadorNombre: "Ana Perez",
        trabajadorRut: "12.345.678-5",
        periodo: "2026-10",
        pdfStoragePath: "organizaciones/o1/liquidaciones/l1.pdf",
      });
      m.getTrabajador.mockResolvedValue({ cargoId: "Carpintero" });
      m.getOrganizacionCompleta.mockResolvedValue({
        razonSocial: "Constructora SpA",
      });
      m.listPorTrabajador.mockResolvedValue([]);
      m.generarPdf.mockResolvedValue({ buffer: bufferRegenerado });

      const { descargarPdfLiquidacion } =
        await import("@/lib/services/pdf/liquidacionPdfService");
      vi.mocked(descargarPdfLiquidacion).mockResolvedValueOnce(null);

      const res = await liquidacionEmisionService.obtenerPdf(
        "l1",
        "o1",
        "https://x.cl",
      );
      expect(res).not.toBeNull();
      expect(res?.buffer).toEqual(bufferRegenerado);
      expect(m.generarPdf).toHaveBeenCalled();
    });
  });
});

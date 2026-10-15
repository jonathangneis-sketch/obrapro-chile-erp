/** GET /api/portal/documentos: centro de documentos del trabajador de la sesión, con fechas ISO y sin rutas de Storage. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { crearDbFalsa, type DocFalso } from "@/lib/portal/documentos/__tests__/fakes";

const { verificarSesionPortal, laborales, liquidaciones, estado } = vi.hoisted(() => ({
  verificarSesionPortal: vi.fn(),
  laborales: { listContratosPorTrabajador: vi.fn(), listFiniquitosPorTrabajador: vi.fn() },
  liquidaciones: { listLiquidacionesPorTrabajador: vi.fn() },
  estado: { db: null as unknown },
}));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("@/lib/repositories/DocumentosLaboralesAdminRepository", () => ({ documentosLaboralesAdminRepository: laborales }));
vi.mock("@/lib/repositories/LiquidacionAdminRepository", () => ({ liquidacionAdminRepository: liquidaciones }));

import { GET } from "../route";

const SESION = { ok: true, sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" } };
const get = () => GET(new NextRequest("http://localhost/api/portal/documentos", { headers: { Authorization: "Bearer t" } }));
const ts = (iso: string) => ({ toDate: () => new Date(iso) });

function montar(colecciones: Record<string, DocFalso[]> = {}) {
  const fake = crearDbFalsa({ trabajadores: [], vacaciones: [], ...colecciones });
  estado.db = fake.db;
  return fake;
}

const contrato = (extra: Record<string, unknown> = {}) => ({
  id: "c1",
  tipoContrato: "indefinido",
  cargo: "Capataz",
  proyectoNombre: "Edificio Sur",
  estadoContrato: "vigente",
  firmado: false,
  fechaInicio: ts("2026-03-03T15:00:00.000Z"),
  pdfStoragePath: "organizaciones/orgA/contratos/c1.pdf",
  ...extra,
});

const porClave = (documentos: { clave: string }[], clave: string) => documentos.find((d) => d.clave === clave) as Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  laborales.listContratosPorTrabajador.mockResolvedValue([]);
  laborales.listFiniquitosPorTrabajador.mockResolvedValue([]);
  liquidaciones.listLiquidacionesPorTrabajador.mockResolvedValue([]);
  montar();
});

describe("GET /api/portal/documentos", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({ ok: false, status: 401, error: "Token de sesión requerido." });
    expect((await get()).status).toBe(401);
    expect(laborales.listContratosPorTrabajador).not.toHaveBeenCalled();
  });

  it("consulta solo lo del trabajador y la empresa de la sesión, sin caché", async () => {
    const fake = montar();
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    expect(laborales.listContratosPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect(laborales.listFiniquitosPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect(liquidaciones.listLiquidacionesPorTrabajador).toHaveBeenCalledWith("orgA", "trab1");
    expect(fake.lecturas).toContain("trabajadores/trab1");
    const filtros = fake.consultas.find((c) => c.coleccion === "vacaciones")!.filtros;
    expect(filtros).toContainEqual(["organizationId", "==", "orgA"]);
    expect(filtros).toContainEqual(["trabajadorId", "==", "trab1"]);
  });

  it("un contrato sin firmar queda por firmar, con ruta de firma, de archivo y fecha ISO", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([contrato()]);
    const { documentos } = await (await get()).json();
    expect(porClave(documentos, "contrato_c1")).toMatchObject({
      categoria: "contrato",
      titulo: "Contrato de trabajo",
      detalle: "Indefinido · Capataz · Edificio Sur",
      fecha: "2026-03-03T15:00:00.000Z",
      estado: "por_firmar",
      rutaFirma: "/api/portal/contratos/c1/firmar",
      rutaArchivo: "/api/portal/contratos/c1/pdf",
      nota: null,
    });
  });

  it("no muestra contratos en borrador y un contrato firmado ya no ofrece firma", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([
      contrato({ id: "b", estadoContrato: "borrador" }),
      contrato({ id: "f", firmadaEn: "2026-03-05T12:00:00.000Z" }),
    ]);
    const { documentos } = await (await get()).json();
    expect(documentos.map((d: { clave: string }) => d.clave)).toEqual(["contrato_f"]);
    expect(documentos[0]).toMatchObject({ estado: "firmado", rutaFirma: null, firmadaEn: "2026-03-05T12:00:00.000Z" });
  });

  it("si falta la copia digital lo dice, en vez de dejar firmar a ciegas sin aviso", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([contrato({ pdfStoragePath: undefined })]);
    const { documentos } = await (await get()).json();
    expect(documentos[0]).toMatchObject({ rutaArchivo: null, rutaFirma: "/api/portal/contratos/c1/firmar" });
    expect(documentos[0].nota).toMatch(/copia digital/);
  });

  it("lista los anexos del contrato solo para consulta", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([
      contrato({ firmado: true, anexosFaena: [{ id: "a1", fecha: ts("2026-05-01T15:00:00.000Z"), obraId: "o", descripcion: "Traslado a obra Norte", firmado: false }] }),
    ]);
    const { documentos } = await (await get()).json();
    expect(porClave(documentos, "anexo_c1_a1")).toMatchObject({
      titulo: "Anexo de contrato",
      detalle: "Traslado a obra Norte",
      fecha: "2026-05-01T15:00:00.000Z",
      estado: "disponible",
      rutaFirma: null,
      rutaArchivo: null,
    });
  });

  it("un finiquito sin firmar trae su causal y la advertencia de que no reemplaza la ratificación", async () => {
    laborales.listFiniquitosPorTrabajador.mockResolvedValue([
      { id: "f1", causal: "161", fechaTermino: { _seconds: Date.parse("2026-09-30T15:00:00Z") / 1000 }, firmado: false, pdfStoragePath: "organizaciones/orgA/finiquitos/f1.pdf" },
    ]);
    const { documentos } = await (await get()).json();
    const f = porClave(documentos, "finiquito_f1");
    expect(f).toMatchObject({ estado: "por_firmar", fecha: "2026-09-30T15:00:00.000Z", rutaFirma: "/api/portal/finiquitos/f1/firmar", rutaArchivo: "/api/portal/finiquitos/f1/pdf" });
    expect(f.detalle).toBe("Art. 161 inc. 1° — Necesidades de la empresa");
    expect(f.nota).toMatch(/no reemplaza la ratificación/);
  });

  it("una liquidación emitida y sin firma aparece por firmar con enlace a Remuneraciones; las firmadas y los borradores no", async () => {
    liquidaciones.listLiquidacionesPorTrabajador.mockResolvedValue([
      { id: "trab1_2026-09", periodo: "2026-09", estado: "emitida", pdfStoragePath: "organizaciones/orgA/liquidaciones/x.pdf", emitidaEn: "2026-10-01T12:00:00.000Z" },
      { id: "trab1_2026-08", periodo: "2026-08", estado: "emitida", pdfStoragePath: "p", firmadaEn: "2026-09-02T12:00:00.000Z" },
      { id: "trab1_2026-10", periodo: "2026-10", estado: "borrador", pdfStoragePath: "p" },
      { id: "trab1_2026-07", periodo: "2026-07", estado: "emitida" },
    ]);
    const { documentos } = await (await get()).json();
    expect(documentos.map((d: { clave: string }) => d.clave)).toEqual(["liquidacion_trab1_2026-09"]);
    expect(documentos[0]).toMatchObject({
      estado: "por_firmar",
      enlace: "/portal/remuneraciones",
      rutaFirma: null,
      rutaArchivo: "/api/portal/liquidaciones/trab1_2026-09/pdf",
      fecha: "2026-10-01T12:00:00.000Z",
    });
  });

  it("muestra ODI, EPP y la copia escaneada del contrato de la ficha, con fecha ISO y sin la URL de Storage", async () => {
    montar({
      trabajadores: [
        {
          id: "trab1",
          data: {
            organizationId: "orgA",
            documentos: {
              odiUrl: "https://firebasestorage.googleapis.com/v0/b/b/o/legal_docs%2ForgA%2Fodi.pdf?alt=media&token=SECRETO",
              odiFecha: ts("2026-03-04T15:00:00.000Z"),
              eppUrl: "https://firebasestorage.googleapis.com/v0/b/b/o/legal_docs%2ForgA%2Fepp.pdf?alt=media&token=SECRETO",
              contratoUrl: "organizaciones/orgA/escaneos/contrato.pdf",
              contratoFecha: { _seconds: Date.parse("2026-03-05T15:00:00Z") / 1000 },
            },
          },
        },
      ],
    });
    const cuerpo = await (await get()).json();
    expect(porClave(cuerpo.documentos, "odi")).toMatchObject({ categoria: "seguridad", fecha: "2026-03-04T15:00:00.000Z", estado: "disponible", rutaArchivo: "/api/portal/documentos/odi/archivo?tipo=odi" });
    expect(porClave(cuerpo.documentos, "epp")).toMatchObject({ categoria: "seguridad", fecha: null });
    expect(porClave(cuerpo.documentos, "contrato_escaneado")).toMatchObject({ categoria: "contrato", fecha: "2026-03-05T15:00:00.000Z" });
    const texto = JSON.stringify(cuerpo);
    expect(texto).not.toContain("SECRETO");
    expect(texto).not.toContain("firebasestorage");
    expect(texto).not.toContain("organizaciones/orgA/escaneos");
  });

  it("ignora la ficha si pertenece a otra empresa", async () => {
    montar({ trabajadores: [{ id: "trab1", data: { organizationId: "orgB", documentos: { odiUrl: "x" } } }] });
    const { documentos } = await (await get()).json();
    expect(documentos).toEqual([]);
  });

  it("lista solo los comprobantes de feriado aprobados y propios, y los sirve desde el portal", async () => {
    montar({
      vacaciones: [
        { id: "v1", data: { organizationId: "orgA", trabajadorId: "trab1", estado: "Aprobado", dias: 5, aprobadoEn: ts("2026-08-10T15:00:00.000Z"), comprobantePath: "organizaciones/orgA/comprobantes_feriado/v1.pdf", comprobanteUrl: "/api/rrhh/vacaciones/v1/comprobante" } },
        { id: "v2", data: { organizationId: "orgA", trabajadorId: "trab1", estado: "Aprobado", dias: 3 } },
        { id: "v3", data: { organizationId: "orgA", trabajadorId: "otro", estado: "Aprobado", comprobantePath: "p" } },
        { id: "v4", data: { organizationId: "orgA", trabajadorId: "trab1", estado: "Pendiente", comprobantePath: "p" } },
      ],
    });
    const cuerpo = await (await get()).json();
    expect(cuerpo.documentos).toHaveLength(1);
    expect(cuerpo.documentos[0]).toMatchObject({
      clave: "feriado_v1",
      detalle: "5 días",
      fecha: "2026-08-10T15:00:00.000Z",
      rutaArchivo: "/api/portal/documentos/v1/archivo?tipo=feriado",
    });
    // La ruta de personal de RR.HH. que un trabajador no podía abrir ya no se entrega.
    expect(JSON.stringify(cuerpo)).not.toContain("/api/rrhh/");
  });

  it("ordena lo más reciente primero y deja al final lo que no tiene fecha", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([
      contrato({ id: "viejo", fechaInicio: ts("2024-01-01T15:00:00.000Z") }),
      contrato({ id: "sinFecha", fechaInicio: undefined }),
      contrato({ id: "nuevo", fechaInicio: ts("2026-03-03T15:00:00.000Z") }),
    ]);
    const { documentos } = await (await get()).json();
    expect(documentos.map((d: { id: string }) => d.id)).toEqual(["nuevo", "viejo", "sinFecha"]);
  });

  it("jamás devuelve una fecha que no se pueda leer", async () => {
    laborales.listContratosPorTrabajador.mockResolvedValue([contrato({ fechaInicio: { raro: true }, firmadaEn: "basura" })]);
    const { documentos } = await (await get()).json();
    expect(documentos[0].fecha).toBeNull();
    expect(documentos[0].firmadaEn).toBeNull();
  });

  it("responde 500 legible si falla la base", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    laborales.listContratosPorTrabajador.mockRejectedValue(new Error("boom"));
    const r = await get();
    expect(r.status).toBe(500);
    expect((await r.json()).error).toMatch(/documentos/);
  });
});
